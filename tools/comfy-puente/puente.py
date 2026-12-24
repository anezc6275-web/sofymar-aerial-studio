#!/usr/bin/env python3
"""Puente local entre Open Higgsfield Skills y Comfy Cloud (API v2).

Los skills hablan la API clásica de ComfyUI (/prompt, /history, /view...).
Comfy Cloud usa otra (/api/v2/jobs, /api/v2/assets). Este programa escucha solo
en 127.0.0.1 y traduce, de modo que el paquete se usa sin modificar.

  python3 puente.py                      # solo lectura: no sube ni genera nada
  python3 puente.py --max-trabajos 5     # permite como máximo 5 generaciones

La clave se lee de COMFY_API_KEY y nunca se imprime. Si no existe, se envía un
marcador sin valor que el entorno de Claude sustituye por el secreto de red guardado.
Solo biblioteca estándar.
"""
import argparse, json, os, re, shutil, sys, threading, time, uuid
import urllib.error, urllib.parse, urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

NUBE = "https://cloud.comfy.org"
MARCADOR = "marcador-sin-valor"
MAX_SUBIDA = 200 * 1024 * 1024  # límite de Comfy Cloud
MAX_TEXTO = 5 * 1024 * 1024
ID = re.compile(r"[A-Za-z0-9_-]{1,80}")
# El id del archivo viaja en su nombre; así el puente puede reiniciarse sin perder nada.
NOMBRE_ASSET = re.compile(r"asset\.([A-Za-z0-9_-]{1,80})\.(.+)", re.S)
CARGA_MEDIOS = re.compile(r"(VHS_)?Load(Image|Audio|Video)", re.I)
CAMPOS_MEDIOS = ("image", "audio", "video", "file")
TIPOS = {"image": "images", "video": "videos", "audio": "audio"}


class ErrorPuente(Exception):
    def __init__(self, codigo, mensaje):
        super().__init__(mensaje)
        self.codigo = codigo


class _SinRedireccion(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k):
        return None


def _local(host):
    return host in ("127.0.0.1", "localhost", "::1")


def _segura(url):
    u = urllib.parse.urlsplit(url)
    return u.scheme == "https" or (u.scheme == "http" and _local(u.hostname))


class Nube:
    """Cliente mínimo de Comfy Cloud."""

    def __init__(self, base, clave, espera_max=60):
        if not _segura(base):
            raise ValueError("La dirección de la nube debe usar https")
        self.base, self.clave, self.espera_max = base.rstrip("/"), clave, espera_max
        self.abrir = urllib.request.build_opener(_SinRedireccion).open

    def pedir(self, metodo, ruta, datos=None, cabeceras=None, reintentar=True, v1=False):
        """Devuelve la respuesta abierta. Reintenta 429/503 solo si es seguro hacerlo."""
        url = urllib.parse.urljoin(self.base + "/", ruta)
        if urllib.parse.urlsplit(url)[:2] != urllib.parse.urlsplit(self.base)[:2]:
            raise ErrorPuente(502, "La nube devolvió un enlace a otro servidor")
        cab = {"User-Agent": "comfy-puente/1", **(cabeceras or {})}
        cab.update({"X-API-Key": self.clave} if v1 else {"Authorization": "Bearer " + self.clave})
        limite = time.monotonic() + self.espera_max
        while True:
            try:
                return self.abrir(urllib.request.Request(url, data=datos, method=metodo, headers=cab), timeout=120)
            except urllib.error.HTTPError as e:
                if e.code in (301, 302, 303, 307, 308) and metodo == "GET":
                    return self._firmada(e.headers.get("Location", ""), url)
                espera = e.headers.get("Retry-After", "")
                # Sin Retry-After no es una cola: la API v1 usa 429 para "suscripción inactiva".
                hay_espera, espera = espera.isdigit(), int(espera) if espera.isdigit() else 0
                if reintentar and hay_espera and e.code in (429, 503) and time.monotonic() + espera < limite:
                    e.close(); time.sleep(espera); continue
                raise ErrorPuente(e.code, self._mensaje(e)) from None
            except (urllib.error.URLError, OSError) as e:
                raise ErrorPuente(504, f"Sin respuesta de la nube: {getattr(e, 'reason', e)}") from None

    def _firmada(self, destino, origen):
        """Sigue la redirección al almacenamiento SIN enviar la clave."""
        destino = urllib.parse.urljoin(origen, destino)
        if not _segura(destino):
            raise ErrorPuente(502, "Redirección no segura")
        try:
            return self.abrir(urllib.request.Request(destino, headers={"User-Agent": "comfy-puente/1"}), timeout=600)
        except (urllib.error.URLError, OSError) as e:
            raise ErrorPuente(502, f"No se pudo descargar el archivo: {e}") from None

    @staticmethod
    def _mensaje(e):
        try:
            d = json.loads(e.read())
            err = d["error"] if isinstance(d.get("error"), dict) else d  # v2 lo anida; v1 no
            det = (err.get("details") or {}).get("node_errors")
            return f"{err.get('code', 'error')}: {err.get('message', '')}" + (f" {json.dumps(det)}" if det else "")
        except Exception:
            return f"HTTP {e.code}"

    def json(self, *a, **k):
        with self.pedir(*a, **k) as r:
            return json.loads(r.read())


