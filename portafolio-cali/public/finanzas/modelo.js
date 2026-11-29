/*
 * FINANZAS · Modelo de datos y validación
 * ------------------------------------------------------------
 * Cada colección equivale a una futura tabla (ver docs/adr/0005).
 * Los montos se guardan en CENTAVOS enteros (montoCent) para evitar
 * errores de redondeo. Las fechas son texto ISO «AAAA-MM-DD».
 * Sin dependencias: se usa en el navegador y en las pruebas de Node.
 */

export const TENANT_ID = "cali-anez";
export const VERSION_ESQUEMA = 1;

export const MONEDAS = { BOB: "Bolivianos (Bs)", USD: "Dólares (US$)" };
export const TIPOS = { ingreso: "Ingreso", gasto: "Gasto" };
export const ESTADOS_MOV = { pagado: "Pagado", pendiente: "Pendiente", cancelado: "Cancelado" };
export const ESTADOS_COBRO = { pendiente: "Pendiente", parcial: "Pago parcial", pagado: "Pagado", vencido: "Vencido" };
export const ESTADOS_REC = { activo: "Activo", pausado: "Pausado", cancelado: "Cancelado" };
export const FRECUENCIAS = { semanal: "Semanal", mensual: "Mensual", trimestral: "Trimestral", anual: "Anual" };
export const METODOS = ["Transferencia bancaria", "QR", "Efectivo", "Tarjeta", "PayPal", "Otro"];

const CATEGORIAS_INICIALES = {
  ingreso: [
    "Producción audiovisual", "Edición de video", "Grabación", "Fotografía",
    "Publicidad", "Gestión de contenido", "Otros servicios",
  ],
  gasto: [
    "Software y suscripciones", "Equipos audiovisuales", "Transporte", "Alimentación de producción",
    "Alquiler", "Personal y colaboradores", "Marketing y publicidad", "Servicios", "Mantenimiento", "Otros",
  ],
};

export function nuevoId(prefijo) {
  const azar = globalThis.crypto && crypto.randomUUID
    ? crypto.randomUUID().slice(0, 13).replace("-", "")
    : Math.random().toString(36).slice(2, 14);
  return prefijo + "_" + Date.now().toString(36) + azar;
}

