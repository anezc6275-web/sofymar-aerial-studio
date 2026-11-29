// Finanzas privadas de Cali Añez: servidor local SOLO para esta computadora.
// - Escucha únicamente en 127.0.0.1 (no es visible ni en la wifi ni en internet).
// - Guarda los datos en un archivo: finanzas-privado/datos/finanzas.json (fuera de git).
// - Antes de sobrescribirlo guarda una copia diaria en datos/copias/ (conserva 60 días).
import { createServer } from "node:http";
import { createReadStream, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, statSync, unlinkSync, copyFileSync, writeFileSync } from "node:fs";
import { extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const BASE = resolve(fileURLToPath(new URL("..", import.meta.url)));
const RAIZ = join(BASE, "finanzas-privado");
const PUBLICO = join(BASE, "public"); // estilos y favicon compartidos con el portafolio
const DATOS = resolve(process.env.FINANZAS_DATOS || join(RAIZ, "datos"));
const ARCHIVO = join(DATOS, "finanzas.json");
const COPIAS = join(DATOS, "copias");
const PUERTO = Number(process.env.PORT) || 4322;
const HOST = "127.0.0.1";
const MAX_BYTES = 20 * 1024 * 1024;
const TIPOS = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml", ".json": "application/json; charset=utf-8", ".png": "image/png",
};

mkdirSync(COPIAS, { recursive: true });

function copiaDiaria() {
  if (!existsSync(ARCHIVO)) return;
  const destino = join(COPIAS, "finanzas-" + new Date().toISOString().slice(0, 10) + ".json");
  if (!existsSync(destino)) copyFileSync(ARCHIVO, destino);
  const lista = readdirSync(COPIAS).filter((f) => /^finanzas-\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();
  for (const viejo of lista.slice(0, Math.max(0, lista.length - 60))) unlinkSync(join(COPIAS, viejo));
}

function guardar(texto) {
  const datos = JSON.parse(texto);
  if (!datos || typeof datos !== "object" || !Array.isArray(datos.movimientos) || !Array.isArray(datos.categorias)) {
    throw new Error("Formato de datos no válido");
  }
  copiaDiaria();
  const temporal = ARCHIVO + ".tmp";
  writeFileSync(temporal, JSON.stringify(datos, null, 2));
  renameSync(temporal, ARCHIVO); // escritura atómica: nunca queda un archivo a medias
}

function servirArchivo(res, archivo) {
  let info;
  try { info = statSync(archivo); if (!info.isFile()) throw 0; }
  catch { res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }).end("No encontrado"); return; }
  res.writeHead(200, { "Content-Type": TIPOS[extname(archivo).toLowerCase()] || "application/octet-stream", "Cache-Control": "no-cache" });
  createReadStream(archivo).pipe(res);
}

createServer((req, res) => {
  // Solo se aceptan peticiones dirigidas a esta computadora (protege contra páginas externas)
  const host = String(req.headers.host || "");
  if (host !== `${HOST}:${PUERTO}` && host !== `localhost:${PUERTO}`) { res.writeHead(403).end(); return; }
  const ruta = decodeURIComponent(new URL(req.url, "http://x").pathname);

  if (ruta === "/api/datos") {
    res.setHeader("Cache-Control", "no-store");
    if (req.method === "GET") {
      if (!existsSync(ARCHIVO)) { res.writeHead(204).end(); return; }
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" }).end(readFileSync(ARCHIVO));
      return;
    }
    if (req.method === "PUT") {
      // Cabecera propia obligatoria: otra web no puede enviarla sin permiso (no se responde a CORS)
      if (req.headers["x-finanzas"] !== "1") { res.writeHead(403).end(); return; }
      const partes = [];
      let total = 0;
      req.on("data", (c) => { total += c.length; if (total > MAX_BYTES) req.destroy(); else partes.push(c); });
      req.on("end", () => {
        try { guardar(Buffer.concat(partes).toString("utf8")); res.writeHead(204).end(); }
        catch (e) { res.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" }).end(e.message); }
      });
      return;
    }
    res.writeHead(405).end();
    return;
  }

  if (ruta === "/estilos.css" || ruta === "/favicon.svg") { servirArchivo(res, join(PUBLICO, ruta)); return; }
  const archivo = normalize(join(RAIZ, ruta.endsWith("/") ? ruta + "index.html" : ruta));
  if (!archivo.startsWith(RAIZ) || archivo.startsWith(DATOS)) { res.writeHead(403).end(); return; }
  servirArchivo(res, archivo);
}).listen(PUERTO, HOST, () => {
  console.log(`\n  Finanzas privadas en marcha (solo en esta computadora):`);
  console.log(`  → http://${HOST}:${PUERTO}`);
  console.log(`  Datos: ${ARCHIVO}`);
  console.log(`  Copias diarias: ${COPIAS}`);
  console.log("\n  Deja esta ventana abierta mientras usas Finanzas. Ctrl + C para cerrar.\n");
});
