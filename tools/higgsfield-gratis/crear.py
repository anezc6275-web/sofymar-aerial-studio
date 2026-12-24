#!/usr/bin/env python3
"""Crea un proyecto del paquete y lo empaqueta para una GPU gratuita de 16 GB.

No genera nada ni usa la red: escribe trabajos/<nombre>/ con el manifiesto
(formato video-director) y el cuaderno listo para enviar con kaggle.py.

  crear.py casa inmueble --foto fachada.jpg:dolly-in --foto sala.jpg:pan-right
  crear.py reloj anuncio --escena "a steel watch on wet black stone, dawn light:beauty-arc:water drops slide" --vertical
  crear.py ana avatar --foto ana.jpg --audio ana.m4a --descripcion "a woman speaks warmly to camera"
  crear.py casa --manifiesto propio.json      # manifiesto hecho con video-director

Extras: --segundos 5  --narracion "texto en español"  --musica "estilo"  --vertical
  --mejorar   añade el aumento de resolución x2 del paquete (post.upscale) a cada toma
"""
import argparse, base64, contextlib, importlib.util, io, json, math, os, re, shutil, subprocess, sys, time, zipfile

AQUI = os.path.dirname(os.path.abspath(__file__))
SKILLS = os.path.join(AQUI, ".paquete", "skills")
sys.dont_write_bytecode = True
RAIZ = "/tmp/ohs"           # en Kaggle: fuera de /kaggle/working para no guardar los modelos
LIMITE = 950_000            # margen propio para el tamaño del cuaderno
NEGATIVO = "warped walls, bent lines, morphing, melting, extra windows, people, text, watermark, blurry, low quality"


def colab():
    sys.path.insert(0, os.path.join(SKILLS, "google-colab-runner", "scripts"))
    import colab as c
    return c


def ff(*a):
    r = subprocess.run(["ffmpeg", "-y", "-loglevel", "error", *a], capture_output=True, text=True)
    if r.returncode: sys.exit("❌ No se pudo leer el archivo. Fotos en JPEG o PNG; audio en M4A, MP3 o WAV.\n" + r.stderr[-300:])


def foto(origen, destino, ancho, alto):
    with open(origen, "rb") as f:
        if f.read(12)[4:] in (b"ftypheic", b"ftypheix", b"ftypmif1"): sys.exit("❌ La foto está en HEIC: envíala en JPEG.")
    ff("-i", origen, "-frames:v", "1", "-q:v", "3", "-vf",
       f"scale={ancho}:{alto}:force_original_aspect_ratio=increase,crop={ancho}:{alto}", destino)


def movimientos():
    # El catálogo del paquete es Python puro; se carga solo ese archivo.
    p = os.path.join(SKILLS, "camera-control/assets/motionfield_nodes/core/camera_trajectory.py")
    e = importlib.util.spec_from_file_location("trayectorias", p); m = importlib.util.module_from_spec(e); e.loader.exec_module(m)
    return set(m.MOVES)


