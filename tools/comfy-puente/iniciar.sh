#!/bin/sh
# Prepara y enciende el puente. Uso:
#   ./iniciar.sh            solo lectura: no puede gastar
#   ./iniciar.sh N          permite como máximo N trabajos (GASTA créditos al generar)
#   ./iniciar.sh detener
set -eu
cd "$(dirname "$0")"
REPO=https://github.com/mojomast/open-higgsfield-skills
VERSION=5a1a2d492540d349a2d84d413e4b71f88aa94519  # versión revisada
PUERTO=${PUERTO:-8190}; NUBE=${COMFY_NUBE:-https://cloud.comfy.org}
MAX=${1:-0}
mkdir -p .estado

detener() {
  [ -f .estado/pid ] || return 0
  p=$(cat .estado/pid)
  # Solo se detiene si ese proceso es realmente el puente.
  case "$(ps -p "$p" -o args= 2>/dev/null)" in *puente.py*) kill "$p"; sleep 0.3 ;; esac
  rm -f .estado/pid
}
if [ "$MAX" = detener ]; then detener; echo "Puente detenido"; exit 0; fi
case "$MAX" in ''|*[!0-9]*) echo "Uso: ./iniciar.sh [N|detener]"; exit 2 ;; esac

if [ "$(git -C .paquete rev-parse --show-toplevel 2>/dev/null)" != "$PWD/.paquete" ] ||
   [ "$(git -C .paquete rev-parse HEAD 2>/dev/null)" != "$VERSION" ]; then
  echo "Descargando Open Higgsfield Skills..."
  rm -rf .paquete
  git init -q .paquete
  git -C .paquete fetch -q --depth 1 "$REPO" "$VERSION"
  git -C .paquete checkout -q FETCH_HEAD
fi
python3 -B adaptar.py .paquete

detener
nohup python3 -B puente.py --puerto "$PUERTO" --nube "$NUBE" --max-trabajos "$MAX" >.estado/puente.log 2>&1 </dev/null &
echo $! >.estado/pid
i=0
until curl -fs --noproxy '*' -m 2 "http://127.0.0.1:$PUERTO/estado" >/dev/null 2>&1; do
  i=$((i + 1))
  if [ $i -gt 30 ] || ! kill -0 "$(cat .estado/pid)" 2>/dev/null; then cat .estado/puente.log; exit 1; fi
  sleep 0.2
done
cat .estado/puente.log
echo "Listo: export COMFY_URL=http://127.0.0.1:$PUERTO"
