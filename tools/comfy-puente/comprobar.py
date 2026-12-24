#!/usr/bin/env python3
"""Comprueba clave, nodos y modelos de Comfy Cloud SIN subir ni generar nada.

Solo hace dos consultas GET.

  python3 comprobar.py            # rutas básicas: imagen, video, voz, música y efectos
  python3 comprobar.py --todas    # además, resumen de todos los flujos del paquete

Salida: 0 = listo, 1 = falta algo, 2 = no se pudo comprobar.
"""
import argparse, glob, json, os, re, sys
import puente

AQUI = os.path.dirname(os.path.abspath(__file__))
PAQUETE = os.path.join(AQUI, ".paquete")
BASICAS = (("Imagen", "flux3-klein-stills/workflows/flux3_klein_distilled_t2i.api.json"),
           ("Video desde imagen", "ltx25-image-to-video/workflows/ltx25_i2v_two_pass.api.json"),
           ("Voz", "voiceover/workflows/voice_chatterbox_multilingual.api.json"),
           ("Música", "music-sfx/workflows/music_ace_step15.api.json"),
           ("Efectos de sonido", "music-sfx/workflows/sfx_stable_audio_open.api.json"))
PESO = re.compile(r"\.(safetensors|sft|ckpt|pt|pth|bin|gguf|onnx)$", re.I)
GUARDA = "00000000-0000-0000-0000-000000000000"  # trabajo inexistente


def opciones(spec):
    if isinstance(spec, list) and spec:
        if isinstance(spec[0], list):
            return spec[0]
        if spec[0] == "COMBO" and len(spec) > 1 and isinstance(spec[1], dict):
            return spec[1].get("options")
    return None


def revisar(flujo, info):
    """Devuelve (nodos ausentes, modelos ausentes, modelos que el catálogo no permite confirmar)."""
    nodos, modelos, dudosos = set(), set(), set()
    for n in flujo.values():
        clase = n["class_type"]
        if clase not in info:
            nodos.add(clase); continue
        ent = info[clase].get("input") or {}
        spec = {**(ent.get("required") or {}), **(ent.get("optional") or {})}
        for k, v in n.get("inputs", {}).items():
            if isinstance(v, str) and PESO.search(v):
                op = opciones(spec.get(k))
                if op is None: dudosos.add(v)
                elif v not in op: modelos.add(v)
    return sorted(nodos), sorted(modelos), sorted(dudosos)


def probar_clave(nube):
    """Pide un trabajo que no existe: 404 significa que la clave fue aceptada."""
    try:
        nube.json("GET", f"/api/v2/jobs/{GUARDA}")
    except puente.ErrorPuente as e:
        if e.codigo != 404:
            return e
    return None


def leer(ruta):
    with open(ruta, encoding="utf-8") as f:
        return json.load(f)


def main():
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument("--todas", action="store_true")
    a.add_argument("--paquete", default=PAQUETE)
    a.add_argument("--nube", default=os.environ.get("COMFY_NUBE", puente.NUBE))
    a = a.parse_args()
    sk = os.path.join(a.paquete, "skills")
    if not os.path.isdir(sk):
        print("❌ Falta el paquete. Ejecuta primero ./iniciar.sh"); return 2
    nube = puente.Nube(a.nube, os.environ.get("COMFY_API_KEY") or puente.MARCADOR, espera_max=20)

    e = probar_clave(nube)
    if e and e.codigo == 401:
        print("❌ Comfy Cloud no reconoce la clave, o aún no está guardada.\n"
              "   Guárdala como secreto de red para cloud.comfy.org: cabecera Authorization, prefijo Bearer.")
        return 2
    if e:
        print(f"❌ No se pudo comprobar la clave: {e}"); return 2
    print("✅ Clave aceptada (API v2)")
    try:
        info = nube.json("GET", "/api/object_info", v1=True)
    except puente.ErrorPuente as e:
        print(f"❌ No se pudo leer el catálogo de nodos (API v1): {e}")
        if e.codigo == 401:
            print("   Guarda la misma clave otra vez para cloud.comfy.org: cabecera X-API-Key, sin prefijo.")
        elif e.codigo == 429:
            print("   La suscripción parece inactiva.")
        return 2
    print(f"✅ Catálogo leído: {len(info)} nodos\n")

    listo = True
    for nombre, ruta in BASICAS:
        nodos, modelos, dudosos = revisar(leer(os.path.join(sk, ruta)), info)
        print(f"{'❌' if nodos or modelos else '⚠️ ' if dudosos else '✅'} {nombre}")
        for titulo, lista in (("Falta el nodo", nodos), ("Falta el modelo", modelos), ("Sin confirmar", dudosos)):
            for x in lista: print(f"   {titulo}: {x}")
        listo &= not (nodos or modelos)
    if a.todas:
        bien, total = 0, 0
        for ruta in glob.glob(os.path.join(sk, "*", "workflows", "**", "*.json"), recursive=True):
            w = leer(ruta)
            if "nodes" in w or not w or not all(isinstance(x, dict) and "class_type" in x for x in w.values()): continue
            total += 1; bien += not any(revisar(w, info)[:2])
        print(f"\nTodos los flujos: {bien} de {total} disponibles")
    print("\nNo se subió ni generó nada: 0 créditos gastados.")
    return 0 if listo else 1


if __name__ == "__main__":
    sys.exit(main())
