// Pruebas de cálculos de MI FINANZAS. Ejecutar: pnpm --filter @sofymar/web test:finanzas
import { test } from "node:test";
import assert from "node:assert/strict";
import { formatearBs, parsearMonto } from "../dinero";
import { rangoMeses, sumarMeses, diaSemana, diasDelMes } from "../fechas";
import { DatosFinanzas, datosIniciales, type Movimiento } from "../modelo";
import {
  eliminarCategoria,
  eliminarMovimiento,
  eliminarObjetivo,
  fusionarCategoria,
  guardarMovimiento,
  guardarObjetivo,
  guardarPresupuesto,
} from "../acciones";
import {
  ahorroTotalHasta,
  compararConAnterior,
  disponibleAcumulado,
  estadoPresupuesto,
  porCategoria,
  progresoObjetivo,
  resumenMes,
  serieMensual,
} from "../calculos";

let n = 0;
function mov(p: Partial<Movimiento> & Pick<Movimiento, "tipo" | "montoCent" | "fecha">): Movimiento {
  n++;
  return {
    id: `m${n}`,
    nombre: `mov ${n}`,
    categoriaId: null,
    metodo: "",
    estado: "pagado",
    objetivoId: null,
    sentido: "aporte",
    notas: "",
    creado: n,
    actualizado: n,
    ...p,
  };
}

test("formato y lectura de bolivianos", () => {
  assert.equal(formatearBs(150000), "Bs 1.500,00");
  assert.equal(formatearBs(123456789), "Bs 1.234.567,89");
  assert.equal(formatearBs(-5050), "−Bs 50,50");
  assert.equal(formatearBs(0), "Bs 0,00");
  assert.equal(parsearMonto("1.000"), 100000);
  assert.equal(parsearMonto("1.500,50"), 150050);
  assert.equal(parsearMonto("1500.5"), 150050);
  assert.equal(parsearMonto("Bs 8.000"), 800000);
  assert.equal(parsearMonto("12.500.000"), 1250000000);
  assert.equal(parsearMonto("0,1"), 10);
  assert.equal(parsearMonto("abc"), null);
  assert.equal(parsearMonto(""), null);
  assert.equal(parsearMonto("1,2,3"), null);
});

test("fechas", () => {
  assert.equal(sumarMeses("2026-12", 1), "2027-01");
  assert.equal(sumarMeses("2026-01", -1), "2025-12");
  assert.deepEqual(rangoMeses("2026-11", "2027-02"), ["2026-11", "2026-12", "2027-01", "2027-02"]);
  assert.equal(diasDelMes("2028-02"), 29);
  assert.equal(diaSemana("2026-12-01"), 1); // martes
});

test("estado inicial sin montos ni movimientos", () => {
  const d = datosIniciales();
  assert.equal(d.movimientos.length, 0);
  assert.equal(d.presupuestos.length, 0);
  assert.equal(d.objetivos.length, 0);
  assert.ok(DatosFinanzas.safeParse(d).success);
  assert.ok(d.categorias.some((c) => c.nombre === "Sueldo" && c.tipo === "ingreso"));
  assert.ok(d.categorias.some((c) => c.nombre === "Alquiler" && c.tipo === "gasto"));
  const r = resumenMes(d, "2026-12");
  assert.equal(r.ingresos + r.gastos + r.balance + r.disponible, 0);
  assert.equal(r.porcentajeGastado, null);
});