class Puente:
    def __init__(self, nube, max_trabajos=0):
        self.nube, self.max, self.usados = nube, max_trabajos, 0
        self.activos, self.candado = {}, threading.Lock()
        self.catalogo, self.catalogo_hora = None, 0.0

    def _exigir_permiso(self):
        if self.max <= 0:
            raise ErrorPuente(403, "Modo solo lectura: inicia el puente con --max-trabajos N para permitir gasto")

    def nodos(self):
        # El director pide este catálogo (varios MB) una vez por ruta: se guarda 10 minutos.
        with self.candado:
            if self.catalogo is None or time.monotonic() - self.catalogo_hora > 600:
                self.catalogo = self.nube.json("GET", "/api/object_info", v1=True)
                self.catalogo_hora = time.monotonic()
            return self.catalogo

    # ---- traducción
    @staticmethod
    def convertir(flujo):
        """Cambia los nombres asset.<id>.<nombre> por referencias core/ASSET."""
        if not isinstance(flujo, dict) or not flujo or "nodes" in flujo:
            raise ErrorPuente(400, "El flujo debe estar en formato API")
        nuevo = {}
        for nid, nodo in flujo.items():
            if not isinstance(nodo, dict) or "class_type" not in nodo:
                raise ErrorPuente(400, f"Nodo {nid} sin class_type")
            entradas = dict(nodo.get("inputs") or {})
            for k, v in entradas.items():
                if not isinstance(v, str):
                    continue
                m = NOMBRE_ASSET.fullmatch(v)
                if m:
                    entradas[k] = {"__type": "core/ASSET", "info": {"id": m[1], "file_path": m[2]}}
                elif k in CAMPOS_MEDIOS and CARGA_MEDIOS.match(nodo["class_type"]):
                    raise ErrorPuente(400, f"Nodo {nid} ({nodo['class_type']}): '{v}' no se ha subido a la nube")
            nuevo[nid] = {**nodo, "inputs": entradas}
        return nuevo

    def enviar(self, cuerpo):
        self._exigir_permiso()
        # extra_data se descarta: ahí viajaría la clave de los nodos de pago de terceros.
        datos = json.dumps({"workflow": self.convertir(cuerpo.get("prompt"))}).encode()
        with self.candado:
            if self.usados >= self.max:
                raise ErrorPuente(403, f"Límite de {self.max} trabajos alcanzado")
            self.usados += 1
        try:
            # Sin reintentos: ante un resultado dudoso, repetir podría cobrar dos veces.
            t = self.nube.json("POST", "/api/v2/jobs", datos, reintentar=False, cabeceras={
                "Content-Type": "application/json", "Idempotency-Key": str(uuid.uuid4())})
        except ErrorPuente as e:
            if 400 <= e.codigo < 500:  # rechazo claro: no se creó ningún trabajo
                with self.candado:
                    self.usados -= 1
            raise
        self.activos[t["id"]] = "queued"
        return {"prompt_id": t["id"], "number": self.usados, "node_errors": {}}

    def trabajo(self, pid):
        if not ID.fullmatch(pid):
            raise ErrorPuente(400, "Identificador no válido")
        return self.nube.json("GET", f"/api/v2/jobs/{pid}")

    def historial(self, pid):
        t = self.trabajo(pid)
        estado = t["status"]
        if estado in ("queued", "running", "canceling"):
            self.activos[pid] = estado
            return {}
        self.activos.pop(pid, None)
        err = t.get("error") or {}
        ok = estado == "succeeded"
        mensajes = [] if ok else [["execution_error", {
            "exception_message": err.get("message") or f"Trabajo {estado}", "code": err.get("code") or estado,
            "node_id": err.get("node_id"), "node_type": err.get("class_type"), "node_errors": err.get("node_errors")}]]
        return {pid: {"status": {"status_str": "success" if ok else "error", "completed": ok, "messages": mensajes},
                      "metrics": t.get("metrics") or {},
                      "outputs": self._salidas(t.get("outputs") or [])}}

    def _salidas(self, lista):
        res, vistos = {}, set()
        for s in lista:
            nodo = res.setdefault(s.get("node_id") or "0", {})
            if s["type"] == "text":
                with self.nube.pedir("GET", self._ruta_contenido(s["id"])) as r:
                    nodo.setdefault("text", []).append(r.read(MAX_TEXTO).decode("utf-8", "replace"))
                continue
            nombre = _nombre_seguro(s["name"])
            if nombre in vistos:  # el cliente guarda por nombre: evita sobrescribir
                nombre = f"{s['id']}_{nombre}"
            vistos.add(nombre)
            nodo.setdefault(TIPOS.get(s["type"], "files"), []).append(
                {"filename": nombre, "subfolder": "asset." + s["id"], "type": "output"})
        return res

    @staticmethod
    def _ruta_contenido(aid):
        if not ID.fullmatch(aid):
            raise ErrorPuente(400, "Identificador no válido")
        return f"/api/v2/assets/{aid}/content"

    def ver(self, consulta):
        sub = consulta.get("subfolder", [""])[0]
        m = NOMBRE_ASSET.fullmatch(consulta.get("filename", [""])[0])
        aid = sub[6:] if sub.startswith("asset.") else (m[1] if m else "")
        return self.nube.pedir("GET", self._ruta_contenido(aid))

    def cola(self):
        # El cliente original lee la posición 1 de cada elemento.
        copia = list(self.activos.items())
        return {"queue_running": [[0, p] for p, e in copia if e != "queued"],
                "queue_pending": [[0, p] for p, e in copia if e == "queued"]}

    def cancelar(self, ids):
        for pid in ids:
            t = self.trabajo(pid)
            if t["status"] in ("queued", "running"):
                self.nube.json("POST", t["urls"]["cancel"], b"")
        return {}

    def subir(self, tipo, cuerpo):
        self._exigir_permiso()
        nombre, ctype, datos = _leer_multipart(tipo, cuerpo)
        lim = uuid.uuid4().hex
        partes = [f'--{lim}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'
                  for k, v in (("content_type", ctype), ("file_path", nombre))]
        partes.append(f'--{lim}\r\nContent-Disposition: form-data; name="file"; filename="{nombre}"\r\n'
                      f"Content-Type: {ctype}\r\n\r\n")  # file debe ir al final
        mp = "".join(partes).encode() + datos + f"\r\n--{lim}--\r\n".encode()
        a = self.nube.json("POST", "/api/v2/assets", mp,
                           cabeceras={"Content-Type": f"multipart/form-data; boundary={lim}"})
        return {"name": f"asset.{a['id']}.{nombre}", "subfolder": "", "type": "input"}


