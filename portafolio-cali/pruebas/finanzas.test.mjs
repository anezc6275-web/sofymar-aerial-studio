// Pruebas de cálculos del módulo Finanzas. Ejecutar: npm test (desde portafolio-cali/)
import { test } from "node:test";
import assert from "node:assert/strict";
import * as M from "../finanzas-privado/finanzas/modelo.js";
import * as C from "../finanzas-privado/finanzas/calculos.js";
import { crearAlmacenLocal, crearRepositorio, CLAVE } from "../finanzas-privado/finanzas/almacen.js";

const BOB = { moneda: "BOB", consolidar: false, tc: null };
const cat = (doc, nombre) => doc.categorias.find((c) => c.nombre === nombre).id;
function mov(doc, extra) {
  return { id: M.nuevoId("mov"), tipo: "ingreso", descripcion: "x", montoCent: 10000, moneda: "BOB",
    categoriaId: cat(doc, extra.tipo === "gasto" ? "Transporte" : "Edición de video"), fecha: "2026-11-10", estado: "pagado", ...extra };
}

test("categorías iniciales completas", () => {
  const d = M.documentoInicial();
  assert.equal(d.categorias.filter((c) => c.tipo === "ingreso").length, 7);
  assert.equal(d.categorias.filter((c) => c.tipo === "gasto").length, 10);
  assert.equal(d.movimientos.length, 0, "sin datos ficticios");
});

test("parsearMonto acepta formatos bolivianos y rechaza basura", () => {
  assert.equal(M.parsearMonto("1.234,56"), 123456);
  assert.equal(M.parsearMonto("1234.56"), 123456);
  assert.equal(M.parsearMonto("1234,5"), 123450);
  assert.equal(M.parsearMonto("1.500"), 150000);
  assert.equal(M.parsearMonto("1,234.56"), 123456);
  assert.equal(M.parsearMonto("0,1"), 10);
  assert.ok(Number.isNaN(M.parsearMonto("abc")));
  assert.ok(Number.isNaN(M.parsearMonto("1,234")) === false); // 1234 (miles)
  assert.ok(Number.isNaN(M.parsearMonto("12,345,6")));
  assert.ok(Number.isNaN(M.parsearMonto("10.123")) === false);
  assert.ok(Number.isNaN(M.parsearMonto("1.2345")));
});

test("totales del mes: cancelados no cuentan; recibido = solo pagados", () => {
  const d = M.documentoInicial();
  d.movimientos = [
    mov(d, { montoCent: 100000 }),
    mov(d, { montoCent: 50000, estado: "pendiente" }),
    mov(d, { montoCent: 999900, estado: "cancelado" }),
    mov(d, { tipo: "gasto", montoCent: 30000 }),
    mov(d, { tipo: "gasto", montoCent: 20000, estado: "pendiente" }),
    mov(d, { tipo: "gasto", montoCent: 77700, estado: "cancelado" }),
    mov(d, { montoCent: 40000, fecha: "2026-10-31" }),
    mov(d, { montoCent: 5000, moneda: "USD" }),
  ];
  const t = C.totalesPeriodo(d.movimientos, "2026-11-01", "2026-11-30", BOB);
  assert.equal(t.ingresos.total, 150000);
  assert.equal(t.ingresos.fuera, 5000, "USD no se suma sin tipo de cambio");
  assert.equal(t.recibido.total, 100000);
  assert.equal(t.gastos.total, 50000);
  assert.equal(t.balance.total, 100000);
  const tc = C.totalesPeriodo(d.movimientos, "2026-11-01", "2026-11-30", { moneda: "BOB", consolidar: true, tc: 6.96 });
  assert.equal(tc.ingresos.total, 150000 + 34800);
  assert.equal(C.porPagar(d, BOB).total, 20000);
});

test("cobros: pagos parciales, saldo, vencido y sin doble conteo", () => {
  const d = M.documentoInicial();
  const cobro = { id: "cob1", clienteId: "c1", proyecto: "Video", totalCent: 300000, moneda: "BOB", categoriaId: cat(d, "Producción audiovisual"), fechaContrato: "2026-11-01", fechaLimite: "2026-11-20" };
  d.cobros = [cobro];
  let e = C.estadoCobro(cobro, d.movimientos, "2026-11-05");
  assert.equal(e.estado, "pendiente");
  assert.equal(e.saldoCent, 300000);
  // Lo contratado NO es ingreso
  assert.equal(C.totalesPeriodo(d.movimientos, "2026-11-01", "2026-11-30", BOB).ingresos.total, 0);

  d.movimientos.push(mov(d, { cobroId: "cob1", montoCent: 100000 }));
  e = C.estadoCobro(cobro, d.movimientos, "2026-11-05");
  assert.equal(e.estado, "parcial");
  assert.equal(e.pagadoCent, 100000);
  assert.equal(e.saldoCent, 200000);
  // Un pago pendiente vinculado no reduce el saldo
  d.movimientos.push(mov(d, { cobroId: "cob1", montoCent: 50000, estado: "pendiente" }));
  assert.equal(C.estadoCobro(cobro, d.movimientos, "2026-11-05").saldoCent, 200000);
  // Por cobrar = saldo (el pendiente vinculado no se suma dos veces)
  assert.equal(C.porCobrar(d, BOB, "2026-11-05").total, 200000);
  // Ingresos del mes = pagos registrados, una sola vez
  const t = C.totalesPeriodo(d.movimientos, "2026-11-01", "2026-11-30", BOB);
  assert.equal(t.recibido.total, 100000);

  assert.equal(C.estadoCobro(cobro, d.movimientos, "2026-11-21").estado, "vencido");
  d.movimientos.push(mov(d, { cobroId: "cob1", montoCent: 200000 }));
  e = C.estadoCobro(cobro, d.movimientos, "2026-11-25");
  assert.equal(e.estado, "pagado");
  assert.equal(e.saldoCent, 0);
  assert.equal(e.pagos.length, 2);
  assert.equal(M.validarCobro({ ...cobro, clienteNombre: "A", totalCent: 100000 }, d, e.pagadoCent).total, "No puede ser menor que lo ya pagado.");
});