test("resumen mensual, ingresos variables y ahorro sin doble conteo", () => {
  let d = datosIniciales();
  const alquiler = d.categorias.find((c) => c.nombre === "Alquiler")!.id;
  const comida = d.categorias.find((c) => c.nombre === "Alimentación")!.id;
  d = guardarObjetivo(d, {
    id: "o1", nombre: "Fondo", metaCent: 500000, saldoInicialCent: 20000, fechaObjetivo: null,
    descripcion: "", color: "#A3B18A", creado: 1,
  });
  const movs = [
    mov({ tipo: "ingreso", montoCent: 400000, fecha: "2026-11-05" }),
    mov({ tipo: "gasto", montoCent: 100000, fecha: "2026-11-01", categoriaId: alquiler }),
    mov({ tipo: "ingreso", montoCent: 800000, fecha: "2026-12-05" }),
    mov({ tipo: "gasto", montoCent: 100000, fecha: "2026-12-01", categoriaId: alquiler, nombre: "Alquiler" }),
    mov({ tipo: "gasto", montoCent: 30050, fecha: "2026-12-10", categoriaId: comida }),
    mov({ tipo: "gasto", montoCent: 20000, fecha: "2026-12-20", categoriaId: comida, estado: "pendiente" }),
    mov({ tipo: "ahorro", montoCent: 50000, fecha: "2026-12-15", objetivoId: "o1" }),
    mov({ tipo: "ahorro", montoCent: 10000, fecha: "2026-12-16", objetivoId: "o1", sentido: "retiro" }),
  ];
  for (const m of movs) d = guardarMovimiento(d, m);

  const nov = resumenMes(d, "2026-11");
  assert.equal(nov.ingresos, 400000);
  assert.equal(nov.balance, 300000);

  const dic = resumenMes(d, "2026-12");
  assert.equal(dic.ingresos, 800000);
  assert.equal(dic.gastos, 150050); // el ahorro NO es gasto
  assert.equal(dic.gastosPendientes, 20000);
  assert.equal(dic.cantidadPendientes, 1);
  assert.equal(dic.ahorroNeto, 40000);
  assert.equal(dic.balance, 800000 - 150050);
  assert.equal(dic.disponible, 800000 - 150050 - 40000);
  assert.ok(Math.abs(dic.porcentajeGastado! - 150050 / 800000) < 1e-12);
  assert.equal(disponibleAcumulado(d, "2026-12"), 300000 + dic.disponible);

  const cats = porCategoria(d.movimientos.filter((m) => m.fecha.startsWith("2026-12")), d.categorias, "gasto");
  assert.equal(cats[0].nombre, "Alquiler");
  assert.equal(cats[1].total, 50050);

  const p = progresoObjetivo(d.objetivos[0], d.movimientos);
  assert.equal(p.acumulado, 20000 + 50000 - 10000);
  assert.equal(ahorroTotalHasta(d, "2026-11"), 20000);
  assert.equal(ahorroTotalHasta(d, "2026-12"), 60000);

  const comp = compararConAnterior(d, "2026-12");
  assert.equal(comp.ingresos.diferencia, 400000);
  assert.equal(comp.ingresos.relativa, 1);

  // Editar un movimiento cambia todos los totales derivados.
  const editado = { ...d.movimientos.find((m) => m.montoCent === 100000 && m.fecha === "2026-12-01")!, montoCent: 120000 };
  const d2 = guardarMovimiento(d, editado);
  assert.equal(d2.movimientos.length, d.movimientos.length);
  assert.equal(resumenMes(d2, "2026-12").gastos, 170050);
  // Mover de mes: sale de diciembre y entra en enero.
  const d3 = guardarMovimiento(d2, { ...editado, fecha: "2027-01-01" });
  assert.equal(resumenMes(d3, "2026-12").gastos, 50050);
  assert.equal(resumenMes(d3, "2027-01").gastos, 120000);
  // Noviembre intacto.
  assert.deepEqual(resumenMes(d3, "2026-11"), nov);

  // Eliminar deja cifras correctas.
  const d4 = eliminarMovimiento(d3, editado.id);
  assert.equal(resumenMes(d4, "2027-01").gastos, 0);
  assert.equal(resumenMes(d4, "2027-01").cantidad, 0);

  // Serie de estadísticas.
  const s = serieMensual(d, "2026-10", "2027-01");
  assert.deepEqual(s.map((x) => x.ingresos), [0, 400000, 800000, 0]);
  assert.deepEqual(s.map((x) => x.ahorroAcumulado), [20000, 20000, 60000, 60000]);
});

