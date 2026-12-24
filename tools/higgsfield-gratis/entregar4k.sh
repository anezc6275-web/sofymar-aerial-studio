#!/bin/bash
# Amplía un video a un archivo vertical u horizontal de tamaño 4K. No añade detalle real.
#   ./entregar4k.sh ENTRADA.mp4 SALIDA.mp4
set -euo pipefail
read -r w h < <(ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=p=0:s=x "$1" | tr x ' ')
if [ "$h" -gt "$w" ]; then W=2160 H=3840; else W=3840 H=2160; fi
ffmpeg -y -loglevel error -i "$1" -vf "scale=$W:$H:force_original_aspect_ratio=increase:flags=lanczos,crop=$W:$H,unsharp=5:5:0.4,setsar=1" \
  -c:v libx264 -preset fast -crf 17 -pix_fmt yuv420p -c:a copy -movflags +faststart "$2"
