#!/usr/bin/env python3
"""Correcciones mínimas a la copia local de Open Higgsfield Skills. Repetible.

- Avatar (InfiniteTalk): rutas con barra de Windows, que fallan en Linux; duración y
  tamaño fijos en 5 s horizontales, que ahora siguen al proyecto.
- Dos modelos sin enlace de descarga en el original (ambos Apache 2.0).
- Música: la duración pedida llega también al codificador (el original dejaba 120 s).
- Aumento de resolución: el video se procesa por tramos para caber en 16 GB, y con corrección
  de color, para no alterar los tonos de la toma.
- Ruta nueva audio.voice_es: la misma plantilla de voz, en español y sin muestra.
"""
import json, os, sys

HF = "https://huggingface.co/"
KLEIN = "qwen_3_4b_fp4_flux2.safetensors"
WAN = "WanVideo/wan2.1-i2v-14b-480p-Q4_K_M.gguf"
MODELOS = {
    KLEIN: {"dir": "text_encoders", "bytes": 3850000000, "gated": False, "license": "apache-2.0 (ficha del modelo)",
            "url": HF + "Comfy-Org/Flux-2-Klein-4B/resolve/5b3abca5c0dc1ecd4eaf3340868d09063fc1c965/split_files/text_encoders/" + KLEIN},
    WAN: {"dir": "diffusion_models/WanVideo", "bytes": 11340000000, "gated": False, "license": "apache-2.0 (ficha del modelo)",
          "url": HF + "city96/Wan2.1-I2V-14B-480P-gguf/resolve/b4b6b3b3f0f64975fb33b1d5d1a46ca24e065f03/wan2.1-i2v-14b-480p-Q4_K_M.gguf"},
}
RUTA_AVATAR = ("image=1.image; audio=6.audio; prompt=13.positive_prompt; seed=15.seed",
               "image=1.image; audio=6.audio; prompt=13.positive_prompt; seed=15.seed; frames=8.num_frames; "
               "width=2.width,14.width; height=2.height,14.height")
VOZ_ES = ("| audio.voice_es | audio | narration in Spanish, no voice sample | voiceover | voice_es.api.json | "
          "text=1.text; seed=1.seed | Chatterbox Multilingual (MIT) | - | * |")


def ajustar(raiz):
    s = os.path.join(raiz, "skills")

    def leer(p):
        with open(os.path.join(s, p), encoding="utf-8") as f: return json.load(f)

    def guardar(p, d):
        with open(os.path.join(s, p), "w", encoding="utf-8") as f: json.dump(d, f, indent=1, ensure_ascii=False)

    p = "lip-sync/workflows/wan21_infinitetalk_single.api.json"; w = leer(p)
    for n in w.values():
        for k, v in n["inputs"].items():
            if isinstance(v, str) and v.startswith("WanVideo\\"): n["inputs"][k] = v.replace("\\", "/")
    guardar(p, w)
    guardar(p.replace(".api.json", ".defaults.json"), {"fps": 25, "frame_rule": "4n+1"})

    p = "flux3-klein-stills/workflows/flux2_klein_t2i_lean.api.json"; w = leer(p)
    for n in w.values():
        if n["inputs"].get("clip_name") == "qwen_3_4b_fp8_mixed.safetensors": n["inputs"]["clip_name"] = KLEIN
    guardar(p, w)

    w = leer("voiceover/workflows/voice_chatterbox_multilingual.api.json")
    del w["2"]; w["1"]["inputs"].pop("audio_prompt"); w["1"]["inputs"]["language"] = "Spanish (es)"
    guardar("voiceover/workflows/voice_es.api.json", w)
    p = "video-upscale/workflows/seedvr2_video_upscale.api.json"; w = leer(p)
    w["120"] = {"class_type": "SeedVR2TemporalChunk", "inputs": {"latent": ["106", 0], "temporal_overlap": 2, "chunking_mode": "auto"}}
    w["121"] = {"class_type": "SeedVR2TemporalMerge", "inputs": {"latents": ["109", 0], "temporal_overlap": ["120", 1]}}
    w["114"]["inputs"]["vae_conditioning"] = w["109"]["inputs"]["latent_image"] = ["120", 0]
    w["110"]["inputs"]["samples"] = ["121", 0]
    w["113"]["inputs"]["color_correction_method"] = "lab"
    guardar(p, w)

    # El empaquetador lee de requirements.md qué nodos necesita cada flujo.
    p = os.path.join(s, "voiceover/references/requirements.md")
    with open(p, encoding="utf-8") as f: t = f.read()
    if "### workflows/voice_es.api.json" not in t:
        with open(p, "a", encoding="utf-8") as f:
            f.write("\n### workflows/voice_es.api.json\n| class_type | node pack |\n|---|---|\n"
                    "| FL_ChatterboxMultilingualTTS | https://github.com/filliptm/ComfyUI_Fill-ChatterBox |\n")

    p = "google-colab-runner/references/models.json"; m = leer(p)
    for k, v in MODELOS.items(): m["files"][k] = {**m["files"].get(k, {}), **v}
    guardar(p, m)

    p = os.path.join(s, "video-director/references/routing.md")
    with open(p, encoding="utf-8") as f: t = f.read()
    if RUTA_AVATAR[1] not in t:
        if t.count(RUTA_AVATAR[0]) != 1: sys.exit("La ruta del avatar cambió; revisa ajustar.py")
        t = t.replace(*RUTA_AVATAR)
    t = t.replace("; seconds=6.seconds; seed=4.seed |", "; seconds=6.seconds,4.duration; seed=4.seed |")
    if VOZ_ES not in t:
        l = t.split("\n"); i = [n for n, x in enumerate(l) if x.startswith("| audio.voice |")]
        l.insert(i[0] + 1, VOZ_ES); t = "\n".join(l)
    with open(p, "w", encoding="utf-8") as f: f.write(t)


if __name__ == "__main__":
    ajustar(sys.argv[1])
