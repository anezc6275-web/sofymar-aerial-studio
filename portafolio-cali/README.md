# Portafolio web — Cali Añez · Editor Audiovisual

Sitio estático (HTML, CSS y JavaScript sin dependencias). No necesita compilación: la carpeta `public/` es el sitio completo.

```text
portafolio-cali/
  originales/            ← aquí van los 5 videos originales (no se publican ni se suben a git)
  public/                ← el sitio que se publica
    index.html           ← textos de portada, especialidades, sobre mí, servicios y contacto
    proyectos.js         ← títulos, categorías y descripciones de los videos
    estilos.css          ← diseño (colores, tipografía, efecto cristal)
    app.js               ← galería, reproductor y animaciones
    videos/              ← versiones web optimizadas (las genera el script)
    images/              ← miniaturas (las genera el script) y og.jpg para compartir
  scripts/
    preparar-videos.mjs  ← optimiza videos y extrae miniaturas con FFmpeg
    servidor.mjs         ← servidor local para previsualizar
```

## 1. Requisitos

- **Node.js 18 o superior** (ya lo tienes si usas el resto del repositorio).
- **FFmpeg**, solo para preparar los videos:
  - Windows: `winget install Gyan.FFmpeg` (cierra y vuelve a abrir la terminal después).
  - macOS: `brew install ffmpeg`.

## 2. Preparar los videos

1. Copia los cinco archivos que recibiste en `portafolio-cali/originales/` **con su nombre original** (por ejemplo `copy_29040C09-E735-4AD2-8666-AA1420CC531F.mp4`). También vale si ya los renombraste (`publicidad-eb5-inversion.mp4`, etc.).
2. Desde la carpeta `portafolio-cali/` ejecuta:

   ```bash
   npm run videos
   ```

   Para cada video crea:
   - `public/videos/<nombre>.mp4`: versión web H.264/AAC con inicio rápido. **No se recorta ni se cambia la duración**; solo se reduce la resolución si supera 1080 px de ancho.
   - `public/images/<nombre>.jpg`: un fotograma real como miniatura.

   Los originales se quedan intactos en `originales/`.

| Original recibido | Nombre en el proyecto |
|---|---|
| `copy_29040C09-…531F.mp4` | `publicidad-eb5-inversion` |
| `copy_19CA028D-…A5.mp4` | `publicidad-eb5-estatus` |
| `copy_F3E088FC-…FC.mp4` | `fitness-lethanfit` |
| `copy_58ECD8F6-…826.mp4` | `publicidad-suplemento` |
| `copy_E00224DD-…DC.mp4` | `contenido-modelos-ia-fitness` |

**¿Miniatura poco representativa?** En `scripts/preparar-videos.mjs` cambia el `segundo` de ese video y ejecuta `npm run videos:forzar`.

### Activar los videos en la web

Ahora mismo la sección **Proyectos** muestra solo las tarjetas de categoría **Suplementos**, **Publicidad para empresas** y **Fitness y contenido deportivo** (con el estado «Piezas en preparación»). La galería de videos está construida pero oculta.

Cuando un video esté listo, abre `public/proyectos.js` y cambia en su bloque `publicado: false` por `publicado: true`. Automáticamente:
- aparece la galería debajo de las categorías (tarjetas 9:16, reproductor con sonido al tocar);
- la tarjeta de su categoría pasa a indicar «1 pieza publicada», «2 piezas publicadas», etc. (según el campo `grupo`).

Si se publica un proyecto sin su video o miniatura, su tarjeta muestra un póster neutro y el reproductor indica que aún no está disponible; el sitio no se rompe.

## 3. Previsualizar

```bash
cd portafolio-cali
npm run dev
```

Abre http://localhost:4321. En Windows también puedes hacer doble clic en `iniciar-portafolio.bat`.

**En el iPhone:** con el móvil en la misma wifi, abre la dirección «En el móvil» que muestra la terminal (por ejemplo `http://192.168.1.20:4321`).

> No abras `index.html` con doble clic: algunos navegadores bloquean los videos fuera de un servidor.

## 4. Cambiar textos y videos

- **Tarjetas de categoría** (Suplementos, Publicidad para empresas, Fitness): `public/index.html`, sección «2. PROYECTOS».
- **Textos de los proyectos:** `public/proyectos.js`. Son provisionales y neutros; revísalos después de ver cada video completo. No se nombra ninguna marca como cliente: si tienes permiso para mencionarla, añádela al título o la descripción.
- **Añadir un proyecto:** copia un bloque `{ ... }` en `proyectos.js`, pon el video en `public/videos/` y la miniatura en `public/images/` (o añádelo a la lista de `preparar-videos.mjs`).
- **Quitar un proyecto:** borra su bloque en `proyectos.js`.
- **Resto de textos** (portada, especialidades, sobre mí, servicios, contacto, pie): `public/index.html`, cada sección está comentada.
- **Colores y tipografía:** variables al inicio de `public/estilos.css`.

## 5. Publicación actual

- **Sitio público:** https://cali-anez.netlify.app (Netlify, plan gratuito; sitio `cali-anez`).
- Visitor access (inicio de sesión del equipo) está **desactivado** en este sitio para que cualquiera pueda verlo.
- El plan gratuito muestra la insignia «Powered by Netlify»; solo se puede quitar con un plan de pago.
- Para actualizarlo: app.netlify.com → sitio `cali-anez` → *Deploys* → arrastra la carpeta `public/` a la zona de despliegue manual.