test("validación de movimiento vinculado a cobro exige misma moneda y tipo ingreso", () => {
  const d = M.documentoInicial();
  d.cobros = [{ id: "cob1", moneda: "USD" }];
  const e = M.validarMovimiento(mov(d, { cobroId: "cob1" }), d);
  assert.match(e.moneda, /misma moneda/);
  const e2 = M.validarMovimiento(mov(d, { tipo: "gasto", cobroId: "cob1" }), d);
  assert.ok(e2.cobroId);
  const e3 = M.validarMovimiento(mov(d, { categoriaId: cat(d, "Transporte") }), d);
  assert.ok(e3.categoriaId, "categoría de gasto en un ingreso");
  assert.deepEqual(M.validarMovimiento(mov(d, {}), d), {});
  assert.ok(M.validarMovimiento(mov(d, { montoCent: 0, descripcion: " ", fecha: "2026-02-30" }), d).fecha);
});

test("presupuesto: consumo, disponible y alertas", () => {
  const d = M.documentoInicial();
  const transporte = cat(d, "Transporte");
  const p = { mes: "2026-11", moneda: "BOB", limiteCent: 100000, limitesCategoria: { [transporte]: 40000 } };
  d.movimientos = [
    mov(d, { tipo: "gasto", montoCent: 40000 }),
    mov(d, { tipo: "gasto", montoCent: 45000, categoriaId: cat(d, "Alquiler"), estado: "pendiente" }),
    mov(d, { tipo: "gasto", montoCent: 90000, estado: "cancelado" }),
    mov(d, { tipo: "gasto", montoCent: 1000, fecha: "2026-12-01" }),
  ];
  const c = C.consumoPresupuesto(p, d.movimientos, null);
  assert.equal(c.gastado, 85000);
  assert.equal(c.disponible, 15000);
  assert.equal(Math.round(c.pct), 85);
  assert.equal(c.nivel, "cerca");
  assert.equal(c.categorias[0].nivel, "alcanzado");
  d.movimientos.push(mov(d, { tipo: "gasto", montoCent: 20000 }));
  const c2 = C.consumoPresupuesto(p, d.movimientos, null);
  assert.equal(c2.nivel, "superado");
  assert.equal(c2.disponible, -5000);
  assert.equal(C.nivelConsumo(10, 100), "ok");
});

test("recurrentes: estimaciones y fechas sin deriva", () => {
  const recs = [
    { estado: "activo", frecuencia: "mensual", montoCent: 12000, moneda: "BOB" },
    { estado: "activo", frecuencia: "anual", montoCent: 120000, moneda: "BOB" },
    { estado: "activo", frecuencia: "semanal", montoCent: 1200, moneda: "BOB" },
    { estado: "activo", frecuencia: "trimestral", montoCent: 3000, moneda: "BOB" },
    { estado: "pausado", frecuencia: "mensual", montoCent: 99900, moneda: "BOB" },
  ];
  const e = C.estimacionRecurrentes(recs, BOB);
  assert.equal(e.activos, 4);
  assert.equal(e.mensual.total, 12000 + 10000 + 5200 + 1000);
  assert.equal(e.anual.total, e.mensual.total * 12);
  assert.equal(C.avanzarFecha("2026-01-31", "mensual", 31), "2026-02-28");
  assert.equal(C.avanzarFecha("2026-02-28", "mensual", 31), "2026-03-31");
  assert.equal(C.avanzarFecha("2026-11-29", "trimestral"), "2027-02-28");
  assert.equal(C.avanzarFecha("2026-12-28", "semanal"), "2027-01-04");
  assert.equal(C.avanzarFecha("2024-02-29", "anual", 29), "2025-02-28");
  const r = { estado: "activo", frecuencia: "mensual", proximoCobro: "2026-12-05", diaAncla: 5, montoCent: 1, moneda: "BOB" };
  assert.deepEqual(C.ocurrencias(r, "2026-11-29", "2027-02-10"), ["2026-12-05", "2027-01-05", "2027-02-05"]);
  // Las previsiones no son gastos
  assert.equal(C.totalesPeriodo([], "2026-12-01", "2026-12-31", BOB).gastos.total, 0);
});

