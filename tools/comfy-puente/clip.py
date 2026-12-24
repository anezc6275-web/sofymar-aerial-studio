#!/usr/bin/env python3
"""Convierte una foto en un clip corto con UN solo trabajo en Comfy Cloud.

Sin --autorizado solo muestra el plan: no sube ni genera nada.

  python3 clip.py foto.jpg "slow forward aerial move over the house"
  python3 clip.py foto.jpg "..." --vertical --segundos 5 --autorizado
"""
import argparse, json, os, subprocess, sys, time, urllib.error, urllib.request

AQUI = os.path.dirname(os.path.abspath(__file__))
SKILL = os.path.join(AQUI, ".paquete", "skills", "ltx25-image-to-video")
CREDITOS_POR_SEGUNDO = 0.25  # estimación, no tarifa oficial


def pedir(url):
    with urllib.request.urlopen(url, timeout=60) as r:
        return json.loads(r.read())


def cliente(url, *a):
    r = subprocess.run([sys.executable, "-B", os.path.join(SKILL, "scripts", "comfy_client.py"), "--url", url, *a],
                       capture_output=True, text=True)
    if r.returncode or not r.stdout.strip():
        sys.exit("❌ " + (r.stderr.strip().split("\n")[-1] or "El cliente no respondió"))
    return json.loads(r.stdout)


def main():
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument("foto"); a.add_argument("movimiento", help="qué se mueve y cómo (mejor en inglés)")
    a.add_argument("--segundos", type=int, default=5, choices=range(2, 11))
    a.add_argument("--vertical", action="store_true"); a.add_argument("--semilla", type=int, default=42)
    a.add_argument("--autorizado", action="store_true", help="envía el trabajo y GASTA créditos")
    a.add_argument("--url", default=os.environ.get("COMFY_URL", "http://127.0.0.1:8190"))
    a = a.parse_args()
    with open(a.foto, "rb") as f:
        if f.read(12)[4:] in (b"ftypheic", b"ftypheix", b"ftypmif1"):
            sys.exit("❌ La foto está en HEIC. Envíala como JPEG (o haz una captura de pantalla de la foto).")
    ancho, alto = (352, 640) if a.vertical else (640, 352)
    cuadros = a.segundos * 24 + 1  # siempre 8n+1, como exige LTX
    print(f"Plan: 1 trabajo · {a.segundos} s · {ancho * 2}x{alto * 2} · foto: {os.path.basename(a.foto)}\n"
          f"Movimiento: {a.movimiento}")
    if not a.autorizado:
        print("Solo es el plan: no se ha subido ni generado nada."); return
    try:
        e = pedir(a.url + "/estado")
    except (urllib.error.URLError, OSError):
        sys.exit("❌ El puente está apagado. Ejecuta ./iniciar.sh 1")
    if e["usados"] >= e["max_trabajos"]:
        sys.exit("❌ El puente no permite más trabajos. Ejecuta ./iniciar.sh 1")
    dir_ = os.path.join(AQUI, "salidas", time.strftime("%Y%m%d-%H%M%S")); os.makedirs(dir_)
    foto = os.path.join(dir_, "inicio.png")
    r = subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", a.foto, "-frames:v", "1", "-vf",
                        f"scale={ancho * 2}:{alto * 2}:force_original_aspect_ratio=increase,crop={ancho * 2}:{alto * 2}", foto])
    if r.returncode: sys.exit("❌ No se pudo leer la foto")
    nombre = cliente(a.url, "upload", foto)["name"]
    # json.dumps evita que un texto como "123" o "true" cambie de tipo.
    sets = {"395.image": nombre, "364.text": json.dumps(a.movimiento), "356.width": ancho, "356.height": alto,
            "356.length": cuadros, "366.frames_number": cuadros, "338.noise_seed": a.semilla}
    pid = cliente(a.url, "submit", os.path.join(SKILL, "workflows", "ltx25_i2v_two_pass.api.json"),
                  *[x for k, v in sets.items() for x in ("--set", f"{k}={v}")])["prompt_id"]
    print(f"Trabajo enviado: {pid}", flush=True)
    r = cliente(a.url, "wait", pid, "--timeout", "1800")[0]
    if r["status"] != "done":
        m = r.get("messages") or [[None, {}]]
        sys.exit(f"❌ {r['status']}: {m[0][1].get('exception_message', 'sin detalle')}\n"
                 f"   Si sigue en marcha, recupéralo con: comfy_client.py --url {a.url} fetch {pid}")
    for f in cliente(a.url, "fetch", pid, "--out", dir_): print("✅", f)
    ms = pedir(f"{a.url}/history/{pid}")[pid]["metrics"].get("execution_ms")
    if ms:
        print(f"Tiempo de GPU: {ms / 1000:.0f} s (~{ms / 1000 * CREDITOS_POR_SEGUNDO:.0f} créditos estimados; "
              "confirma el costo real en tu cuenta)")


if __name__ == "__main__":
    main()
