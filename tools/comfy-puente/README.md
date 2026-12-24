# Puente para Comfy Cloud

Permite usar [Open Higgsfield Skills](https://github.com/mojomast/open-higgsfield-skills) con Comfy Cloud sin modificar el paquete. Los skills hablan con el puente en `127.0.0.1` y este traduce a la API v2 de Comfy Cloud. Solo necesita Python 3.9 o superior.

**Estado:** probado con un servidor simulado. Aún no se ha probado con Comfy Cloud real.

## Uso

```sh
# Solo lectura (por defecto): revisa nodos y modelos; no sube ni genera nada
python3 puente.py

# Permite como máximo 5 generaciones hasta reiniciar el puente
python3 puente.py --max-trabajos 5

# En otra terminal
export COMFY_URL=http://127.0.0.1:8190
```

La clave se lee de `COMFY_API_KEY`. No debe guardarse en el repositorio ni escribirse en el chat.

## Protecciones

- Sin `--max-trabajos` no se puede gastar. El límite cuenta trabajos, **no créditos**: un trabajo largo cuesta más.
- Un envío con resultado dudoso no se repite, para no pagar dos veces.
- La clave no se imprime ni se envía al almacenamiento de archivos.
- No se reenvían claves de nodos de pago de terceros.
- Se rechazan flujos que usan un archivo que no se ha subido.
- Solo escucha en el propio equipo y rechaza peticiones de páginas web.

## Pruebas

```sh
OHS_DIR=/ruta/a/open-higgsfield-skills ./probar.sh
```

Sin `OHS_DIR` se omiten las pruebas con los scripts reales del paquete.

## Pendiente de comprobar con la nube real

- Que `/api/object_info` siga disponible. Es de la API v1, marcada como obsoleta; la v2 no ofrece equivalente.
- Que todos los nodos de carga acepten referencias `core/ASSET`, en especial `VHS_LoadVideo`.
- Que existan los nodos y modelos de cada flujo, y cuánto cuesta cada uno.

## Límites del paquete (no del puente)

- `direct.py` oculta los errores de generación y puede terminar «bien» con piezas ausentes. Hay que leer los mensajes `[puente]`.
- La ruta de voz necesita una muestra (`audio.voiceover.params.voice`); sin ella no hay narración. Usar solo voces con consentimiento.
- La plantilla de voz usa inglés y la ruta del director no permite cambiarlo. Para narrar en español hay que fijar `1.language` llamando al cliente directamente.
- Sin un modelo de visión (`VLM_ENDPOINT`) ninguna imagen se aprueba y se agotan los reintentos, lo que multiplica el gasto.
