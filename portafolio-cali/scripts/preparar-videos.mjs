// Prepara los videos para la web sin recortar ni alterar su contenido:
//   1. Lee los originales de  originales/  (nunca se publican).
//   2. Crea una versión comprimida H.264/AAC con inicio rápido en  public/videos/.
//      Solo reduce la resolución si el original supera 1080 px de ancho; mantiene proporción y duración.
//   3. Extrae un fotograma real como miniatura en  public/images/.
//   4. Crea la imagen para compartir en redes (public/images/og.jpg) si no existe.
//
// Requisito: FFmpeg instalado (https://ffmpeg.org). Uso:  npm run videos
// Opciones:  --forzar  (vuelve a generar aunque ya existan)
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const BASE = resolve(fileURLToPath(new URL("..", import.meta.url)));
const ORIGINALES = join(BASE, "originales");
const VIDEOS = join(BASE, "public", "videos");
const IMAGENES = join(BASE, "public", "images");
const FORZAR = process.argv.includes("--forzar");

// nombre en el proyecto  ←  archivo original recibido  ·  segundo del fotograma para la miniatura
const VIDEOS_PROYECTO = [
  { nombre: "publicidad-eb5-inversion", original: "copy_29040C09-E735-4AD2-8666-AA1420CC531F.mp4", segundo: 1.5 },
  { nombre: "publicidad-eb5-estatus", original: "copy_19CA028D-6DD4-43C4-9ECE-BFB5E7FFA0A5.mp4", segundo: 1.5 },
  { nombre: "fitness-lethanfit", original: "copy_F3E088FC-B0C2-4FA1-9D74-DC390F365D0F.mp4", segundo: 1.5 },
  { nombre: "publicidad-suplemento", original: "copy_58ECD8F6-527A-4CDD-A751-87033E4A0826.mp4", segundo: 1.5 },
  { nombre: "contenido-modelos-ia-fitness", original: "copy_E00224DD-C5DC-4504-952B-CFE22FDEFCF1.mp4", segundo: 1.5 },
];

function ffmpeg(args) {
  const r = spawnSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...args], { stdio: "inherit" });
  if (r.error) {
    console.error("\n✗ No se encontró FFmpeg. Instálalo y vuelve a intentarlo:");
    console.error("  Windows:  winget install Gyan.FFmpeg   ·  macOS:  brew install ffmpeg\n");
    process.exit(1);
  }
  return r.status === 0;
}

function buscarOriginal(v) {
  const candidatos = [v.original, `${v.nombre}.mp4`, `${v.nombre}.mov`];
  const enCarpeta = existsSync(ORIGINALES) ? readdirSync(ORIGINALES) : [];
  for (const c of candidatos) {
    const hallado = enCarpeta.find((f) => f.toLowerCase() === c.toLowerCase());
    if (hallado) return join(ORIGINALES, hallado);
  }
  return null;
}

const mb = (f) => (statSync(f).size / 1048576).toFixed(1) + " MB";

mkdirSync(VIDEOS, { recursive: true });
mkdirSync(IMAGENES, { recursive: true });

let hechos = 0;
for (const v of VIDEOS_PROYECTO) {
  const origen = buscarOriginal(v);
  if (!origen) { console.warn(`· Falta el original de «${v.nombre}» en originales/ (se esperaba ${v.original})`); continue; }

  const salidaVideo = join(VIDEOS, `${v.nombre}.mp4`);
  const salidaImg = join(IMAGENES, `${v.nombre}.jpg`);

  if (FORZAR || !existsSync(salidaVideo)) {
    console.log(`→ Optimizando ${v.nombre}…`);
    const ok = ffmpeg([
      "-i", origen,
      "-map", "0:v:0", "-map", "0:a:0?",
      "-vf", "scale='min(1080,iw)':-2:flags=lanczos",
      "-c:v", "libx264", "-preset", "slow", "-crf", "23", "-profile:v", "high", "-pix_fmt", "yuv420p",
      "-c:a", "aac", "-b:a", "128k",
      "-movflags", "+faststart",
      salidaVideo,
    ]);
    if (!ok) { console.error(`✗ Error al optimizar ${v.nombre}`); continue; }
    console.log(`  ${mb(origen)} → ${mb(salidaVideo)}`);
  }

  if (FORZAR || !existsSync(salidaImg)) {
    ffmpeg(["-ss", String(v.segundo), "-i", origen, "-frames:v", "1", "-vf", "scale=720:-2:flags=lanczos", "-q:v", "3", salidaImg]);
    console.log(`  miniatura: images/${v.nombre}.jpg`);
  }
  hechos++;
}

// Imagen para compartir: los fotogramas disponibles sobre fondo claro (1200×630)
const og = join(IMAGENES, "og.jpg");
const miniaturas = VIDEOS_PROYECTO.map((v) => join(IMAGENES, `${v.nombre}.jpg`)).filter(existsSync);
if ((FORZAR || !existsSync(og)) && miniaturas.length) {
  const entradas = miniaturas.flatMap((m) => ["-i", m]);
  const n = miniaturas.length;
  const ancho = 200, alto = 356, sep = 24;
  const total = n * ancho + (n - 1) * sep;
  let filtro = `color=c=0xf5f5f3:s=1200x630[f];`;
  miniaturas.forEach((_, i) => { filtro += `[${i}:v]scale=${ancho}:${alto}:force_original_aspect_ratio=increase,crop=${ancho}:${alto}[m${i}];`; });
  let previo = "f";
  miniaturas.forEach((_, i) => {
    const x = Math.round((1200 - total) / 2 + i * (ancho + sep));
    const y = Math.round((630 - alto) / 2 + (i % 2 ? 24 : -24));
    const sig = i === n - 1 ? "out" : `c${i}`;
    filtro += `[${previo}][m${i}]overlay=${x}:${y}[${sig}];`;
    previo = sig;
  });
  if (ffmpeg([...entradas, "-filter_complex", filtro.replace(/;$/, ""), "-map", "[out]", "-frames:v", "1", "-q:v", "3", og]))
    console.log("→ Imagen para compartir: images/og.jpg");
}

console.log(`\n✓ ${hechos} de ${VIDEOS_PROYECTO.length} videos listos.${hechos < VIDEOS_PROYECTO.length ? " Copia los que faltan a originales/ y repite." : ""}\n`);
