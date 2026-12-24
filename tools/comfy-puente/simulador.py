"""Simulador de Comfy Cloud para pruebas: sin internet, sin GPU y sin créditos.

Imita la parte de la API v2 que usa el puente, según openapi-v2.yaml (leído el
2026-12-24), y es estricto: rechaza lo que la nube real documenta como error.
Los archivos se descargan desde OTRO puerto, como el almacenamiento firmado real.
"""
import json, re, struct, threading, uuid, zlib
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

CLAVE = "clave-de-prueba"
SALIDAS = {"SaveImage": ("image", "png"), "PreviewImage": ("image", "png"), "SaveVideo": ("video", "mp4"),
           "VHS_VideoCombine": ("video", "mp4"), "SaveAudio": ("audio", "wav"), "SaveAudioMP3": ("audio", "wav"),
           "SaveAudioAdvanced": ("audio", "wav"), "PreviewAudio": ("audio", "wav"),
           "PreviewAny": ("text", "txt")}
MIME = {"png": "image/png", "mp4": "video/mp4", "wav": "audio/wav", "txt": "text/plain"}


def png():
    def b(t, d):
        return struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d))
    return (b"\x89PNG\r\n\x1a\n" + b(b"IHDR", struct.pack(">IIBBBBB", 64, 36, 8, 2, 0, 0, 0))
            + b(b"IDAT", zlib.compress((b"\0" + b"\x30\x60\x90" * 64) * 36)) + b(b"IEND", b""))


