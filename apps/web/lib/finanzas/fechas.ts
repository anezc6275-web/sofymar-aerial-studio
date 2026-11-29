/**
 * Fechas como texto "AAAA-MM-DD" y meses como "AAAA-MM".
 * Se evita `new Date("AAAA-MM-DD")` (UTC) para no desplazar días por zona horaria.
 */

export const MESES = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];
export const DIAS_CORTOS = ["lun", "mar", "mié", "jue", "vie", "sáb", "dom"];

const dos = (n: number) => n.toString().padStart(2, "0");

export function hoyISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
}

export function mesActual(): string {
  return hoyISO().slice(0, 7);
}

export function mesDe(fecha: string): string {
  return fecha.slice(0, 7);
}

export function crearMes(anio: number, mes1a12: number): string {
  return `${anio}-${dos(mes1a12)}`;
}

export function partesMes(mes: string): { anio: number; mes: number } {
  const [a, m] = mes.split("-").map(Number);
  return { anio: a, mes: m };
}

export function sumarMeses(mes: string, delta: number): string {
  const { anio, mes: m } = partesMes(mes);
  const total = anio * 12 + (m - 1) + delta;
  return crearMes(Math.floor(total / 12), (total % 12) + 1);
}

export function diasDelMes(mes: string): number {
  const { anio, mes: m } = partesMes(mes);
  return new Date(anio, m, 0).getDate();
}

/** 0 = lunes … 6 = domingo. */
export function diaSemana(fecha: string): number {
  const [a, m, d] = fecha.split("-").map(Number);
  return (new Date(a, m - 1, d).getDay() + 6) % 7;
}

export function nombreMes(mes: string, conAnio = true): string {
  const { anio, mes: m } = partesMes(mes);
  const n = MESES[m - 1] ?? "";
  const cap = n.charAt(0).toUpperCase() + n.slice(1);
  return conAnio ? `${cap} ${anio}` : cap;
}

export function nombreMesCorto(mes: string): string {
  const { anio, mes: m } = partesMes(mes);
  return `${(MESES[m - 1] ?? "").slice(0, 3)} ${String(anio).slice(2)}`;
}

export function fechaLarga(fecha: string): string {
  const [a, m, d] = fecha.split("-").map(Number);
  return `${d} de ${MESES[m - 1]} de ${a}`;
}

export function fechaCorta(fecha: string): string {
  const [, m, d] = fecha.split("-").map(Number);
  return `${d} ${(MESES[m - 1] ?? "").slice(0, 3)}`;
}

/** Lista de meses desde `desde` hasta `hasta` (inclusive). */
export function rangoMeses(desde: string, hasta: string): string[] {
  const res: string[] = [];
  let m = desde <= hasta ? desde : hasta;
  const fin = desde <= hasta ? hasta : desde;
  while (m <= fin && res.length < 600) {
    res.push(m);
    m = sumarMeses(m, 1);
  }
  return res;
}

export function esFechaValida(fecha: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return false;
  const [a, m, d] = fecha.split("-").map(Number);
  const dt = new Date(a, m - 1, d);
  return dt.getFullYear() === a && dt.getMonth() === m - 1 && dt.getDate() === d;
}
