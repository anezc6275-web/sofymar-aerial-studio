#!/usr/bin/env python3
"""Envía un proyecto a una GPU gratuita de Kaggle. Sin --autorizado no envía nada.

  kaggle.py cuota                        horas de GPU gratis que quedan
  kaggle.py enviar NOMBRE [--autorizado] ejecuta el cuaderno (privado) en 2×T4
  kaggle.py estado NOMBRE                cómo va
  kaggle.py recoger NOMBRE               descarga los videos a trabajos/NOMBRE/resultado

El token lo añade el proxy del entorno (secreto de red para api.kaggle.com). Nunca se lee
ni se imprime. Kaggle avisa si la cuenta tiene activado el pago: en ese caso no se envía.
"""
import json, os, re, subprocess, sys, time, urllib.error, urllib.request

AQUI = os.path.dirname(os.path.abspath(__file__))
API = os.environ.get("KAGGLE_PRUEBAS_URL", "https://api.kaggle.com") + "/v1/kernels.KernelsApiService/"
MAX_SEGUNDOS = 5 * 3600
FINAL = {"COMPLETE", "ERROR", "CANCEL_ACKNOWLEDGED"}


class Fallo(Exception): pass


def llamar(metodo, cuerpo=None, intentos=4):
    r = urllib.request.Request(API + metodo, json.dumps(cuerpo or {}).encode(),
                               {"Content-Type": "application/json", "Authorization": "Bearer marcador-sin-valor"})
    try:
        with urllib.request.urlopen(r, timeout=120) as x: d = json.load(x)
    except urllib.error.HTTPError as e:
        # Solo se repiten lecturas: un envío nunca se reintenta.
        if e.code == 429 and metodo != "SaveKernel" and intentos > 1:
            time.sleep(min(float(e.headers.get("Retry-After") or 30) + 3, 90))
            return llamar(metodo, cuerpo, intentos - 1)
        if e.code in (401, 403): raise Fallo("Kaggle no acepta el acceso: falta guardar el token gratuito o verificar el teléfono.")
        raise Fallo(f"Kaggle respondió {e.code}")
    except (urllib.error.URLError, TimeoutError) as e: raise Fallo(f"Sin conexión con Kaggle: {e}")
    if isinstance(d.get("code"), int) and d["code"] >= 400: raise Fallo(f"Kaggle respondió {d['code']}: {d.get('message', '')[:200]}")
    return d


def segundos(v):
    m = re.fullmatch(r"([\d.]+)s", str(v or "0s"))
    if not m: raise Fallo(f"No entiendo la cuota de Kaggle: {v}")
    return float(m[1])


def cuota():
    g = llamar("GetAcceleratorQuotaStatistics").get("gpuQuota") or {}
    if not g.get("totalTimeAllowed"): raise Fallo("Kaggle no informa de cuota de GPU; quizá falta verificar el teléfono.")
    libre = segundos(g["totalTimeAllowed"]) - segundos(g.get("timeUsed")) - segundos(g.get("timeReserved"))
    return libre, bool(g.get("isPayToScaleEnabled"))


def carpeta(nombre):
    if not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", nombre): raise Fallo("Nombre no válido")
    return os.path.join(AQUI, "trabajos", nombre)


