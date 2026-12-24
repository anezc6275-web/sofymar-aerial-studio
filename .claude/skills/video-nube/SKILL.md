---
name: video-nube
description: Crea videos publicitarios, inmobiliarios y avatares hablantes con Open Higgsfield Skills gratis desde el iPhone. Usar cuando el propietario pida generar videos, imágenes, voz o música, instalar o comprobar Open Higgsfield Skills, o usar Kaggle o Comfy Cloud para ello.
---

# Video gratis en la nube

Trabaja en `tools/higgsfield-gratis` (lee su README para límites y funciones). El propietario usa solo un iPhone: responde en español, breve, sin pedirle comandos.

## Reglas

- Vía gratuita siempre. No propongas ni uses servicios de pago salvo que lo pida.
- **Solo** ejecuta `kaggle.py enviar NOMBRE --autorizado` si acaba de aprobar en el chat ese envío concreto. Una aprobación no vale para repetirlo.
- Nunca pidas claves en el chat. Token de Kaggle: formulario seguro, host `api.kaggle.com`, tipo bearer.
- Avatares: pregunta si la persona dio su consentimiento. Inmuebles: revisa que el video no invente ni altere la propiedad.

## Pasos

1. `./instalar.sh`. Añade `--cpu` solo para voz, recorte de fondo o interpolación locales.
2. Planifica con los skills originales `story-bible` y `shot-planning` si el encargo lo merece.
3. Crea el proyecto con `crear.py` (`--help` muestra ejemplos). Los textos de imagen y movimiento van en inglés; la narración, en español. Para casos avanzados, manifiesto propio de `video-director` y `--manifiesto`.
4. Muestra las tomas y pide aprobación. Después: `KAGGLE_USUARIO=… python3 -B kaggle.py enviar NOMBRE --autorizado`.
5. `kaggle.py estado NOMBRE` y, al terminar, `kaggle.py recoger NOMBRE`. Si falla, lee `resultado/kaggle.log` y `resultado/comfyui.log` antes de proponer otro envío.
6. Mira fotogramas de cada toma y pasa `shot-qc`. Monta con `film-assembly/scripts/assemble.py --run` y subtitula con `subtitles-captions/scripts/make_srt.py`. Comprueba que la narración no quede cortada.
7. Envía el MP4 al chat.

ComfyUI en CPU: `~/.cache/ohs-comfyui/.venv/bin/python ~/.cache/ohs-comfyui/main.py --cpu --listen 127.0.0.1`, con `COMFY_URL=http://127.0.0.1:8188`. En `voice_es.api.json` pon `1.use_cpu=true`. Los pesos de voz se descargan solos la primera vez.

Comfy Cloud es de pago y queda como opción aparte: `tools/comfy-puente/README.md`.
