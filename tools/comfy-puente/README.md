# Puente para Comfy Cloud

Permite usar [Open Higgsfield Skills](https://github.com/mojomast/open-higgsfield-skills) con Comfy Cloud sin modificar el paquete. Los skills hablan con el puente en `127.0.0.1` y este traduce a la API v2 de Comfy Cloud. Solo necesita Python 3.9 o superior.

> Opción de pago. La vía gratuita está en `tools/higgsfield-gratis`.

**Estado:** probado con un servidor simulado. La clave y el catálogo reales funcionan (2026-12-24). Aún no se ha hecho ninguna generación real.

## Desde el iPhone

1. En la app de Claude, abre una sesión de código con este repositorio y su entorno. Mientras no se fusione, elige la rama `claude/fervent-volta-542j7v`.
2. Escribe `/video-nube` y lo que necesitas. Claude prepara todo, siempre en solo lectura.
3. Adjunta la foto en JPEG. Claude muestra el plan y espera tu aprobación antes de gastar.

Cada sesión usa un equipo temporal: guarda los videos que recibas en el chat.

## Comandos (los ejecuta Claude)

```sh
./iniciar.sh                 # descarga y adapta el paquete; enciende el puente en solo lectura
python3 -B comprobar.py      # revisa clave, nodos y modelos sin gastar
python3 -B clip.py foto.jpg "slow forward aerial move"   # muestra el plan
./iniciar.sh 1               # GASTO: permite un trabajo
python3 -B clip.py foto.jpg "..." --autorizado           # GASTO: lo genera
./iniciar.sh detener
```

Los videos quedan en `salidas/` y los mensajes del puente en `.estado/puente.log`.

## Clave

Se guarda como **secreto de red** del entorno de Claude, nunca en el repositorio ni en el chat. Para el servidor `cloud.comfy.org`:

| API | Cabecera | Prefijo |
|---|---|---|
| v2 (generar) | `Authorization` | `Bearer` |
| v1 (catálogo de nodos) | `X-API-Key` | ninguno |

Comprobado el 2026-12-24: con el secreto `Authorization` basta para las dos API. El segundo solo haría falta si la v1 empezara a rechazarlo.

## Cambios al paquete

`iniciar.sh` descarga una versión fija y `adaptar.py` cambia solo la copia local:

- **Video desde imagen:** el original usa un modelo GGUF y un nodo adicional que no están en las plantillas oficiales. Se usan los tres archivos de la plantilla `video_ltx2_5_i2v`.
- **Duración:** el audio quedaba fijo en 121 fotogramas aunque cambiara la del video.

La ruta `video.i2v_se` no sirve como alternativa predeterminada: exige también una imagen final.

## Protecciones

- Sin `--max-trabajos` no se puede gastar. El límite cuenta trabajos, **no créditos**: un trabajo largo cuesta más.
- Un envío con resultado dudoso no se repite, para no pagar dos veces.
- La clave no se imprime ni se envía al almacenamiento de archivos.
- No se reenvían claves de nodos de pago de terceros.
- Se rechazan flujos que usan un archivo que no se ha subido.
- Solo escucha en el propio equipo y rechaza peticiones de páginas web.

## Pruebas

```sh
./iniciar.sh && ./iniciar.sh detener   # descarga el paquete
./probar.sh
```

## Pendiente de comprobar con la nube real

- Que `/api/object_info` siga disponible. Es de la API v1, marcada como obsoleta; la v2 no ofrece equivalente.
- Que todos los nodos de carga acepten referencias `core/ASSET`, en especial `VHS_LoadVideo`.
- Cuánto cuesta cada flujo.

El 2026-12-24 había 63 de 92 flujos disponibles: video desde imagen, voz, música, efectos y edición de imagen (Qwen). FLUX 3 Klein no está; el director pasa solo a FLUX.2 Klein 4B, que sí está.

## Límites del paquete (no del puente)

- `direct.py` oculta los errores de generación y puede terminar «bien» con piezas ausentes. Hay que leer los mensajes `[puente]`.
- La ruta de voz necesita una muestra (`audio.voiceover.params.voice`); sin ella no hay narración. Usar solo voces con consentimiento.
- La plantilla de voz usa inglés y la ruta del director no permite cambiarlo. Para narrar en español hay que fijar `1.language` llamando al cliente directamente.
- Sin un modelo de visión (`VLM_ENDPOINT`) ninguna imagen se aprueba y se agotan los reintentos, lo que multiplica el gasto.