def enviar(nombre, autorizado):
    d = carpeta(nombre); reg = os.path.join(d, "kaggle.json")
    try:
        with open(os.path.join(d, "kaggle.ipynb"), encoding="utf-8") as f: texto = f.read()
    except FileNotFoundError: raise Fallo(f"No existe trabajos/{nombre}; créalo con crear.py")
    if os.path.exists(reg): raise Fallo("Ya se envió. Usa estado o recoger; para repetirlo crea otro proyecto.")
    if not autorizado: raise Fallo("BLOQUEADO: solo se envía con autorización expresa del propietario (--autorizado).")
    usuario = os.environ.get("KAGGLE_USUARIO", "")
    if not re.fullmatch(r"[A-Za-z0-9-]+", usuario): raise Fallo("Falta KAGGLE_USUARIO (nombre de usuario de Kaggle, no es secreto).")
    libre, pago = cuota()
    if pago: raise Fallo("La cuenta tiene activado el pago por GPU adicional: desactívalo primero.")
    if libre < MAX_SEGUNDOS: raise Fallo(f"Quedan {libre / 3600:.1f} h gratis; se reservan {MAX_SEGUNDOS // 3600} h por envío.")
    ref = f"{usuario}/ohs-{nombre}"
    # Se anota antes de enviar: si se pierde la respuesta, no se repite el gasto de cuota.
    with open(reg, "x") as f: json.dump({"ref": ref}, f)
    r = llamar("SaveKernel", {"slug": ref, "newTitle": f"ohs-{nombre}", "text": texto, "language": "python", "kernelType": "notebook",
                              "isPrivate": True, "enableGpu": True, "enableInternet": True,
                              "machineShape": "NvidiaTeslaT4", "sessionTimeoutSeconds": MAX_SEGUNDOS})
    if r.get("error"): os.remove(reg); raise Fallo(f"Kaggle no lo aceptó: {r['error'][:300]}")
    # Kaggle usa la cuenta del token aunque el usuario indicado sea otro: vale la referencia que devuelve.
    real = re.search(r"([A-Za-z0-9-]+/[A-Za-z0-9-]+)/?$", r.get("ref") or "")
    if real:
        with open(reg, "w") as f: json.dump({"ref": real[1]}, f)
    print(f"✅ Enviado en privado. Quedaban {libre / 3600:.1f} h gratis esta semana.")


def referencia(nombre):
    try:
        with open(os.path.join(carpeta(nombre), "kaggle.json")) as f: u, s = json.load(f)["ref"].split("/")
    except FileNotFoundError: raise Fallo("Ese proyecto aún no se ha enviado.")
    return {"userName": u, "kernelSlug": s}


def estado(nombre):
    r = llamar("GetKernelSessionStatus", referencia(nombre))
    return str(r.get("status", "QUEUED")).upper(), r.get("failureMessage") or ""


def recoger(nombre):
    s, fallo = estado(nombre)
    if s not in FINAL: raise Fallo(f"Todavía no ha terminado ({s}).")
    raiz = os.path.realpath(os.path.join(carpeta(nombre), "resultado")); os.makedirs(raiz, exist_ok=True)
    pagina, n = None, 0
    while True:
        r = llamar("ListKernelSessionOutput", {**referencia(nombre), "pageSize": 100, **({"pageToken": pagina} if pagina else {})})
        if r.get("log") and not pagina:
            with open(os.path.join(raiz, "kaggle.log"), "w", encoding="utf-8") as f: f.write(r["log"])
        for x in r.get("files") or []:
            p = os.path.realpath(os.path.join(raiz, x["fileName"]))
            if not p.startswith(raiz + os.sep): raise Fallo("Kaggle devolvió una ruta de archivo no válida.")
            os.makedirs(os.path.dirname(p), exist_ok=True)
            with urllib.request.urlopen(x["url"], timeout=300) as q, open(p, "wb") as f:
                while b := q.read(1 << 20): f.write(b)
            n += 1
        pagina = r.get("nextPageToken")
        if not pagina: break
    salidas, man = os.path.join(raiz, "outputs"), os.path.join(carpeta(nombre), "manifest.json")
    if os.path.isfile(os.path.join(salidas, "state.json")) and os.path.isfile(man):
        # El propio paquete incorpora los resultados al manifiesto para la revisión y el montaje.
        colab = os.path.join(AQUI, ".paquete/skills/google-colab-runner/scripts/colab.py")
        if subprocess.run([sys.executable, "-B", colab, "ingest", man, salidas], stdout=subprocess.DEVNULL).returncode:
            raise Fallo("Archivos descargados, pero no se pudieron incorporar al proyecto.")
    print(f"{'✅' if s == 'COMPLETE' else '⚠️ Terminó con errores. ' + fallo} {n} archivos en trabajos/{nombre}/resultado")


def main(a):
    try:
        if a[:1] == ["cuota"]:
            libre, pago = cuota(); print(f"Quedan {libre / 3600:.1f} h de GPU gratis." + (" ⚠️ Pago adicional ACTIVADO." if pago else ""))
        elif len(a) >= 2 and a[0] == "enviar": enviar(a[1], "--autorizado" in a[2:])
        elif len(a) == 2 and a[0] == "estado": print(" ".join(estado(a[1])).strip())
        elif len(a) == 2 and a[0] == "recoger": recoger(a[1])
        else: print(__doc__); return 2
    except Fallo as e: print(f"❌ {e}"); return 1
    return 0


if __name__ == "__main__": sys.exit(main(sys.argv[1:]))
