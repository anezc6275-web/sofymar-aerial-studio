/* FINANZAS · Utilidades compartidas de interfaz */

/** Escapa texto para insertarlo en HTML. Todo dato del usuario pasa por aquí. */
export function esc(v) {
  return String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

/**
 * Descarga un texto como archivo. Devuelve true si se guardó.
 * En claude.ai usa la capacidad «downloads» (el visor bloquea los enlaces de descarga).
 */
export async function descargar(nombre, contenido, tipo) {
  if (window.FINANZAS_ALMACEN === "claude") {
    const dl = window.claude?.use ? await window.claude.use("downloads") : null;
    if (!dl) throw new Error("las descargas no están disponibles aquí");
    try { await dl.save({ filename: nombre, data: new Blob([contenido], { type: tipo }) }); return true; }
    catch (e) { if (e?.code === "declined" || e?.code === "cancelled") return false; throw new Error(e?.message || "no se pudo descargar"); }
  }
  const url = URL.createObjectURL(new Blob([contenido], { type: tipo }));
  const a = document.createElement("a");
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}