test("presupuesto: real, saldo, porcentaje y alerta", () => {
  let d = datosIniciales();
  const comida = d.categorias.find((c) => c.nombre === "Alimentación")!.id;
  const transporte = d.categorias.find((c) => c.nombre === "Transporte")!.id;
  d = guardarMovimiento(d, mov({ tipo: "gasto", montoCent: 90000, fecha: "2026-12-03", categoriaId: comida }));
  d = guardarMovimiento(d, mov({ tipo: "gasto", montoCent: 5000, fecha: "2026-12-03", categoriaId: transporte }));
  d = guardarMovimiento(d, mov({ tipo: "gasto", montoCent: 7000, fecha: "2026-12-03" }));
  assert.equal(estadoPresupuesto(d, "2026-12").existe, false);
  d = guardarPresupuesto(d, "2026-12", [
    { id: "l1", categoriaId: comida, limiteCent: 80000 },
    { id: "l2", categoriaId: transporte, limiteCent: 20000 },
    { id: "l3", categoriaId: "__ahorro", limiteCent: 50000 },
  ]);
  const e = estadoPresupuesto(d, "2026-12");
  assert.equal(e.presupuestado, 100000);
  assert.equal(e.gastadoPresupuestado, 95000);
  assert.equal(e.lineas[0].excedido, true);
  assert.equal(e.lineas[0].restante, -10000);
  assert.equal(e.lineas[1].usado, 0.25);
  assert.equal(e.excedidas.length, 1);
  assert.equal(e.sinPresupuesto[0].nombre, "Sin categoría");
  // Otro mes no hereda el presupuesto.
  assert.equal(estadoPresupuesto(d, "2027-01").existe, false);
  // Eliminar la categoría: el gasto queda "Sin categoría" y sale del presupuesto.
  const d2 = eliminarCategoria(d, comida);
  assert.equal(d2.movimientos.filter((m) => m.categoriaId === comida).length, 0);
  assert.equal(resumenMes(d2, "2026-12").gastos, 102000);
  assert.equal(estadoPresupuesto(d2, "2026-12").lineas.length, 2);
  // Fusionar conserva los montos.
  const d3 = fusionarCategoria(d, comida, transporte);
  assert.equal(estadoPresupuesto(d3, "2026-12").lineas.find((l) => l.categoriaId === transporte)!.real, 95000);
});

test("eliminar objetivo conserva o borra aportes", () => {
  let d = datosIniciales();
  d = guardarObjetivo(d, {
    id: "o1", nombre: "Cámara", metaCent: 100000, saldoInicialCent: 0, fechaObjetivo: null,
    descripcion: "", color: "#A3B18A", creado: 1,
  });
  d = guardarMovimiento(d, mov({ tipo: "ahorro", montoCent: 30000, fecha: "2026-12-01", objetivoId: "o1" }));
  const conservar = eliminarObjetivo(d, "o1", false);
  assert.equal(conservar.movimientos.length, 1);
  assert.equal(conservar.movimientos[0].objetivoId, null);
  assert.equal(resumenMes(conservar, "2026-12").ahorroNeto, 30000);
  const borrar = eliminarObjetivo(d, "o1", true);
  assert.equal(borrar.movimientos.length, 0);
});

test("métodos nuevos se recuerdan sin duplicar", () => {
  let d = datosIniciales();
  d = guardarMovimiento(d, mov({ tipo: "gasto", montoCent: 100, fecha: "2026-12-01", metodo: "Tigo Money" }));
  d = guardarMovimiento(d, mov({ tipo: "gasto", montoCent: 100, fecha: "2026-12-01", metodo: "tigo money" }));
  assert.equal(d.metodos.filter((m) => m.toLowerCase() === "tigo money").length, 1);
});
