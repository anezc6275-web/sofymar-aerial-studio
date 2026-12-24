#!/usr/bin/env python3
"""Ajusta una copia local de Open Higgsfield Skills para Comfy Cloud.

El flujo predeterminado de imagen a video usa un modelo GGUF y un nodo adicional
que no están en las plantillas oficiales. Se cambian sus cargadores por los de la
plantilla video_ltx2_5_i2v de Comfy-Org (consultada el 2026-12-24). El resto del
flujo no cambia. Se puede ejecutar varias veces.

  python3 adaptar.py <carpeta del paquete>
"""
import json, os, sys

FLUJO = "skills/ltx25-image-to-video/workflows/ltx25_i2v_two_pass.api.json"
RUTAS = "skills/video-director/references/routing.md"
CARGADORES = {
    "384": ("UNETLoader", {"unet_name": "ltx-2.5-22b-distilled-transformer-comfy-int8-convrot.safetensors",
                           "weight_dtype": "default"}),
    "385": ("VAELoader", {"vae_name": "ltx-2.5-video-vae-bf16.safetensors"}),
    "387": ("CLIPLoader", {"clip_name": "gemma4-12b-with-proj-ltx-2.5-comfy-int8-convrot.safetensors",
                           "type": "ltxv", "device": "default"}),
}
ORIGINALES = {"384": ("UnetLoaderGGUF", "UNETLoader"), "385": ("VAELoader",), "387": ("CLIPLoader",)}
# El original cambia la duración del video pero deja el audio fijo en 121 fotogramas.
FOTOGRAMAS = ("frames=356.length; seed=338.noise_seed", "frames=356.length,366.frames_number; seed=338.noise_seed")


def adaptar(raiz):
    ruta = os.path.join(raiz, FLUJO)
    with open(ruta, encoding="utf-8") as f:
        flujo = json.load(f)
    for nid, (clase, entradas) in CARGADORES.items():
        if flujo.get(nid, {}).get("class_type") not in ORIGINALES[nid]:
            sys.exit(f"El flujo de video cambió (nodo {nid}); revisa adaptar.py antes de continuar")
        flujo[nid] = {"class_type": clase, "inputs": entradas}
    with open(ruta, "w", encoding="utf-8") as f:
        json.dump(flujo, f, indent=1, ensure_ascii=False)

    ruta = os.path.join(raiz, RUTAS)
    with open(ruta, encoding="utf-8") as f:
        lineas = f.read().split("\n")
    i = [n for n, l in enumerate(lineas) if l.startswith("| video.i2v |")]
    if len(i) != 1 or not any(x in lineas[i[0]] for x in FOTOGRAMAS):
        sys.exit("La ruta video.i2v cambió; revisa adaptar.py antes de continuar")
    lineas[i[0]] = lineas[i[0]].replace(*FOTOGRAMAS)
    with open(ruta, "w", encoding="utf-8") as f:
        f.write("\n".join(lineas))


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    adaptar(sys.argv[1])
    print("Paquete adaptado para Comfy Cloud")
