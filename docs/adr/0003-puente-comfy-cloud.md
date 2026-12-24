# ADR 0003 — Puente local para Comfy Cloud

Fecha: 2026-12-24 · Estado: aceptada (pendiente de validar con la nube real)

## Contexto

El propietario quiere usar Open Higgsfield Skills solo desde el iPhone, sin computadora Windows. El paquete habla la API clásica de ComfyUI; Comfy Cloud ofrece otra (v2).

## Decisión

- Crear `tools/comfy-puente`: un servidor local que traduce entre ambas API. El cliente del paquete se usa sin modificar.
- Usar la API v2. Solo el catálogo de nodos usa la v1, porque la v2 no lo ofrece.
- Gasto bloqueado por defecto; se habilita con un número máximo de trabajos.
- Python estándar, igual que el paquete, sin dependencias nuevas.

- Descargar el paquete en una versión fija y adaptar solo esa copia: el flujo de video usa los modelos de la plantilla oficial de Comfy-Org en lugar de GGUF.
- Usarlo desde el iPhone con el comando `/video-nube`. No hay arranque automático: así las demás sesiones no descargan ni encienden nada.

## Alternativas descartadas

- Modificar el paquete: el cliente está copiado en 28 carpetas y se perdería al actualizar.
- RunPod: compatible sin puente, pero exige administrar el servidor y su apagado.

## Consecuencias

- No se ha contratado nada. Comfy Cloud requiere aprobación explícita del propietario.
- Es una herramienta independiente: no forma parte de la app ni de su CI.
- Las licencias de los modelos deben revisarse antes de entregar videos a clientes.
