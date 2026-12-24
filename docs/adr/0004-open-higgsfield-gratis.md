# ADR 0004 — Open Higgsfield Skills con recursos gratuitos

Fecha: 2026-12-24 · Estado: aceptada (pendiente de validar con una GPU real)

## Contexto

El propietario quiere usar el proyecto original solo desde el iPhone, sin suscripciones ni créditos. La vía de Comfy Cloud (ADR 0003) exige pagar.

## Decisión

- Instalar los 37 skills originales en una versión fija, con correcciones mínimas en la copia local. No se copian al repositorio.
- Usar ComfyUI en CPU, dentro del contenedor, para las funciones ligeras.
- Para lo que necesita GPU, convertir el cuaderno autónomo del propio paquete a Kaggle, que ofrece GPU semanal gratuita y API oficial.
- Envío bloqueado sin autorización expresa, privado, de 5 h como máximo, y rechazado si la cuenta tiene activado el pago.
- `/video-nube` usa esta vía por defecto. El puente de Comfy Cloud queda como opción de pago, bloqueada.

## Alternativas descartadas

- Colab gratuito: sin API, corta sesiones, y sus condiciones restringen el control remoto y las interfaces web.
- ZeroGPU: pocos minutos al día y solo aplicaciones Gradio.
- Setup script del entorno: no hace falta; la instalación tarda segundos y se hace bajo demanda.

## Consecuencias

- La calidad es menor que con LTX-2.5, que no cabe en 16 GB.
- Kaggle puede cambiar su cuota o condiciones; el uso comercial debe revisarse antes de entregar a clientes.
