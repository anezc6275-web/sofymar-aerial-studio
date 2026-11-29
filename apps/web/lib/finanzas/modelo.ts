import { z } from "zod";
import { esFechaValida } from "./fechas";

/**
 * MI FINANZAS — modelo de datos personal.
 *
 * Totalmente separado de la agencia, clientes y producciones.
 * Los montos se guardan en centavos de boliviano (enteros).
 *
 * Tipos de movimiento:
 * - ingreso: dinero que recibo.
 * - gasto: dinero que sale (pagado o pendiente).
 * - ahorro: reasignación de MI dinero hacia un objetivo (aporte) o de vuelta (retiro).
 *   No es un gasto: no suma a "gastos" ni reduce el "balance";
 *   sí reduce el "dinero disponible" del mes. Así no se duplica nada.
 */

const fecha = z.string().refine(esFechaValida, "Fecha no válida");
const mes = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Mes no válido");
const centavos = z.number().int().nonnegative();
const id = z.string().min(1);

export const TipoCategoria = z.enum(["ingreso", "gasto"]);
export type TipoCategoria = z.infer<typeof TipoCategoria>;

export const Categoria = z.object({
  id,
  nombre: z.string().trim().min(1, "Escribe un nombre").max(60),
  tipo: TipoCategoria,
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
});
export type Categoria = z.infer<typeof Categoria>;

export const TipoMovimiento = z.enum(["ingreso", "gasto", "ahorro"]);
export type TipoMovimiento = z.infer<typeof TipoMovimiento>;

export const Movimiento = z.object({
  id,
  tipo: TipoMovimiento,
  nombre: z.string().trim().min(1, "Escribe un nombre").max(120),
  montoCent: centavos.refine((v) => v > 0, "El monto debe ser mayor que 0"),
  fecha,
  /** Solo ingreso/gasto. null = sin categoría. */
  categoriaId: z.string().nullable(),
  /** Método de recepción (ingreso) o de pago (gasto). Texto libre. */
  metodo: z.string().max(60),
  /** Solo gastos. Ingresos y ahorros siempre cuentan como realizados. */
  estado: z.enum(["pagado", "pendiente"]),
  /** Solo ahorro. null = ahorro general sin objetivo. */
  objetivoId: z.string().nullable(),
  /** Solo ahorro. */
  sentido: z.enum(["aporte", "retiro"]),
  notas: z.string().max(1000),
  creado: z.number(),
  actualizado: z.number(),
});
export type Movimiento = z.infer<typeof Movimiento>;

export const Objetivo = z.object({
  id,
  nombre: z.string().trim().min(1, "Escribe un nombre").max(80),
  metaCent: centavos,
  /** Lo que ya tenía ahorrado antes de registrar aportes aquí. No cuenta como ahorro de ningún mes. */
  saldoInicialCent: centavos,
  fechaObjetivo: fecha.nullable(),
  descripcion: z.string().max(500),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  creado: z.number(),
});
export type Objetivo = z.infer<typeof Objetivo>;

/** Clave especial de línea de presupuesto que se compara con los aportes a ahorro. */
export const LINEA_AHORRO = "__ahorro";

export const LineaPresupuesto = z.object({
  id,
  categoriaId: z.string().min(1),
  limiteCent: centavos,
});
export type LineaPresupuesto = z.infer<typeof LineaPresupuesto>;

export const Presupuesto = z.object({
  mes,
  lineas: z.array(LineaPresupuesto),
});
export type Presupuesto = z.infer<typeof Presupuesto>;

export const DatosFinanzas = z.object({
  version: z.literal(1),
  categorias: z.array(Categoria),
  movimientos: z.array(Movimiento),
  objetivos: z.array(Objetivo),
  presupuestos: z.array(Presupuesto),
  metodos: z.array(z.string().trim().min(1).max(60)),
});
export type DatosFinanzas = z.infer<typeof DatosFinanzas>;

export const COLORES = [
  "#A3B18A",
  "#344437",
  "#7F8F6A",
  "#C9A66B",
  "#B5654A",
  "#6F8A91",
  "#8C7A9B",
  "#D8B46A",
  "#5E7D63",
  "#A8846A",
  "#4F6A5C",
  "#C98B7A",
  "#9AA67E",
];

export function nuevoId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Estado inicial: solo categorías y métodos sugeridos (todos editables y eliminables).
 * Sin movimientos, sin presupuestos, sin objetivos y sin montos de ejemplo.
 */
export function datosIniciales(): DatosFinanzas {
  const cat = (nombre: string, tipo: TipoCategoria, i: number): Categoria => ({
    id: nuevoId(),
    nombre,
    tipo,
    color: COLORES[i % COLORES.length],
  });
  const ingresos = ["Sueldo", "Trabajo independiente", "Negocios", "Ventas", "Otros ingresos"];
  // "Ahorros" no se crea como categoría de gasto: el ahorro es un tipo de movimiento propio
  // (reasignación), para no contarlo dos veces. Ver docs/adr/0003-mi-finanzas.md.
  const gastos = [
    "Alquiler",
    "Alimentación",
    "Transporte",
    "Servicios básicos",
    "Internet",
    "Salud",
    "Compras personales",
    "Entretenimiento",
    "Educación",
    "Suscripciones",
    "Deudas",
    "Otros",
  ];
  return {
    version: 1,
    categorias: [
      ...ingresos.map((n, i) => cat(n, "ingreso", i)),
      ...gastos.map((n, i) => cat(n, "gasto", i + 2)),
    ],
    movimientos: [],
    objetivos: [],
    presupuestos: [],
    metodos: ["Efectivo", "Transferencia", "QR", "Tarjeta de débito", "Tarjeta de crédito"],
  };
}