def manifiesto(a, d):
    with open(os.path.join(SKILLS, "video-director/references/examples/product-spot-15s.manifest.json"), encoding="utf-8") as f:
        m = json.load(f)
    ancho, alto = (480, 832) if a.vertical else (832, 480)
    tomas = []

    def toma(aprobada, escena, video):
        sid = f"s{len(tomas) + 1:02d}"
        still = {"route": "still.flux2_4b", "status": "done" if aprobada else "pending", "prompt": escena, "seed": None}
        if aprobada: still["approved"] = aprobada
        tomas.append({"id": sid, "beat": str(len(tomas) + 1), "start_s": 0, "duration_s": a.segundos, "type": "establishing",
                      "framing": "wide", "camera": video.get("params", {}).get("MOVES", "static"), "cast": [], "location": "", "narration": None,
                      "sfx": None, "chain_from": None, "transition_in": "cut", "still": still,
                      "video": {"status": "pending", "seed": None, **video}, "status": "pending"})

    def camara(mov, texto):
        if mov not in movimientos(): sys.exit(f"❌ Movimiento desconocido: {mov}\nDisponibles: {', '.join(sorted(movimientos()))}")
        return {"route": "camera.fun", "prompt": texto,
                "params": {"MOVES": mov, "CAM_W": str(ancho), "CAM_H": str(alto), "NEGATIVE": NEGATIVO, "STEPS": "20"}}

    if a.tipo == "avatar":
        if len(a.foto) != 1 or not a.audio: sys.exit("❌ El avatar necesita una --foto y un --audio")
        foto(a.foto[0], os.path.join(d, "s01.jpg"), ancho, alto)
        ff("-i", a.audio, "-t", "20", "-ac", "1", "-ar", "24000", "-b:a", "64k", os.path.join(d, "voz.mp3"))
        dur = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0",
                                    os.path.join(d, "voz.mp3")], capture_output=True, text=True, check=True).stdout)
        a.segundos = max(1, math.ceil(dur))
        toma("s01.jpg", "", {"route": "video.lipsync_wan", "prompt": a.descripcion,
                             "params": {"audio": "voz.mp3", "width": ancho, "height": alto}})
    for i, x in enumerate(a.foto if a.tipo == "inmueble" else [], 1):
        ruta, _, mov = x.rpartition(":") if ":" in x else (x, "", "dolly-in")
        foto(ruta, os.path.join(d, f"s{i:02d}.jpg"), ancho, alto)
        toma(f"s{i:02d}.jpg", "", camara(mov, "Photorealistic real estate footage of this exact property, natural light, "
                                             "straight architectural lines, smooth stabilized camera"))
    for x in a.escena if a.tipo == "anuncio" else []:
        escena, mov, accion = (x.split(":") + ["", ""])[:3]
        toma(None, escena, camara(mov or "dolly-in", accion or escena))
    if not tomas: sys.exit("❌ Falta al menos una --foto (inmueble) o una --escena (anuncio)")
    for i, t in enumerate(tomas): t["start_s"] = i * a.segundos
    total = a.segundos * len(tomas)
    if a.mejorar:
        for t in tomas: t["extra"] = [{"route": "post.upscale", "status": "pending"}]
    if a.narracion: tomas[0]["narration"] = a.narracion
    m.update(id=a.nombre, created=time.strftime("%Y-%m-%dT%H:%M:%S"), tier="draft", tier_reason="GPU gratuita T4 de 16 GB",
             shots=tomas, post=[], caps={**m["caps"], "max_renders": 40}, log=[],
             stages={k: "pending" for k in m["stages"]},
             bible={"path": "bible.md", "logline": a.nombre, "cast": [], "style": "", "lut": None, "voice": ""},
             target={"kind": "google_colab", "url": "", "gpu": "T4", "vram_gb": 16,
                     "budget": {"max_gpu_minutes": 240, "max_credits": 0}})
    m["brief"].update(prompt=a.nombre, length_s=total, aspect="9:16" if a.vertical else "16:9", fps=24, style="",
                      deliverables=["9:16" if a.vertical else "16:9"], commercial_use=True, defaults_used=[],
                      audio={"narration": bool(a.narracion), "music": bool(a.musica), "sfx": False,
                             "lip_sync": a.tipo == "avatar", "music_file": None, "language": "es"})
    m["audio"] = {"sfx": []}
    if a.narracion: m["audio"]["voiceover"] = {"route": "audio.voice_es", "status": "pending", "params": {}, "seed": 7}
    if a.musica: m["audio"]["music"] = {"route": "audio.music", "status": "pending",
                                        "params": {"tags": a.musica + ", instrumental, no vocals", "lyrics": "[instrumental]"}}
    m["assembly"] = {"status": "pending", "xfade": 0, "beats_file": None, "captions": "sidecar", "exports": [], "output": None}
    m["cost"].update(renders=0, estimate_gpu_minutes=None, actual_gpu_minutes=0)
    return m