class Nube:
    def __init__(self, medios=None, object_info=None):
        self.medios = {"png": png(), "mp4": b"video\r\n\x00\xff", "wav": b"audio\r\n\x00\xff",
                       "txt": '[{"text": "¡hola!"}]'.encode(), **(medios or {})}
        self.info = object_info or {}
        self.archivos, self.trabajos, self.claves, self.peticiones, self.fallos = {}, {}, set(), [], []
        self.fuga_de_clave, self.envios = False, []
        nube = self

        class Api(BaseHTTPRequestHandler):
            def log_message(self, *a): pass
            def do_GET(self): nube.api(self)
            def do_POST(self): nube.api(self)

        class Almacen(BaseHTTPRequestHandler):
            def log_message(self, *a): pass

            def do_GET(self):
                if self.headers.get("Authorization") or self.headers.get("X-API-Key"):
                    nube.fuga_de_clave = True
                    return responder(self, 400, b"clave inesperada", "text/plain")
                datos, mime = nube.archivos[self.path.split("/")[1].split("?")[0]]
                responder(self, 200, datos, mime)

        self.srv = [ThreadingHTTPServer(("127.0.0.1", 0), h) for h in (Api, Almacen)]
        self.url, self.almacen = (f"http://127.0.0.1:{s.server_port}" for s in self.srv)
        for s in self.srv:
            threading.Thread(target=s.serve_forever, args=(0.02,), daemon=True).start()

    def cerrar(self):
        for s in self.srv:
            s.shutdown(); s.server_close()

    def api(self, h):
        cuerpo = h.rfile.read(int(h.headers.get("Content-Length") or 0))
        ruta = h.path.split("?")[0]
        self.peticiones.append((h.command, ruta))

        def error(cod, code, msg="", cab=None, **det):
            responder(h, cod, json.dumps({"error": {"code": code, "message": msg, "details": det}}).encode(), cab=cab)

        def bien(obj, cod=200):
            responder(h, cod, json.dumps(obj).encode())

        if ruta == "/api/object_info":
            return bien(self.info) if h.headers.get("X-API-Key") == CLAVE else responder(
                h, 401, b'{"code":"UNAUTHORIZED","message":"authentication required"}')
        if h.headers.get("Authorization") != "Bearer " + CLAVE:
            return error(401, "unauthorized", "Clave no válida")
        if self.fallos:  # fallos programados por la prueba: (código, code, cabeceras)
            cod, code, cab = self.fallos.pop(0)
            return error(cod, code, "fallo simulado", cab)
        if (h.command, ruta) == ("POST", "/api/v2/assets"):
            return self.subir(h, cuerpo, bien, error)
        if (h.command, ruta) == ("POST", "/api/v2/jobs"):
            return self.crear(h, json.loads(cuerpo), bien, error)
        m = re.fullmatch(r"/api/v2/assets/([^/]+)/content", ruta)
        if m:
            if m[1] not in self.archivos:
                return error(404, "not_found")
            return responder(h, 302, b"", cab={"Location": f"{self.almacen}/{m[1]}?firma=x"})
        m = re.fullmatch(r"/api/v2/jobs/([^/]+)(/cancel)?", ruta)
        if m and m[1] in self.trabajos:
            t = self.trabajos[m[1]]
            if m[2]:
                if t["status"] in ("queued", "running"): t["status"] = "canceled"
            else:
                self.avanzar(t)
            return bien({k: v for k, v in t.items() if k != "_flujo"})
        error(404, "not_found", "No existe")

    def subir(self, h, cuerpo, bien, error):
        lim = re.search(r"boundary=(\S+)", h.headers["Content-Type"])[1].encode()
        partes = [p.split(b"\r\n\r\n", 1) for p in (b"\r\n" + cuerpo).split(b"\r\n--" + lim)[1:-1]]
        campos = [(re.search(rb'name="([^"]+)"', c)[1].decode(), d) for c, d in partes]
        if [n for n, _ in campos][-1] != "file" or not {"content_type", "file_path"} <= dict(campos).keys():
            return error(422, "invalid_body", "Campos ausentes o file no es el último")
        d, aid = dict(campos), str(uuid.uuid4())
        self.archivos[aid] = (d["file"], d["content_type"].decode())
        bien({"id": aid, "file_path": d["file_path"].decode(), "created_new": True}, 201)

    def crear(self, h, c, bien, error):
        self.envios.append(c)
        idem = h.headers.get("Idempotency-Key")
        if not idem or idem in self.claves:
            return error(422, "idempotency_key_reuse")
        if set(c) - {"workflow", "extra_data", "metadata"}:
            return error(400, "invalid_request")
        flujo = c.get("workflow") or {}
        if "nodes" in flujo:
            return error(422, "workflow_format_ui")
        for nid, n in flujo.items():
            if self.info and n["class_type"] not in self.info:
                return error(422, "invalid_workflow", "Nodo desconocido", node_errors={nid: {"class_type": n["class_type"]}})
            for v in n["inputs"].values():
                if isinstance(v, dict) and v.get("__type") == "core/ASSET" and v["info"]["id"] not in self.archivos:
                    return error(422, "missing_asset", "El archivo no existe")
        self.claves.add(idem)
        jid = str(uuid.uuid4())
        u = f"/api/v2/jobs/{jid}"
        self.trabajos[jid] = {"id": jid, "status": "queued", "outputs": [], "error": None, "_flujo": flujo,
                              "urls": {"self": u, "events": u + "/events", "cancel": u + "/cancel"}}
        bien({k: v for k, v in self.trabajos[jid].items() if k != "_flujo"}, 201)

    def avanzar(self, t):
        if t["status"] == "queued":
            t["status"] = "running"
        elif t["status"] == "running":
            for nid, n in t["_flujo"].items():
                if n["class_type"] == "FalloSimulado":
                    t["status"] = "failed"
                    t["error"] = {"code": "node_execution_error", "message": "Memoria de GPU agotada", "node_id": nid}
                    return
                if n["class_type"] in SALIDAS:
                    tipo, ext = SALIDAS[n["class_type"]]
                    aid = str(uuid.uuid4())
                    self.archivos[aid] = (self.medios[ext], MIME[ext])
                    t["outputs"].append({"node_id": nid, "name": f"ComfyUI_00001_.{ext}", "type": tipo,
                                         "content_type": MIME[ext], "id": aid})
            t["status"], t["metrics"] = "succeeded", {"queue_ms": 900, "execution_ms": 42000}


def responder(h, cod, datos, mime="application/json", cab=None):
    h.send_response(cod)
    for k, v in {"Content-Type": mime, "Content-Length": str(len(datos)), **(cab or {})}.items():
        h.send_header(k, v)
    h.end_headers()
    h.wfile.write(datos)