def _nombre_seguro(nombre):
    nombre = re.sub(r'[\x00-\x1f"<>:|?*]', "_", re.split(r"[\\/]", nombre)[-1])
    return nombre if nombre.strip(". ") else "archivo"


def _leer_multipart(tipo, cuerpo):
    m = re.search(r'boundary="?([^";]+)', tipo or "")
    if m:
        for parte in (b"\r\n" + cuerpo).split(b"\r\n--" + m[1].encode())[1:]:
            cab, sep, datos = parte.partition(b"\r\n\r\n")
            cab = cab.decode("utf-8", "replace")
            n = re.search(r'name="image"; filename="([^"]*)"', cab)
            if sep and n:
                c = re.search(r"Content-Type:\s*([\w.+-]+/[\w.+-]+)", cab, re.I)
                return _nombre_seguro(n[1]), c[1] if c else "application/octet-stream", datos
    raise ErrorPuente(400, "Subida no válida: falta el campo image")


class Manejador(BaseHTTPRequestHandler):
    puente = None

    def log_message(self, *a):
        pass

    def _json(self, codigo, obj, motivo=None):
        datos = json.dumps(obj).encode()
        self.send_response(codigo, motivo)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(datos)))
        self.end_headers()
        self.wfile.write(datos)

    def _atender(self, accion):
        try:
            # Una página web abierta en el mismo equipo no debe poder gastar créditos.
            host = urllib.parse.urlsplit("//" + self.headers.get("Host", "")).hostname
            if self.headers.get("Origin") or not _local(host):
                raise ErrorPuente(403, "Origen no permitido")
            accion()
        except ErrorPuente as e:
            print(f"[puente] {self.command} {self.path.split('?')[0]} -> {e.codigo} {e}", file=sys.stderr, flush=True)
            # El cliente original solo muestra la línea de estado, así que el motivo va ahí.
            motivo = re.sub(r"[\x00-\x1f]+", " ", str(e))[:300].encode("latin-1", "replace").decode("latin-1")
            self._json(e.codigo, {"error": str(e)}, motivo)
        except (BrokenPipeError, ConnectionResetError):
            pass
        except Exception as e:
            print(f"[puente] error interno: {type(e).__name__}: {e}", file=sys.stderr, flush=True)
            self._json(500, {"error": "Error interno del puente"})

    def do_GET(self):
        def accion():
            u = urllib.parse.urlsplit(self.path)
            p = self.puente
            if u.path == "/object_info":
                self._json(200, p.nodos())
            elif u.path == "/queue":
                self._json(200, p.cola())
            elif u.path == "/estado":  # no consulta la nube
                self._json(200, {"nube": p.nube.base, "max_trabajos": p.max, "usados": p.usados})
            elif u.path.startswith("/history/"):
                self._json(200, p.historial(u.path[9:]))
            elif u.path == "/view":
                with p.ver(urllib.parse.parse_qs(u.query)) as r:
                    self.send_response(200)
                    for c in ("Content-Type", "Content-Length"):
                        if r.headers.get(c):
                            self.send_header(c, r.headers[c])
                    self.end_headers()
                    shutil.copyfileobj(r, self.wfile)
            else:
                raise ErrorPuente(404, "Ruta no disponible en el puente")
        self._atender(accion)

    def do_POST(self):
        def accion():
            largo = int(self.headers.get("Content-Length") or 0)
            if largo > MAX_SUBIDA:
                raise ErrorPuente(413, "El archivo supera 200 MB")
            cuerpo, p = self.rfile.read(largo), self.puente
            if self.path == "/upload/image":
                return self._json(200, p.subir(self.headers.get("Content-Type"), cuerpo))
            try:
                d = json.loads(cuerpo or b"{}")
                assert isinstance(d, dict)
            except (ValueError, AssertionError):
                raise ErrorPuente(400, "JSON no válido") from None
            if self.path == "/prompt":
                self._json(200, p.enviar(d))
            elif self.path == "/queue":
                self._json(200, p.cancelar(list(p.activos) if d.get("clear") else d.get("delete") or []))
            elif self.path == "/interrupt":
                if not d.get("prompt_id"):
                    raise ErrorPuente(400, "Falta prompt_id")
                self._json(200, p.cancelar([d["prompt_id"]]))
            else:
                raise ErrorPuente(404, "Ruta no disponible en el puente")
        self._atender(accion)


def crear_servidor(nube, puerto=0, max_trabajos=0):
    m = type("M", (Manejador,), {"puente": Puente(nube, max_trabajos)})
    return ThreadingHTTPServer(("127.0.0.1", puerto), m)


def main():
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument("--puerto", type=int, default=8190)
    a.add_argument("--nube", default=NUBE)
    a.add_argument("--max-trabajos", type=int, default=0, help="0 (por defecto) = solo lectura, sin gasto")
    a = a.parse_args()
    clave = os.environ.get("COMFY_API_KEY") or MARCADOR
    s = crear_servidor(Nube(a.nube, clave), a.puerto, a.max_trabajos)
    modo = f"hasta {a.max_trabajos} trabajos" if a.max_trabajos > 0 else "solo lectura"
    print(f"Puente en http://127.0.0.1:{s.server_port} -> {a.nube} ({modo})", flush=True)
    try:
        s.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
