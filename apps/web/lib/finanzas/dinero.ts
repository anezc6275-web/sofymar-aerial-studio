/**
 * Montos en centavos enteros para evitar errores de coma flotante.
 * Formato boliviano: "Bs 1.500,00" (punto para miles, coma para decimales).
 */

export function formatearBs(centavos: number, opciones: { signo?: boolean } = {}): string {
  const negativo = centavos < 0;
  const abs = Math.abs(Math.round(centavos));
  const enteros = Math.floor(abs / 100)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const dec = (abs % 100).toString().padStart(2, "0");
  const signo = negativo ? "−" : opciones.signo && abs > 0 ? "+" : "";
  return `${signo}Bs ${enteros},${dec}`;
}

/** Versión compacta para ejes de gráficos: "Bs 1,5 mil". */
export function formatearBsCorto(centavos: number): string {
  const bs = centavos / 100;
  const abs = Math.abs(bs);
  const signo = bs < 0 ? "−" : "";
  if (abs >= 1_000_000) return `${signo}${(abs / 1_000_000).toFixed(1).replace(".", ",")} M`;
  if (abs >= 1_000) return `${signo}${(abs / 1_000).toFixed(abs >= 10_000 ? 0 : 1).replace(".", ",")} mil`;
  return `${signo}${Math.round(abs)}`;
}

/**
 * Convierte lo que escribe la persona a centavos.
 * Acepta "1000", "1.000", "1.500,50", "1500,5", "1500.50", "Bs 1.000".
 * Devuelve null si no es un número válido.
 */
export function parsearMonto(texto: string): number | null {
  let t = texto.replace(/bs\.?/i, "").replace(/\s/g, "").trim();
  if (!t) return null;
  if (t.includes(",")) {
    // Coma decimal: los puntos son separadores de miles.
    t = t.replace(/\./g, "").replace(",", ".");
  } else if (/^\d{1,3}(\.\d{3})+$/.test(t)) {
    // "1.000" o "12.500.000": puntos de miles.
    t = t.replace(/\./g, "");
  }
  if (!/^\d+(\.\d+)?$/.test(t)) return null;
  const valor = Number(t);
  if (!Number.isFinite(valor)) return null;
  return Math.round(valor * 100);
}

/** Texto editable a partir de centavos: 150050 → "1500,50". */
export function centavosATexto(centavos: number): string {
  const abs = Math.abs(centavos);
  const dec = abs % 100;
  const ent = Math.floor(abs / 100);
  return dec === 0 ? `${ent}` : `${ent},${dec.toString().padStart(2, "0")}`;
}

export function porcentaje(valor: number | null, decimales = 0): string {
  if (valor === null || !Number.isFinite(valor)) return "—";
  return `${(valor * 100).toFixed(decimales).replace(".", ",")} %`;
}
