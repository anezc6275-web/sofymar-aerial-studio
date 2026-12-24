# Open Higgsfield Skills gratis, desde el iPhone

Instala el [proyecto original](https://github.com/mojomast/open-higgsfield-skills) (versión fija) para Claude Code y usa solo recursos sin costo. En el chat basta con escribir `/video-nube` y pedir el video.

## Qué se puede hacer

| Función | Dónde | Qué falta |
|---|---|---|
| Guion, biblia de personajes, plan de tomas, continuidad, control de calidad, montaje, subtítulos desde el guion | Contenedor de Claude | Nada |
| Voz en español, recorte de fondo, composición, más fluidez (FILM) | ComfyUI en CPU (`instalar.sh --cpu`), lento | Nada |
| **Inmobiliario**: movimiento de cámara desde tus fotos (`camera.fun`) | GPU gratuita | Cuenta Kaggle |
| **Publicidad**: imagen (`still.flux2_4b`) + cámara + voz + música | GPU gratuita | Cuenta Kaggle |
| **Avatares**: foto + audio (`video.lipsync_wan`, InfiniteTalk) | GPU gratuita, lo más justo de memoria | Cuenta Kaggle |
| Efectos de sonido (`audio.sfx3`), aumento de resolución (`post.upscale`), control de pose | GPU gratuita, con manifiesto propio | Cuenta Kaggle |

## Qué no cabe en una GPU gratuita de 16 GB

El paquete no cobra nada: lo que cuesta es alquilar una GPU mayor. La tienen Colab de pago, RunPod o Comfy Cloud.

- Video cinematográfico LTX-2.5 (`video.i2v`, `video.t2v`): unos 40 GB de modelos. Es la mayor diferencia de calidad.
- Sincronización labial LTX y doblaje de un video existente (`video.lipsync`, `video.redub`).
- Cambio de estilo, efectos y cambio de formato generativo (`vfx.restyle`, `vfx.effect_ltx`, `post.reframe`).
- Dudosos, sin comprobar: edición Qwen (`fix.edit`), cambio de personaje (`vfx.swap`), Wan S2V, imagen a 3D y entrenamiento de LoRA.

## Archivos

- `instalar.sh`: descarga el paquete en `.paquete/` y enlaza sus 37 skills en `~/.claude/skills`.
- `ajustar.py`: correcciones mínimas a la copia local (rutas de Linux, dos enlaces de descarga, voz en español, duración del avatar y la música).
- `crear.py`: proyecto y cuaderno para `inmueble`, `anuncio`, `avatar` o un manifiesto propio. No genera.
- `kaggle.py`: `cuota`, `enviar`, `estado`, `recoger`. `enviar` está bloqueado sin `--autorizado`.
- `pruebas.py`: pruebas con ComfyUI y Kaggle simulados.

## Cuenta gratuita de Kaggle

1. Crear la cuenta en kaggle.com y verificar el teléfono (sin eso no hay GPU ni internet). No añadir tarjeta.
2. Settings → API → Generate New Token.
3. Guardarlo en el formulario seguro que abre Claude (host `api.kaggle.com`), nunca en el chat.

El cuaderno se envía privado, con un máximo de 5 h, y solo si la cuenta **no** tiene activado el pago por GPU. Alternativa sin token: subir `trabajos/NOMBRE/kaggle.ipynb` a mano en kaggle.com con GPU T4 e internet activados.

## Límites

- Solo se ha probado `camera.fun` en una GPU real. Imagen, música y avatar siguen sin medir. El propio paquete avisa de que varios modelos pueden no caber.
- Primera toma real (2026-12-24): 5 s, 23 min en una T4, casa fiel a la foto. El aumento de resolución (`--mejorar`, x2) aún no se ha probado.
- No hay 4K nativo: un archivo 4K se obtiene ampliando, sin detalle real nuevo.
- Tomas de 2 a 5 s a 832×480 (o vertical) y 16 fps; el avatar, hasta 20 s a 25 fps.
- `camera.fun` inventa lo que la foto no muestra. En inmuebles, movimientos cortos, revisar cada toma e indicar que es un video generado.
- El efecto de lentes y LUT (`post.grade`) necesita un nodo de profundidad que no se instala en CPU; el color puede ajustarse con ffmpeg.
- Avatares: solo personas que hayan dado su consentimiento. Colab gratuito lo restringe además en sus condiciones; por eso no se usa su túnel.
- Antes de vender un video, revisar la licencia de cada modelo y las condiciones de Kaggle sobre uso comercial.