def cuaderno(paquete, nombre):
    """Convierte el cuaderno de Colab del paquete en uno para Kaggle, con los mismos pasos de trabajo."""
    lee = lambda p: json.load(open(os.path.join(paquete, p), encoding="utf-8"))
    nb, jobs = lee(f"{nombre}.ipynb"), lee("jobs.json")
    if jobs["missing_assets"]: sys.exit(f"❌ Faltan archivos: {jobs['missing_assets']}")
    todos = lee("models.json")["files"]
    for t in jobs["tiers"].values():
        # El original genera una imagen aunque la toma ya parta de una foto.
        usados = {f["from"].split(":", 1)[1] for j in t["jobs"] for f in j["files"] if f["from"].startswith(("job:", "lastframe:"))}
        t["jobs"] = [j for j in t["jobs"] if j["kind"] != "still" or j["id"] in usados]
        if t["notes"]: sys.exit("❌ " + "; ".join(t["notes"]))
        t["models"] = sorted({m for j in t["jobs"] for m in colab().route_models(j["route"])})
    pide = jobs["tiers"]["draft"]["models"]
    malos = [f for f in pide if not todos.get(f, {}).get("url") or todos[f].get("gated")]
    if malos: sys.exit(f"❌ Modelos sin descarga libre: {malos}")
    json.dump(jobs, open(os.path.join(paquete, "jobs.json"), "w"), indent=1)
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as z:
        for r, _, fs in os.walk(paquete):
            for f in fs:
                rel = os.path.relpath(os.path.join(r, f), paquete)
                # Fotos y audio incluidos: así no hay que subirlos aparte.
                if not rel.endswith(".ipynb") and rel != "README.md": z.write(os.path.join(r, f), rel)
    c = {i: "".join(x["source"]) for i, x in enumerate(nb["cells"])}
    c[1] = re.sub(r'OUTPUT = "drive"', 'OUTPUT = "zip"', re.sub(r'TUNNEL = "cloudflared"', 'TUNNEL = "none"', c[1]))
    c[1] = re.sub(r"MAX_SESSION_MINUTES = \d+", "MAX_SESSION_MINUTES = 240", c[1])
    c[2] = re.sub(r'PAYLOAD = "[^"]*"', lambda _: f'PAYLOAD = "{base64.b64encode(buf.getvalue()).decode()}"', c[2], count=1)
    # El ejecutor corta cada trabajo a los 30 min; en una T4 una toma ya tarda unos 20.
    c[9] = c[9].replace('"--max-minutes"', '"--timeout", "7200", "--max-minutes"')
    fin = f'''import shutil
shutil.copytree(f"{{ROOT}}/{{BUNDLE}}/outputs", "/kaggle/working/outputs", dirs_exist_ok=True)
shutil.copy2(f"{{ROOT}}/comfyui.log", "/kaggle/working/comfyui.log")
if rc != 0: raise RuntimeError(f"Trabajos incompletos (código {{rc}}); revisa outputs/state.json y comfyui.log")'''
    celda = lambda i, s: {"cell_type": "code", "id": f"ohs-{i:02d}", "metadata": {}, "execution_count": None, "outputs": [],
                          "source": s.replace("/content", RAIZ).splitlines(True)}
    pasos = [c[i] for i in (1, 2, 3, 4, 5, 6, 9)] + [fin]
    texto = json.dumps({"cells": [celda(i, s) for i, s in enumerate(pasos)], "nbformat": 4, "nbformat_minor": 5,
                        "metadata": {"kernelspec": {"name": "python3", "display_name": "Python 3", "language": "python"},
                                     "language_info": {"name": "python"}}})
    if len(texto) > LIMITE: sys.exit(f"❌ El cuaderno ocupa {len(texto) // 1000} kB (máximo {LIMITE // 1000}). Usa menos fotos por envío.")
    gb = sum(todos[f]["bytes"] for f in pide) / 1e9
    return texto, jobs["tiers"]["draft"]["jobs"], gb


def main():
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument("nombre"); a.add_argument("tipo", nargs="?", choices=["inmueble", "anuncio", "avatar"])
    a.add_argument("--foto", action="append", default=[]); a.add_argument("--escena", action="append", default=[])
    a.add_argument("--audio"); a.add_argument("--descripcion", default="a person speaks naturally to the camera, subtle head movement")
    a.add_argument("--segundos", type=int, default=5, choices=range(2, 6)); a.add_argument("--vertical", action="store_true")
    a.add_argument("--mejorar", action="store_true")
    a.add_argument("--narracion"); a.add_argument("--musica"); a.add_argument("--manifiesto")
    a = a.parse_args()
    if not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", a.nombre) or len(a.nombre) > 40: sys.exit("❌ Nombre: solo minúsculas, números y guiones")
    if not a.tipo and not a.manifiesto: sys.exit("❌ Indica inmueble, anuncio, avatar o --manifiesto")
    d = os.path.join(AQUI, "trabajos", a.nombre)
    if os.path.exists(d): sys.exit(f"❌ Ya existe trabajos/{a.nombre}; usa otro nombre")
    os.makedirs(d); listo = False
    try:
        man = a.manifiesto
        if not man:
            man = os.path.join(d, "manifest.json")
            m = manifiesto(a, d)
            with open(man, "w", encoding="utf-8") as f: json.dump(m, f, indent=1, ensure_ascii=False)
        with open(man, encoding="utf-8") as f: mid = json.load(f)["id"]
        salida = io.StringIO()
        with contextlib.redirect_stdout(salida): rc = colab().package(man, os.path.join(d, "paquete"), make_zip=False)
        if rc: sys.exit("❌ " + salida.getvalue())
        texto, trabajos, gb = cuaderno(os.path.join(d, "paquete", f"{mid}-google-colab"), mid)
        with open(os.path.join(d, "kaggle.ipynb"), "w", encoding="utf-8") as f: f.write(texto)
        listo = True
    finally:
        if not listo: shutil.rmtree(d)
    print(f"✅ Proyecto listo: trabajos/{a.nombre} ({len(texto) // 1000} kB)")
    for j in trabajos: print(f"   {j['id']}: {j['route']}")
    print(f"   Descarga en Kaggle: {gb:.0f} GB de modelos, sin costo. No se ha generado nada.")


if __name__ == "__main__":
    main()