## 6. Publicar con dominio

El sitio es estático: sirve cualquier hosting de archivos. Se publica **solo la carpeta `public/`**.

**Opción recomendada — Netlify (plan gratuito):**
1. Entra en https://app.netlify.com/drop y arrastra la carpeta `public/`.
2. Obtienes una dirección `*.netlify.app` al instante.
3. Para tu dominio: *Domain management → Add a domain* y sigue las instrucciones de DNS que te indique tu registrador.

Alternativas equivalentes: Cloudflare Pages, Vercel o GitHub Pages (en todas, carpeta de publicación = `portafolio-cali/public`, sin comando de compilación).

**Peso de los videos:** revisa el tamaño de `public/videos/` tras ejecutar el script. Si algún archivo supera los límites de tu hosting (p. ej. 100 MB por archivo en GitHub), sube el CRF a 26 en `preparar-videos.mjs` y regenera con `npm run videos:forzar`.

**Tras tener dominio:** en `public/index.html` cambia `og:image` y `twitter:image` por la dirección completa (por ejemplo `https://tudominio.com/images/og.jpg`) y añade `<link rel="canonical" href="https://tudominio.com/">`. Así la vista previa al compartir por WhatsApp o redes funcionará en todas las plataformas.

## Finanzas privadas (no se publican)

Tu archivo de finanzas personal del estudio: ingresos y gastos en BOB y USD, cobros con pagos parciales, presupuesto mensual, costos recurrentes y reportes con CSV e impresión. **Es privado:** vive en `finanzas-privado/`, fuera de `public/`, así que nunca se sube a Netlify, y el portafolio no lo enlaza. Decisiones en [ADR 0005](../docs/adr/0005-finanzas-cali-anez.md).

- **Abrir desde el iPhone (recomendado):** página privada en tu cuenta de Claude: https://claude.ai/artifact/EJtgDj7N8jig1qxVAs9Q8r. Solo tú puedes abrirla. Los datos se guardan en tu zona privada de esa página (ni el enlace compartido los muestra). Se publica desde `finanzas-privado/claude.html` con los mismos archivos de `finanzas-privado/finanzas/`.
- **Abrir (Windows):** doble clic en `iniciar-finanzas.bat`. Se abre http://127.0.0.1:4322 en el navegador. Deja abierta la ventana negra mientras lo usas.
  Alternativa: `npm run finanzas` desde `portafolio-cali/`.
- **Solo en tu computadora:** el servidor escucha únicamente en 127.0.0.1; no es visible ni desde la wifi ni desde internet.
- **Tus datos:** `finanzas-privado/datos/finanzas.json`, con una copia automática por día en `finanzas-privado/datos/copias/` (se guardan 60 días). Esa carpeta está en `.gitignore`: tus cifras nunca se suben a GitHub. Haz copia de esa carpeta si cambias de computadora.
- **Monedas:** no hay conversión automática. Para ver todo en una sola moneda, define tu tipo de cambio en «Categorías y ajustes».
- **Cobros:** lo contratado no cuenta como ingreso. Cada pago se registra una sola vez como ingreso vinculado al cobro.
- **Costos recurrentes:** solo son previsiones hasta que pulsas «Registrar pago».
- **Código:** `finanzas-privado/finanzas/` y `scripts/finanzas.mjs`. **Pruebas:** `npm test`.

## Animaciones

Todas están en `public/app.js` y `public/estilos.css` y se desactivan si el dispositivo pide movimiento reducido.

| Efecto | Cómo se controla |
|---|---|
| Entradas al hacer scroll | Atributo `data-revelar="izq"`, `"der"`, `"arriba"` o `"linea"` en cualquier elemento del HTML. Los hermanos se escalonan solos. |
| Elementos internos escalonados | Clase `escalon` dentro de un elemento con `data-revelar` (número, título, descripción…). |
| Títulos escritos letra a letra | Clase `titulo-animado` en el título. Las letras negras entran una a una; las palabras de cristal se descubren con una máscara letra a letra. |
| Reflejos del cristal | Cada 2,6–5 s un reflejo recorre una palabra de cristal visible (como mucho una vez cada 6,5 s). Ajustable en la sección «Reflejos de cristal continuos» de `app.js`. |
| Paralaje y flotación del nombre | Sección «Paralaje suave» de `app.js` y `@keyframes flotar-letra` en el CSS. |

**Rendimiento en iPhone/Safari:** los movimientos usan solo `transform` y `opacity` (acelerados por GPU). El reflejo, que sí repinta, se aplica a una sola palabra a la vez y solo si está en pantalla. Las palabras de cristal no se parten en letras porque Safari podría perder el relleno de cristal.

## Comprobaciones realizadas

- Anchos de 428/430 px (iPhone 13 Pro Max), 820 px (tablet) y 1440 px (escritorio): sin desplazamiento horizontal.
- Reproductor: abre, reproduce, navega con anterior/siguiente o flechas, se cierra con Esc y devuelve el foco.
- Sin videos publicados: solo tarjetas de categoría, galería oculta; con proyectos publicados: galería y contadores por categoría.
- Proyecto publicado sin archivo de video: póster de respaldo y aviso en el reproductor.
- `prefers-reduced-motion`: todo visible desde el inicio; se desactivan entradas, escritura, reflejos, paralaje y vista previa.
- Entradas laterales: sin desplazamiento horizontal durante el scroll completo, en móvil y escritorio.