function slug(texto) {
  return texto.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

export function documentoInicial() {
  const categorias = [];
  for (const tipo of ["ingreso", "gasto"]) {
    CATEGORIAS_INICIALES[tipo].forEach((nombre, orden) => {
      categorias.push({ id: "cat-" + tipo + "-" + slug(nombre), tipo, nombre, orden });
    });
  }
  return {
    version: VERSION_ESQUEMA,
    tenant_id: TENANT_ID,
    categorias,
    clientes: [],
    movimientos: [],
    cobros: [],
    presupuestos: [],
    recurrentes: [],
    // tipoCambio: { bobPorUsd, fecha } — solo lo define el usuario; nunca se inventa.
    ajustes: { tipoCambio: null, vista: "BOB" },
  };
}

/** Completa o actualiza documentos guardados con versiones anteriores del esquema. */
export function migrar(doc) {
  if (!doc || typeof doc !== "object") return documentoInicial();
  const base = documentoInicial();
  const salida = { ...base, ...doc };
  for (const col of ["categorias", "clientes", "movimientos", "cobros", "presupuestos", "recurrentes"]) {
    if (!Array.isArray(salida[col])) salida[col] = col === "categorias" ? base.categorias : [];
  }
  salida.ajustes = { ...base.ajustes, ...(doc.ajustes || {}) };
  salida.version = VERSION_ESQUEMA;
  salida.tenant_id = salida.tenant_id || TENANT_ID;
  return salida;
}

/* ---------------- Utilidades de valores ---------------- */

/** Convierte texto como «1.234,56», «1234.56» o «1500» en centavos. Devuelve NaN si no es válido. */
export function parsearMonto(texto) {
  if (typeof texto === "number") return Number.isFinite(texto) ? Math.round(texto * 100) : NaN;
  let s = String(texto ?? "").trim().replace(/\s|Bs|US\$|\$/gi, "");
  if (!s) return NaN;
  const coma = s.lastIndexOf(","), punto = s.lastIndexOf(".");
  if (coma >= 0 && punto >= 0) {
    const decimal = coma > punto ? "," : ".";
    const miles = decimal === "," ? "." : ",";
    s = s.split(miles).join("").replace(decimal, ".");
  } else if (coma >= 0) {
    s = /^\d{1,3}(,\d{3})+$/.test(s) && !/,\d{1,2}$/.test(s) ? s.replace(/,/g, "") : s.replace(",", ".");
  } else if (punto >= 0 && /^\d{1,3}(\.\d{3})+$/.test(s)) {
    s = s.replace(/\./g, "");
  }
  if (!/^-?\d+(\.\d{1,2})?$/.test(s)) return NaN;
  return Math.round(Number(s) * 100);
}

export function esFechaValida(fecha) {
  if (typeof fecha !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return false;
  const [a, m, d] = fecha.split("-").map(Number);
  const f = new Date(Date.UTC(a, m - 1, d));
  return f.getUTCFullYear() === a && f.getUTCMonth() === m - 1 && f.getUTCDate() === d;
}

export function esMesValido(mes) {
  return typeof mes === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(mes);
}

const normal = (s) => String(s || "").trim().toLocaleLowerCase("es");

/* ---------------- Validaciones (devuelven { campo: mensaje }) ---------------- */

export function validarMovimiento(m, doc) {
  const e = {};
  if (!TIPOS[m.tipo]) e.tipo = "Elige ingreso o gasto.";
  if (!String(m.descripcion || "").trim()) e.descripcion = "Escribe una descripción.";
  else if (m.descripcion.length > 140) e.descripcion = "Máximo 140 caracteres.";
  if (!Number.isInteger(m.montoCent) || m.montoCent <= 0) e.monto = "Indica un monto mayor que 0 (máximo 2 decimales).";
  if (!MONEDAS[m.moneda]) e.moneda = "Elige BOB o USD.";
  const cat = doc.categorias.find((c) => c.id === m.categoriaId);
  if (!cat) e.categoriaId = "Elige una categoría.";
  else if (cat.tipo !== m.tipo) e.categoriaId = "La categoría no corresponde al tipo de movimiento.";
  if (!esFechaValida(m.fecha)) e.fecha = "Indica una fecha válida.";
  if (!ESTADOS_MOV[m.estado]) e.estado = "Elige un estado.";
  if (m.cobroId) {
    const cobro = doc.cobros.find((c) => c.id === m.cobroId);
    if (m.tipo !== "ingreso") e.cobroId = "Solo un ingreso puede vincularse a un cobro.";
    else if (!cobro) e.cobroId = "El cobro vinculado ya no existe.";
    else if (cobro.moneda !== m.moneda) e.moneda = "Debe estar en la misma moneda que el cobro (" + cobro.moneda + ").";
  }
  return e;
}

export function validarCobro(c, doc, pagadoCent = 0) {
  const e = {};
  if (!String(c.clienteNombre || "").trim()) e.cliente = "Indica el cliente.";
  if (!String(c.proyecto || "").trim()) e.proyecto = "Indica el proyecto o paquete.";
  if (!Number.isInteger(c.totalCent) || c.totalCent <= 0) e.total = "Indica el monto contratado (mayor que 0).";
  else if (c.totalCent < pagadoCent) e.total = "No puede ser menor que lo ya pagado.";
  if (!MONEDAS[c.moneda]) e.moneda = "Elige BOB o USD.";
  const cat = doc.categorias.find((x) => x.id === c.categoriaId);
  if (!cat || cat.tipo !== "ingreso") e.categoriaId = "Elige una categoría de ingreso.";
  if (!esFechaValida(c.fechaContrato)) e.fechaContrato = "Indica la fecha de contratación.";
  if (!esFechaValida(c.fechaLimite)) e.fechaLimite = "Indica la fecha límite de pago.";
  else if (esFechaValida(c.fechaContrato) && c.fechaLimite < c.fechaContrato) e.fechaLimite = "No puede ser anterior a la contratación.";
  return e;
}

export function validarRecurrente(r, doc) {
  const e = {};
  if (!String(r.nombre || "").trim()) e.nombre = "Indica el nombre del servicio.";
  const cat = doc.categorias.find((x) => x.id === r.categoriaId);
  if (!cat || cat.tipo !== "gasto") e.categoriaId = "Elige una categoría de gasto.";
  if (!Number.isInteger(r.montoCent) || r.montoCent <= 0) e.monto = "Indica un monto mayor que 0.";
  if (!MONEDAS[r.moneda]) e.moneda = "Elige BOB o USD.";
  if (!FRECUENCIAS[r.frecuencia]) e.frecuencia = "Elige la frecuencia.";
  if (!esFechaValida(r.proximoCobro)) e.proximoCobro = "Indica la fecha del próximo cobro.";
  if (!ESTADOS_REC[r.estado]) e.estado = "Elige un estado.";
  return e;
}

export function validarPresupuesto(p, doc) {
  const e = {};
  if (!esMesValido(p.mes)) e.mes = "Elige el mes.";
  if (!MONEDAS[p.moneda]) e.moneda = "Elige BOB o USD.";
  if (!Number.isInteger(p.limiteCent) || p.limiteCent <= 0) e.limite = "Indica el límite total de gastos.";
  for (const [catId, cent] of Object.entries(p.limitesCategoria || {})) {
    if (!Number.isInteger(cent) || cent <= 0) e["cat_" + catId] = "Monto no válido.";
  }
  if (doc.presupuestos.some((x) => x.id !== p.id && x.mes === p.mes && x.moneda === p.moneda)) {
    e.mes = "Ya existe un presupuesto en " + p.moneda + " para ese mes.";
  }
  return e;
}

export function validarCategoria(c, doc) {
  const e = {};
  const nombre = String(c.nombre || "").trim();
  if (!TIPOS[c.tipo]) e.tipo = "Elige el tipo.";
  if (!nombre) e.nombre = "Escribe un nombre.";
  else if (nombre.length > 60) e.nombre = "Máximo 60 caracteres.";
  else if (doc.categorias.some((x) => x.id !== c.id && x.tipo === c.tipo && normal(x.nombre) === normal(nombre))) {
    e.nombre = "Ya existe una categoría con ese nombre.";
  }
  return e;
}

export function validarTipoCambio(valor) {
  return Number.isFinite(valor) && valor > 0 && valor < 100000 ? {} : { tipoCambio: "Indica cuántos Bs equivalen a 1 US$ (mayor que 0)." };
}

/** Busca un cliente por nombre (sin distinguir mayúsculas). */
export function buscarCliente(doc, nombre) {
  const n = normal(nombre);
  return n ? doc.clientes.find((c) => normal(c.nombre) === n) || null : null;
}
