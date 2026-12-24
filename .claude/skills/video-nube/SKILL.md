---
name: video-nube
description: Prepara y usa Open Higgsfield Skills con Comfy Cloud desde el iPhone. Usar cuando el propietario pida generar videos, imágenes, voz o música con Comfy Cloud u Open Higgsfield Skills, o comprobar esa conexión.
---

# Video en la nube

Todo está en `tools/comfy-puente`. El propietario usa solo un iPhone: responde en español, breve, sin pedirle comandos.

## Reglas de gasto

- `./iniciar.sh` sin número no puede gastar. Es el modo por defecto.
- **Solo** ejecuta `./iniciar.sh N` o `clip.py --autorizado` si el propietario acaba de aprobar en el chat esa generación concreta. Muéstrale antes el plan y el número de trabajos.
- Una aprobación vale para esa generación, no para repetirla ni para reintentar un fallo.
- Al terminar, ejecuta `./iniciar.sh` para volver a bloquear el gasto.
- Nunca pidas claves en el chat, ni contrates o cambies planes.

## Pasos

1. `./iniciar.sh`: descarga el paquete y enciende el puente en solo lectura.
2. `python3 -B comprobar.py`: revisa clave, nodos y modelos sin gastar.
3. Si no hay clave, explica cómo guardarla (ver README). Usa el formulario seguro solo si el propietario pide configurarla.
4. Clip de una foto: `python3 -B clip.py FOTO "movimiento en inglés"` muestra el plan. Con aprobación: `./iniciar.sh 1`, y luego lo mismo con `--autorizado`.
5. Envía el MP4 al propietario como archivo en el chat e informa el tiempo de GPU.

Para producciones completas, lee `tools/comfy-puente/.paquete/skills/video-director/SKILL.md`, usa `COMFY_URL=http://127.0.0.1:8190` y revisa antes los «Límites del paquete» del README. Los errores reales están en `.estado/puente.log`.

Los videos generados no sustituyen imágenes reales de una propiedad: avisa si el resultado inventa o altera algo visible, y recuerda revisar las licencias de los modelos antes de un uso comercial.
