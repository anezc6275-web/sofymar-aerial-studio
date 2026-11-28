# ADR 0003 — Portafolio web de Cali Añez como sitio estático independiente

Fecha: 2026-11-28 · Estado: aceptada

## Contexto

Se necesita un portafolio web para Cali Añez (Editor Audiovisual) con cinco videos verticales. No forma parte del producto Sofymar ni usa Claude, base de datos ni datos de clientes.

## Decisión

- Ubicarlo en `portafolio-cali/`, **fuera del workspace pnpm** (no afecta a `pnpm install`, `typecheck` ni `build`).
- Sitio estático sin dependencias ni compilación: HTML, CSS y JS. Publicable en cualquier hosting gratuito de archivos.
- Videos: los originales se guardan en `portafolio-cali/originales/` (ignorados por git). Un script con FFmpeg genera versiones web H.264 con `faststart` y miniaturas reales, sin recortar ni cambiar la duración.
- Reproducción solo al tocar (con sonido); vista previa silenciosa al pasar el ratón únicamente en escritorio y sin `prefers-reduced-motion`.
- Animaciones (entradas al hacer scroll, títulos escritos letra a letra, reflejos ocasionales del cristal) basadas solo en `transform`/`opacity` y en un único repintado acotado por vez, para mantener la fluidez en Safari de iPhone. Sin librerías de animación.
- Única dependencia externa: Google Fonts (Archivo e Inter), gratuita.

## Consecuencias

- No se aplican las reglas de `tenant_id`/RLS ni `ai_interactions`: el sitio no tiene datos de negocio ni llamadas a IA.
- Los textos de proyectos son provisionales y no atribuyen clientes, marcas, resultados ni beneficios de salud hasta que el propietario los confirme.