test("períodos y comparación", () => {
  assert.deepEqual(C.periodoAnterior("2026-06-01", "2026-11-30"), { desde: "2025-12-01", hasta: "2026-05-31" });
  assert.deepEqual(C.periodoAnterior("2026-11-01", "2026-11-30"), { desde: "2026-10-01", hasta: "2026-10-31" });
  assert.deepEqual(C.periodoAnterior("2026-11-10", "2026-11-19"), { desde: "2026-10-31", hasta: "2026-11-09" });
  assert.deepEqual(C.mesesEntre("2026-11-15", "2027-02-01"), ["2026-11", "2026-12", "2027-01", "2027-02"]);
  assert.equal(C.variacion(150, 100), 50);
  assert.equal(C.variacion(10, 0), null);
});

test("CSV con separador ; coma decimal, comillas y BOM", () => {
  const csv = C.aCSV([{ titulo: "Desc", valor: (f) => f.d }, { titulo: "Monto", valor: (f) => C.montoCSV(f.m) }], [{ d: 'Pago "A"; parcial', m: 123456 }]);
  assert.ok(csv.startsWith("﻿Desc;Monto\r\n"));
  assert.ok(csv.endsWith('"Pago ""A""; parcial";1234,56'));
});

test("formato de montos", () => {
  assert.equal(C.formatoMonto(123456, "BOB"), "Bs 1.234,56");
  assert.equal(C.formatoMonto(-5000, "USD"), "−US$ 50,00");
});

test("almacén: persiste, no toca otras claves y revierte si falla al guardar", async () => {
  const mapa = new Map([["otra-clave", "intacta"]]);
  let fallar = false;
  const storage = { getItem: (k) => mapa.get(k) ?? null, setItem: (k, v) => { if (fallar) throw new Error("QuotaExceededError"); mapa.set(k, v); } };
  const repo = crearRepositorio(crearAlmacenLocal(storage));
  await repo.iniciar();
  await repo.transaccion((d, u) => u.guardar("movimientos", { id: "m1", montoCent: 5 }));
  const repo2 = crearRepositorio(crearAlmacenLocal(storage));
  await repo2.iniciar();
  assert.equal(repo2.doc.movimientos[0].id, "m1", "persiste al recargar");
  assert.equal(repo2.doc.movimientos[0].tenant_id, "cali-anez");
  assert.equal(mapa.get("otra-clave"), "intacta");
  fallar = true;
  await assert.rejects(repo.transaccion((d, u) => u.eliminar("movimientos", "m1")));
  assert.equal(repo.doc.movimientos.length, 1, "no se pierde nada si falla");
  // Documento dañado: se conserva copia aparte
  fallar = false;
  mapa.set(CLAVE, "{roto");
  const repo3 = crearRepositorio(crearAlmacenLocal(storage));
  await repo3.iniciar();
  assert.ok([...mapa.keys()].some((k) => k.startsWith(CLAVE + ":danado:")));
});

test("almacén Claude: zona privada, un documento por mes y sin escrituras innecesarias", async () => {
  const { crearAlmacenClaude } = await import("../finanzas-privado/finanzas/almacen.js");
  const tienda = new Map(); let escrituras = 0; let ruta = "";
  const col = {
    async get() { return { docs: [...tienda].map(([id, d]) => ({ id, data: () => structuredClone(d) })) }; },
    doc: (id) => ({ set: async (d) => { escrituras++; tienda.set(id, structuredClone(d)); }, delete: async () => tienda.delete(id) }),
    onSnapshot: () => () => {},
  };
  const claude = { use: async (n) => (n === "db" ? { collection: (p) => { ruta = p; return col; } } : { id: async () => "u1" }) };
  const a = crearAlmacenClaude(claude);
  const d = await a.cargar();
  assert.equal(ruta, "data/users/u1", "usa la zona privada de la persona");
  d.movimientos.push({ id: "m1", fecha: "2026-11-02" }, { id: "m2", fecha: "2026-10-05" });
  await a.guardar(d);
  assert.ok(tienda.has("mov-2026-11") && tienda.has("mov-2026-10") && tienda.has("meta"));
  const antes = escrituras;
  d.movimientos = d.movimientos.filter((m) => m.id !== "m2");
  await a.guardar(d);
  assert.equal(escrituras - antes, 0, "solo borra el mes vacío, no reescribe lo demás");
  assert.ok(!tienda.has("mov-2026-10"));
  const b = await crearAlmacenClaude(claude).cargar();
  assert.equal(b.movimientos.length, 1);
  assert.equal(b.categorias.length, 17);
});
