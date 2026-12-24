#!/bin/bash
# Instala Open Higgsfield Skills (proyecto original, versión fija) para Claude Code. Gratis.
#   ./instalar.sh          los 37 skills
#   ./instalar.sh --cpu    además, ComfyUI local en CPU para voz, recortes y subtítulos (~3 GB)
set -euo pipefail
cd "$(dirname "$0")"
REPO=https://github.com/mojomast/open-higgsfield-skills
VERSION=5a1a2d492540d349a2d84d413e4b71f88aa94519
if [ "$(git -C .paquete rev-parse HEAD 2>/dev/null)" != "$VERSION" ] || [ ! -d .paquete/.git ]; then
  rm -rf .paquete && git init -q .paquete
  git -C .paquete fetch -q --depth 1 "$REPO" "$VERSION"
  git -C .paquete checkout -q FETCH_HEAD
fi
python3 -B ajustar.py .paquete
# Enlaces: Claude Code los descubre y siguen siendo los archivos del proyecto original.
mkdir -p "$HOME/.claude/skills"
n=0
for d in "$PWD"/.paquete/skills/*/; do
  s=$(basename "$d"); destino="$HOME/.claude/skills/$s"
  if [ -e "$destino" ] && [ ! -L "$destino" ]; then echo "Se conserva tu skill existente: $s"; continue; fi
  ln -sfn "${d%/}" "$destino"; n=$((n + 1))
done
echo "$n skills instalados en ~/.claude/skills"
[ "${1:-}" = --cpu ] || exit 0

C=${COMFY_CPU:-$HOME/.cache/ohs-comfyui}
LOCK=.paquete/skills/google-colab-runner/references/custom-nodes.lock.json
bajar() { # url commit carpeta
  [ "$(git -C "$3" rev-parse HEAD 2>/dev/null)" = "$2" ] && [ -d "$3/.git" ] && return 0
  rm -rf "$3"; git init -q "$3"; git -C "$3" fetch -q --depth 1 "$1" "$2"; git -C "$3" checkout -q FETCH_HEAD
}
fijo() { python3 -c "import json,sys; print(json.load(open('$LOCK'))['packs'][sys.argv[1]])" "$1"; }
bajar https://github.com/comfyanonymous/ComfyUI "$(python3 -c "import json; print(json.load(open('$LOCK'))['comfyui']['commit'])")" "$C"
for p in filliptm/ComfyUI_Fill-ChatterBox Kosinkadink/ComfyUI-VideoHelperSuite; do
  bajar "https://github.com/$p" "$(fijo "https://github.com/$p")" "$C/custom_nodes/$(basename $p)"
done
for a in camera-lens-lut/assets/comfyui-backlot background-matte/assets/comfyui-platelock; do
  ln -sfn "$PWD/.paquete/skills/$a" "$C/custom_nodes/$(basename $a)"
done
[ -x "$C/.venv/bin/python" ] || uv venv -q --python 3.12 "$C/.venv"
uv pip install -q --python "$C/.venv/bin/python" --index https://download.pytorch.org/whl/cpu --index-strategy unsafe-best-match \
  torch torchvision torchaudio -r "$C/requirements.txt" $(for r in "$C"/custom_nodes/*/requirements.txt; do echo "-r $r"; done)
# Dos modelos pequeños (0,5 GB): recorte de fondo e interpolación.
python3 - .paquete "$C" <<'PY'
import json, os, sys, urllib.request
m = json.load(open(sys.argv[1] + "/skills/google-colab-runner/references/models.json"))["files"]
for f in ("birefnet.safetensors", "film_net_fp16.safetensors"):
    d = os.path.join(sys.argv[2], "models", m[f]["dir"], f)
    if os.path.exists(d): continue
    os.makedirs(os.path.dirname(d), exist_ok=True)
    urllib.request.urlretrieve(m[f]["url"], d + ".part"); os.replace(d + ".part", d)
PY
echo "ComfyUI en CPU instalado en $C"
