// Servidor local mínimo para previsualizar el portafolio (sin dependencias).
// Soporta peticiones por rangos, necesarias para reproducir video en Safari / iPhone.
import { createServer } from "node:http";
import { createReadStream, statSync } from "node:fs";
import { extname, join, normalize, resolve } from "node:path";
import { networkInterfaces } from "node:os";
import { fileURLToPath } from "node:url";

const RAIZ = resolve(fileURLToPath(new URL("../public", import.meta.url)));
const PUERTO = Number(process.env.PORT) || 4321;
const TIPOS = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8", ".svg": "image/svg+xml",
  ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp",
  ".mp4": "video/mp4", ".webm": "video/webm", ".json": "application/json",
};

createServer((req, res) => {
  let ruta = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (ruta.endsWith("/")) ruta += "index.html";
  const archivo = normalize(join(RAIZ, ruta));
  if (!archivo.startsWith(RAIZ)) { res.writeHead(403).end(); return; }

  let info;
  try { info = statSync(archivo); if (!info.isFile()) throw 0; }
  catch { res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }).end("No encontrado"); return; }

  const tipo = TIPOS[extname(archivo).toLowerCase()] || "application/octet-stream";
  const rango = req.headers.range && /bytes=(\d*)-(\d*)/.exec(req.headers.range);
  if (rango) {
    const inicio = rango[1] ? Number(rango[1]) : info.size - Number(rango[2]);
    const fin = rango[1] && rango[2] ? Math.min(Number(rango[2]), info.size - 1) : info.size - 1;
    if (inicio >= info.size || inicio > fin) {
      res.writeHead(416, { "Content-Range": `bytes */${info.size}` }).end(); return;
    }
    res.writeHead(206, {
      "Content-Type": tipo, "Accept-Ranges": "bytes",
      "Content-Range": `bytes ${inicio}-${fin}/${info.size}`, "Content-Length": fin - inicio + 1,
    });
    createReadStream(archivo, { start: inicio, end: fin }).pipe(res);
    return;
  }
  res.writeHead(200, { "Content-Type": tipo, "Content-Length": info.size, "Accept-Ranges": "bytes", "Cache-Control": "no-cache" });
  if (req.method === "HEAD") { res.end(); return; }
  createReadStream(archivo).pipe(res);
}).listen(PUERTO, "0.0.0.0", () => {
  console.log(`\n  Portafolio en marcha:\n  → En este equipo:  http://localhost:${PUERTO}`);
  for (const lista of Object.values(networkInterfaces()))
    for (const r of lista || [])
      if (r.family === "IPv4" && !r.internal) console.log(`  → En el móvil (misma wifi): http://${r.address}:${PUERTO}`);
  console.log("\n  Ctrl + C para detener.\n");
});
