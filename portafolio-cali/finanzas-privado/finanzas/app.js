/*
 * FINANZAS · Interfaz
 * ------------------------------------------------------------
 * Navegación por hash (#resumen, #movimientos, #cobros, #presupuestos,
 * #recurrentes, #reportes, #ajustes). Cada vista tiene un «marco» (controles,
 * se dibuja una vez) y unos «resultados» (se redibujan al filtrar, sin perder
 * el foco del buscador).
 */
import * as M from "./modelo.js";
import * as C from "./calculos.js";
import { columnas, lineas, barrasH } from "./graficos.js";
import { esc, descargar } from "./util.js";
import { crearAlmacenArchivo, crearAlmacenClaude, crearRepositorio } from "./almacen.js";

// En claude.ai (iPhone): base de datos privada de la página. En la computadora: archivo local (scripts/finanzas.mjs).
const EN_CLAUDE = window.FINANZAS_ALMACEN === "claude";
const repo = crearRepositorio(EN_CLAUDE ? crearAlmacenClaude() : crearAlmacenArchivo());
if (EN_CLAUDE) document.body.classList.add("fz-en-claude");
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const contenedor = $("#fz-vista");
const doc = () => repo.doc;
const hoy = () => C.hoyISO();
const mesActual = () => C.mesDe(hoy());
const vista = () => C.crearVista(doc().ajustes);

/* Estado de filtros de cada vista (solo en memoria) */
const ui = {
  resumen: { mes: mesActual() },
  movimientos: { texto: "", tipo: "", estado: "", categoriaId: "", moneda: "", desde: "", hasta: "", orden: "fecha", dir: "desc", limite: 100 },
  cobros: { texto: "", estado: "", orden: "fechaLimite", dir: "asc" },
  presupuestos: { mes: mesActual() },
  recurrentes: { texto: "", estado: "", orden: "proximoCobro", dir: "asc" },
  reportes: { preset: "6m", desde: "", hasta: "", texto: "", tipo: "", estado: "", orden: "fecha", dir: "desc" },
};

/* ---------------- Formato y búsquedas ---------------- */

const fm = (cent, moneda = vista().moneda) => C.formatoMonto(cent, moneda);
const compacto = new Intl.NumberFormat("es-BO", { notation: "compact", maximumFractionDigits: 1 });
const fmCorto = (cent) => C.SIMBOLO[vista().moneda] + " " + compacto.format(cent / 100);
const otraMoneda = () => (vista().moneda === "BOB" ? "USD" : "BOB");
const notaFuera = (s) => (s && s.fuera ? `<small class="fz-fuera">+ ${fm(s.fuera, otraMoneda())} sin convertir</small>` : "");
const catNombre = (id) => doc().categorias.find((c) => c.id === id)?.nombre || "Sin categoría";
const cliNombre = (id) => doc().clientes.find((c) => c.id === id)?.nombre || "";
const cobroDe = (id) => doc().cobros.find((c) => c.id === id);
const categoriasDe = (tipo) => doc().categorias.filter((c) => c.tipo === tipo).sort((a, b) => a.orden - b.orden || a.nombre.localeCompare(b.nombre, "es"));
const chip = (clave, texto) => `<span class="fz-chip fz-chip-${clave}">${esc(texto)}</span>`;
const hayDatos = () => doc().movimientos.length || doc().cobros.length || doc().recurrentes.length;

function delta(actual, anterior, etiqueta) {
  const v = C.variacion(actual, anterior);
  if (v === null) return `<small class="fz-delta">Sin registros en ${esc(etiqueta)}</small>`;
  if (Math.abs(v) < 0.05) return `<small class="fz-delta">Igual que ${esc(etiqueta)}</small>`;
  const sube = v > 0;
  return `<small class="fz-delta"><span aria-hidden="true">${sube ? "▲" : "▼"}</span> ${sube ? "+" : "−"}${Math.abs(v).toLocaleString("es-BO", { maximumFractionDigits: 1 })} % vs. ${esc(etiqueta)}</small>`;
}

function kpi(titulo, suma, extra = "", clase = "") {
  return `<article class="tarjeta fz-kpi ${clase}">
    <p class="fz-kpi-titulo">${esc(titulo)}</p>
    <p class="fz-kpi-valor">${fm(suma.total)}</p>
    ${notaFuera(suma)}${extra}
  </article>`;
}

function vacio(titulo, texto, acciones = "") {
  return `<div class="fz-vacio">
    <span class="fz-vacio-marca" aria-hidden="true"><span></span><span></span><span></span></span>
    <h2>${esc(titulo)}</h2><p>${texto}</p>
    ${acciones ? `<div class="fz-acciones">${acciones}</div>` : ""}
  </div>`;
}

function th(zona, campo, texto, clase = "") {
  const f = ui[zona];
  const activo = f.orden === campo;
  const ariaSort = activo ? (f.dir === "asc" ? "ascending" : "descending") : "none";
  return `<th scope="col" class="${clase}" aria-sort="${ariaSort}"><button type="button" class="fz-orden" data-accion="ordenar" data-zona="${zona}" data-campo="${campo}">${esc(texto)}<span aria-hidden="true">${activo ? (f.dir === "asc" ? "↑" : "↓") : "↕"}</span></button></th>`;
}

function opciones(mapa, sel, vacioTexto) {
  const lista = Array.isArray(mapa) ? mapa.map((x) => (Array.isArray(x) ? x : [x, x])) : Object.entries(mapa);
  return (vacioTexto !== undefined ? `<option value="">${esc(vacioTexto)}</option>` : "") +
    lista.map(([v, t]) => `<option value="${esc(v)}"${String(v) === String(sel ?? "") ? " selected" : ""}>${esc(t)}</option>`).join("");
}
const opcionesCategorias = (tipo, sel, vacioTexto) => opciones(categoriasDe(tipo).map((c) => [c.id, c.nombre]), sel, vacioTexto);

function navMes(zona, mes) {
  return `<div class="fz-mes" role="group" aria-label="Mes">
    <button type="button" class="fz-icono" data-accion="mes" data-zona="${zona}" data-paso="-1" aria-label="Mes anterior">‹</button>
    <strong>${esc(C.nombreMes(mes))}</strong>
    <button type="button" class="fz-icono" data-accion="mes" data-zona="${zona}" data-paso="1" aria-label="Mes siguiente">›</button>
    ${mes !== mesActual() ? `<button type="button" class="fz-enlace" data-accion="mes-hoy" data-zona="${zona}">Hoy</button>` : ""}
  </div>`;
}

/* =========================================================
   VISTAS
   ========================================================= */

const VISTAS = {
  /* ---------------- RESUMEN ---------------- */
  resumen: {
    titulo: "Resumen",
    marco: () => `<div class="fz-barra-herr">${navMes("resumen", ui.resumen.mes)}</div><div id="fz-res"></div>`,
    resultados() {
      if (!hayDatos()) {
        return vacio("Aún no hay movimientos",
          "Este panel se calcula solo con lo que registres aquí: no hay cifras de ejemplo. Empieza registrando un ingreso o un gasto, un cobro a un cliente o una suscripción.",
          `<button class="boton boton-primario" data-accion="nuevo-mov">Registrar movimiento</button>
           <button class="boton boton-cristal" data-accion="nuevo-cobro">Nuevo cobro</button>`);
      }
      const v = vista(), mes = ui.resumen.mes, previo = C.sumarMeses(mes, -1);
      const r = C.rangoMes(mes), rp = C.rangoMes(previo);
      const t = C.totalesPeriodo(doc().movimientos, r.desde, r.hasta, v);
      const tp = C.totalesPeriodo(doc().movimientos, rp.desde, rp.hasta, v);
      const etPrev = C.nombreMes(previo).split(" ")[0];
      const meses = Array.from({ length: 6 }, (_, i) => C.sumarMeses(mes, i - 5));
      const serie = C.serieMensual(doc().movimientos, meses, v);
      const porCat = C.gastosPorCategoria(doc().movimientos, r.desde, r.hasta, v);
      const totalCat = porCat.filas.reduce((s, f) => s + f.total, 0);
      const ultimos = C.ordenar(doc().movimientos, "fecha", "desc").slice(0, 6);
      const agenda = C.agenda(doc(), hoy(), 30).slice(0, 8);
      const balanceClase = t.balance.total < 0 ? "fz-kpi-negativo" : "";

      return `
      <div class="fz-kpis">
        ${kpi("Ingresos del mes", t.ingresos, delta(t.ingresos.total, tp.ingresos.total, etPrev))}
        ${kpi("Gastos del mes", t.gastos, delta(t.gastos.total, tp.gastos.total, etPrev))}
        ${kpi("Balance neto", t.balance, delta(t.balance.total, tp.balance.total, etPrev), "fz-kpi-destacado " + balanceClase)}
        ${kpi("Recibido realmente", t.recibido, delta(t.recibido.total, tp.recibido.total, etPrev))}
        ${kpi("Por cobrar", C.porCobrar(doc(), v), `<small class="fz-delta">Saldos de cobros e ingresos pendientes, a la fecha</small>`)}
        ${kpi("Por pagar", C.porPagar(doc(), v), `<small class="fz-delta">Gastos pendientes, a la fecha</small>`)}
      </div>

      <div class="fz-rejilla">
        <section class="tarjeta fz-bloque fz-ancho">
          <header class="fz-bloque-cab"><h2>Ingresos y gastos</h2><p>Últimos 6 meses · ${esc(C.SIMBOLO[v.moneda])}</p></header>
          ${columnas(serie.map((s) => ({
            etiqueta: C.nombreMes(s.mes, true), valores: [s.ingresos, s.gastos],
            tip: `${C.nombreMes(s.mes)} · Ingresos ${fm(s.ingresos)} · Gastos ${fm(s.gastos)} · Balance ${fm(s.balance)}`,
          })), [{ nombre: "Ingresos", clase: "s-ing" }, { nombre: "Gastos", clase: "s-gas" }], { fmtCorto: fmCorto, titulo: "Ingresos y gastos de los últimos 6 meses" })}
          ${tablaSerie(serie)}
        </section>

        <section class="tarjeta fz-bloque">
          <header class="fz-bloque-cab"><h2>Gastos por categoría</h2><p>${esc(C.nombreMes(mes))}</p></header>
          ${porCat.filas.length ? barrasH(porCat.filas.map((f) => ({
            etiqueta: catNombre(f.clave), valor: f.total, texto: fm(f.total),
            extra: Math.round((f.total / totalCat) * 100) + " %",
          })), { titulo: "Distribución de gastos por categoría" }) : `<p class="fz-nota">Sin gastos registrados este mes.</p>`}
          ${porCat.fuera ? `<p class="fz-nota">+ ${fm(porCat.fuera, otraMoneda())} en otra moneda sin convertir.</p>` : ""}
        </section>

        <section class="tarjeta fz-bloque">
          <header class="fz-bloque-cab"><h2>Próximos pagos y cobros</h2><p>Próximos 30 días y vencidos</p></header>
          ${agenda.length ? `<ul class="fz-lista" role="list">${agenda.map(itemAgenda).join("")}</ul>` : `<p class="fz-nota">Nada programado en los próximos 30 días.</p>`}
        </section>

        <section class="tarjeta fz-bloque fz-ancho">
          <header class="fz-bloque-cab"><h2>Últimos movimientos</h2><a class="fz-enlace" href="#movimientos">Ver todos →</a></header>
          ${ultimos.length ? `<ul class="fz-lista" role="list">${ultimos.map(itemMovimiento).join("")}</ul>` : `<p class="fz-nota">Aún no hay movimientos.</p>`}
        </section>
      </div>`;
    },
  },

  /* ---------------- MOVIMIENTOS ---------------- */
  movimientos: {
    titulo: "Movimientos",
    marco() {
      const f = ui.movimientos;
      return `
      <div class="fz-barra-herr">
        <label class="fz-buscar"><span class="visualmente-oculto">Buscar movimientos</span>
          <input type="search" placeholder="Buscar descripción, cliente, notas…" value="${esc(f.texto)}" data-filtro="movimientos" name="texto" /></label>
        <div class="fz-acciones">
          <button type="button" class="boton boton-cristal" data-accion="csv-movimientos">Exportar CSV</button>
          <button type="button" class="boton boton-primario" data-accion="nuevo-mov">Nuevo movimiento</button>
        </div>
      </div>
      ${filtrosMovimientos("movimientos", f, true)}
      <div id="fz-res"></div>`;
    },
    resultados() {
      const f = ui.movimientos;
      const lista = movimientosFiltrados(f);
      if (!doc().movimientos.length) {
        return vacio("Sin movimientos todavía", "Registra tus ingresos y gastos en bolivianos o dólares. Los pagos de clientes que registres en Cobros también aparecerán aquí.",
          `<button class="boton boton-primario" data-accion="nuevo-mov">Registrar el primero</button>`);
      }
      const visibles = lista.slice(0, f.limite);
      return resumenLista(lista) + (lista.length ? tablaMovimientos(visibles, "movimientos") +
        (lista.length > f.limite ? `<div class="fz-mas"><button class="boton boton-cristal" data-accion="mas">Mostrar más (${lista.length - f.limite})</button></div>` : "")
        : `<p class="fz-nota fz-sin-res">Ningún movimiento coincide con los filtros. <button class="fz-enlace" data-accion="limpiar" data-zona="movimientos">Limpiar filtros</button></p>`);
    },
  },

  /* ---------------- COBROS ---------------- */
  cobros: {
    titulo: "Cobros",
    marco() {
      const f = ui.cobros;
      return `
      <div class="fz-barra-herr">
        <label class="fz-buscar"><span class="visualmente-oculto">Buscar cobros</span>
          <input type="search" placeholder="Buscar cliente, proyecto, notas…" value="${esc(f.texto)}" data-filtro="cobros" name="texto" /></label>
        <label class="fz-filtro"><span>Estado</span><select data-filtro="cobros" name="estado">${opciones(M.ESTADOS_COBRO, f.estado, "Todos")}</select></label>
        <div class="fz-acciones"><button type="button" class="boton boton-primario" data-accion="nuevo-cobro">Nuevo cobro</button></div>
      </div>
      <div id="fz-res"></div>`;
    },
    resultados() {
      const f = ui.cobros, v = vista();
      if (!doc().cobros.length) {
        return vacio("Sin cobros registrados", "Registra lo contratado por cada cliente y ve sumando sus pagos. Lo contratado no cuenta como ingreso hasta que registras un pago.",
          `<button class="boton boton-primario" data-accion="nuevo-cobro">Nuevo cobro</button>`);
      }
      const filas = cobrosConEstado();
      const q = f.texto.trim().toLocaleLowerCase("es");
      const lista = C.ordenar(filas.filter((x) =>
        (!f.estado || x.e.estado === f.estado) &&
        (!q || [x.cliente, x.c.proyecto, x.c.notas].join(" ").toLocaleLowerCase("es").includes(q))), f.orden, f.dir, valorCobro);
      const sumaPor = (fn) => C.sumar(filas, v, fn, (x) => x.c.moneda);
      const vencidos = filas.filter((x) => x.e.estado === "vencido").length;
      return `
      <div class="fz-kpis fz-kpis-4">
        ${kpi("Total contratado", sumaPor((x) => x.c.totalCent))}
        ${kpi("Cobrado", sumaPor((x) => x.e.pagadoCent))}
        ${kpi("Saldo pendiente", sumaPor((x) => x.e.saldoCent), "", "fz-kpi-destacado")}
        <article class="tarjeta fz-kpi ${vencidos ? "fz-kpi-alerta" : ""}"><p class="fz-kpi-titulo">Vencidos</p><p class="fz-kpi-valor">${vencidos}</p><small class="fz-delta">de ${filas.length} cobros</small></article>
      </div>
      ${lista.length ? `
      <div class="fz-tabla-marco"><table class="fz-tabla">
        <thead><tr>
          ${th("cobros", "cliente", "Cliente")}${th("cobros", "proyecto", "Proyecto o paquete")}
          ${th("cobros", "total", "Contratado", "num")}${th("cobros", "pagado", "Pagado", "num")}${th("cobros", "saldo", "Saldo", "num")}
          ${th("cobros", "fechaLimite", "Fecha límite")}${th("cobros", "estado", "Estado")}<th scope="col"><span class="visualmente-oculto">Acciones</span></th>
        </tr></thead>
        <tbody>${lista.map((x) => `
          <tr>
            <td data-et="Cliente"><button class="fz-enlace fz-fuerte" data-accion="ver-cobro" data-id="${x.c.id}">${esc(x.cliente || "—")}</button></td>
            <td data-et="Proyecto">${esc(x.c.proyecto)}<small class="fz-sub">Contratado el ${C.formatoFecha(x.c.fechaContrato)}</small></td>
            <td data-et="Contratado" class="num">${fm(x.c.totalCent, x.c.moneda)}</td>
            <td data-et="Pagado" class="num">${fm(x.e.pagadoCent, x.c.moneda)}<span class="fz-progreso" aria-hidden="true"><span style="width:${x.e.pct.toFixed(1)}%"></span></span></td>
            <td data-et="Saldo" class="num fz-fuerte">${fm(x.e.saldoCent, x.c.moneda)}</td>
            <td data-et="Fecha límite">${C.formatoFecha(x.c.fechaLimite)}</td>
            <td data-et="Estado">${chip(x.e.estado, M.ESTADOS_COBRO[x.e.estado])}</td>
            <td class="fz-acc">
              ${x.e.saldoCent > 0 ? `<button class="fz-boton-tabla" data-accion="pago-cobro" data-id="${x.c.id}">Registrar pago</button>` : ""}
              <button class="fz-boton-tabla" data-accion="ver-cobro" data-id="${x.c.id}">Ver</button>
            </td>
          </tr>`).join("")}
        </tbody></table></div>` : `<p class="fz-nota fz-sin-res">Ningún cobro coincide con la búsqueda.</p>`}`;
    },
  },

  /* ---------------- PRESUPUESTOS ---------------- */
  presupuestos: {
    titulo: "Presupuestos",
    marco: () => `<div class="fz-barra-herr">${navMes("presupuestos", ui.presupuestos.mes)}
      <div class="fz-acciones"><button type="button" class="boton boton-primario" data-accion="nuevo-presupuesto">Nuevo presupuesto</button></div></div>
      <div id="fz-res"></div>`,
    resultados() {
      const mes = ui.presupuestos.mes;
      const tc = doc().ajustes.tipoCambio?.bobPorUsd || null;
      const delMes = doc().presupuestos.filter((p) => p.mes === mes);
      const previo = doc().presupuestos.filter((p) => p.mes === C.sumarMeses(mes, -1));
      const bloques = delMes.length ? delMes.map((p) => tarjetaPresupuesto(p, C.consumoPresupuesto(p, doc().movimientos, tc))).join("")
        : vacio("Sin presupuesto para " + C.nombreMes(mes),
          "Define un límite total de gastos y, si quieres, límites por categoría. Se actualizará solo con los gastos que registres (los cancelados no cuentan).",
          `<button class="boton boton-primario" data-accion="nuevo-presupuesto">Crear presupuesto</button>
           ${previo.length ? `<button class="boton boton-cristal" data-accion="copiar-presupuesto">Copiar de ${esc(C.nombreMes(C.sumarMeses(mes, -1)))}</button>` : ""}`);
      const historial = [...doc().presupuestos].sort((a, b) => b.mes.localeCompare(a.mes));
      return bloques + (historial.length ? `
        <section class="fz-seccion">
          <h2 class="fz-h2">Historial de presupuestos</h2>
          <div class="fz-tabla-marco"><table class="fz-tabla">
            <thead><tr><th scope="col">Mes</th><th scope="col" class="num">Límite</th><th scope="col" class="num">Gastado</th><th scope="col" class="num">Disponible</th><th scope="col" class="num">Consumo</th><th scope="col">Estado</th></tr></thead>
            <tbody>${historial.map((p) => {
              const c = C.consumoPresupuesto(p, doc().movimientos, tc);
              return `<tr>
                <td data-et="Mes"><button class="fz-enlace fz-fuerte" data-accion="ir-mes-presupuesto" data-mes="${p.mes}">${esc(C.nombreMes(p.mes))}</button> <small class="fz-sub">${p.moneda}</small></td>
                <td data-et="Límite" class="num">${fm(c.limite, p.moneda)}</td>
                <td data-et="Gastado" class="num">${fm(c.gastado, p.moneda)}</td>
                <td data-et="Disponible" class="num">${fm(c.disponible, p.moneda)}</td>
                <td data-et="Consumo" class="num">${Math.round(c.pct)} %</td>
                <td data-et="Estado">${chipNivel(c.nivel)}</td></tr>`;
            }).join("")}</tbody></table></div>
        </section>` : "");
    },
  },

  /* ---------------- RECURRENTES ---------------- */
  recurrentes: {
    titulo: "Costos recurrentes",
    marco() {
      const f = ui.recurrentes;
      return `
      <div class="fz-barra-herr">
        <label class="fz-buscar"><span class="visualmente-oculto">Buscar servicios</span>
          <input type="search" placeholder="Buscar servicio o notas…" value="${esc(f.texto)}" data-filtro="recurrentes" name="texto" /></label>
        <label class="fz-filtro"><span>Estado</span><select data-filtro="recurrentes" name="estado">${opciones(M.ESTADOS_REC, f.estado, "Todos")}</select></label>
        <div class="fz-acciones"><button type="button" class="boton boton-primario" data-accion="nuevo-recurrente">Nuevo costo recurrente</button></div>
      </div>
      <div id="fz-res"></div>`;
    },
    resultados() {
      const f = ui.recurrentes, v = vista();
      if (!doc().recurrentes.length) {
        return vacio("Sin costos recurrentes", "Registra software de edición, almacenamiento, plataformas creativas o servicios. Generan previsiones, pero no se cuentan como gasto hasta que confirmas cada pago.",
          `<button class="boton boton-primario" data-accion="nuevo-recurrente">Añadir suscripción</button>`);
      }
      const est = C.estimacionRecurrentes(doc().recurrentes, v);
      const proximos = doc().recurrentes
        .flatMap((r) => C.ocurrencias(r, r.proximoCobro < hoy() ? r.proximoCobro : hoy(), C.sumarDias(hoy(), 60), 3).map((fecha, i) => ({ r, fecha, primera: i === 0 })))
        .sort((a, b) => a.fecha.localeCompare(b.fecha)).slice(0, 10);
      const q = f.texto.trim().toLocaleLowerCase("es");
      const lista = C.ordenar(doc().recurrentes.filter((r) =>
        (!f.estado || r.estado === f.estado) && (!q || [r.nombre, r.notas, catNombre(r.categoriaId)].join(" ").toLocaleLowerCase("es").includes(q))),
        f.orden, f.dir, (r, c) => (c === "mensual" ? C.costoMensual(r) : c === "categoria" ? catNombre(r.categoriaId) : c === "monto" ? r.montoCent : r[c]));
      return `
      <div class="fz-kpis fz-kpis-3">
        <article class="tarjeta fz-kpi"><p class="fz-kpi-titulo">Suscripciones activas</p><p class="fz-kpi-valor">${est.activos}</p><small class="fz-delta">de ${doc().recurrentes.length} registradas</small></article>
        ${kpi("Costo mensual estimado", est.mensual, `<small class="fz-delta">Semanal ×52/12 · trimestral ÷3 · anual ÷12</small>`)}
        ${kpi("Costo anual estimado", est.anual, "", "fz-kpi-destacado")}
      </div>
      <div class="fz-rejilla">
        <section class="tarjeta fz-bloque">
          <header class="fz-bloque-cab"><h2>Próximos pagos</h2><p>Previsión · 60 días</p></header>
          ${proximos.length ? `<ul class="fz-lista" role="list">${proximos.map(({ r, fecha, primera }) => `
            <li class="fz-item">
              <span class="fz-item-fecha ${fecha < hoy() ? "fz-vencido" : ""}">${C.formatoFecha(fecha)}</span>
              <span class="fz-item-texto"><strong>${esc(r.nombre)}</strong><small>${esc(catNombre(r.categoriaId))} · ${esc(M.FRECUENCIAS[r.frecuencia])}${fecha < hoy() ? " · vencido" : ""}</small></span>
              <span class="fz-item-monto">${fm(r.montoCent, r.moneda)}</span>
              ${primera ? `<button class="fz-boton-tabla" data-accion="pago-recurrente" data-id="${r.id}">Registrar pago</button>` : `<span class="fz-chip fz-chip-prevision">Previsión</span>`}
            </li>`).join("")}</ul>` : `<p class="fz-nota">No hay cobros activos en los próximos 60 días.</p>`}
        </section>
        <section class="fz-bloque fz-ancho fz-sin-marco">
          ${lista.length ? `<div class="fz-tabla-marco"><table class="fz-tabla">
            <thead><tr>${th("recurrentes", "nombre", "Servicio")}${th("recurrentes", "categoria", "Categoría")}${th("recurrentes", "monto", "Monto", "num")}
              ${th("recurrentes", "frecuencia", "Frecuencia")}${th("recurrentes", "proximoCobro", "Próximo cobro")}${th("recurrentes", "mensual", "Mensual est.", "num")}
              ${th("recurrentes", "estado", "Estado")}<th scope="col"><span class="visualmente-oculto">Acciones</span></th></tr></thead>
            <tbody>${lista.map((r) => `<tr>
              <td data-et="Servicio"><strong>${esc(r.nombre)}</strong>${r.notas ? `<small class="fz-sub">${esc(r.notas)}</small>` : ""}</td>
              <td data-et="Categoría">${esc(catNombre(r.categoriaId))}</td>
              <td data-et="Monto" class="num">${fm(r.montoCent, r.moneda)}</td>
              <td data-et="Frecuencia">${esc(M.FRECUENCIAS[r.frecuencia])}</td>
              <td data-et="Próximo cobro">${C.formatoFecha(r.proximoCobro)}</td>
              <td data-et="Mensual est." class="num">${fm(C.costoMensual(r), r.moneda)}</td>
              <td data-et="Estado">${chip(r.estado === "activo" ? "pagado" : r.estado === "pausado" ? "pendiente" : "cancelado", M.ESTADOS_REC[r.estado])}</td>
              <td class="fz-acc">
                <button class="fz-boton-tabla" data-accion="editar-recurrente" data-id="${r.id}">Editar</button>
                <button class="fz-boton-tabla fz-peligro" data-accion="eliminar-recurrente" data-id="${r.id}">Eliminar</button>
              </td></tr>`).join("")}</tbody></table></div>` : `<p class="fz-nota fz-sin-res">Ningún costo coincide con la búsqueda.</p>`}
        </section>
      </div>`;
    },
  },

  /* ---------------- REPORTES ---------------- */
  reportes: {
    titulo: "Reportes",
    marco() {
      const f = ui.reportes;
      aplicarPreset(f);
      return `
      <div class="fz-barra-herr fz-no-imprimir">
        <label class="fz-filtro"><span>Período</span><select data-filtro="reportes" name="preset" data-redibujar>${opciones({
          mes: "Este mes", mesAnt: "Mes anterior", "3m": "Últimos 3 meses", "6m": "Últimos 6 meses", "12m": "Últimos 12 meses",
          anio: "Este año", anioAnt: "Año anterior", pers: "Personalizado" }, f.preset)}</select></label>
        <label class="fz-filtro"><span>Desde</span><input type="date" name="desde" value="${f.desde}" data-filtro="reportes" data-personalizar /></label>
        <label class="fz-filtro"><span>Hasta</span><input type="date" name="hasta" value="${f.hasta}" data-filtro="reportes" data-personalizar /></label>
        <div class="fz-acciones">
          <button type="button" class="boton boton-cristal" data-accion="csv-reporte">Exportar CSV</button>
          <button type="button" class="boton boton-primario" data-accion="imprimir">Imprimir reporte</button>
        </div>
      </div>
      <div id="fz-res"></div>`;
    },
    resultados() {
      const f = ui.reportes, v = vista();
      if (!f.desde || !f.hasta || f.desde > f.hasta) return `<p class="fz-nota">Elige un período válido (la fecha «desde» debe ser anterior a «hasta»).</p>`;
      if (!hayDatos()) return vacio("Nada que reportar todavía", "Los reportes se construyen con tus movimientos y cobros reales. Registra movimientos para verlos aquí.",
        `<button class="boton boton-primario" data-accion="nuevo-mov">Registrar movimiento</button>`);
      const ant = C.periodoAnterior(f.desde, f.hasta);
      const t = C.totalesPeriodo(doc().movimientos, f.desde, f.hasta, v);
      const ta = C.totalesPeriodo(doc().movimientos, ant.desde, ant.hasta, v);
      const etAnt = C.formatoFecha(ant.desde) + " – " + C.formatoFecha(ant.hasta);
      const serie = C.serieMensual(doc().movimientos, C.mesesEntre(f.desde, f.hasta), v);
      const porCli = C.ingresosPorCliente(doc(), f.desde, f.hasta, v);
      const porCat = C.gastosPorCategoria(doc().movimientos, f.desde, f.hasta, v);
      const pendientes = cobrosConEstado().filter((x) => x.e.saldoCent > 0).sort((a, b) => a.c.fechaLimite.localeCompare(b.c.fechaLimite));
      const historial = doc().movimientos.filter((m) => m.cobroId && m.tipo === "ingreso" && m.estado === "pagado" && C.enRango(m.fecha, f.desde, f.hasta))
        .sort((a, b) => b.fecha.localeCompare(a.fecha));
      const compara = (titulo, a, b) => `<tr><th scope="row">${titulo}</th><td class="num">${fm(a)}</td><td class="num">${fm(b)}</td><td class="num">${fm(a - b)}</td>
        <td class="num">${(() => { const x = C.variacion(a, b); return x === null ? "—" : (x > 0 ? "+" : "") + x.toLocaleString("es-BO", { maximumFractionDigits: 1 }) + " %"; })()}</td></tr>`;

      return `
      <header class="fz-solo-imprimir fz-impreso-cab">
        <p>Cali Añez · Reporte financiero</p>
        <h2>${C.formatoFecha(f.desde)} – ${C.formatoFecha(f.hasta)}</h2>
        <p>Montos en ${esc(M.MONEDAS[v.moneda])}${v.consolidar ? ` · consolidado con tipo de cambio manual 1 US$ = Bs ${v.tc}` : ""} · Generado el ${C.formatoFecha(hoy())}</p>
      </header>
      <div class="fz-kpis fz-kpis-4">
        ${kpi("Ingresos", t.ingresos, delta(t.ingresos.total, ta.ingresos.total, "período anterior"))}
        ${kpi("Gastos", t.gastos, delta(t.gastos.total, ta.gastos.total, "período anterior"))}
        ${kpi("Balance", t.balance, delta(t.balance.total, ta.balance.total, "período anterior"), "fz-kpi-destacado" + (t.balance.total < 0 ? " fz-kpi-negativo" : ""))}
        ${kpi("Recibido", t.recibido, `<small class="fz-delta">${t.cantidad} movimientos en el período</small>`)}
      </div>

      <div class="fz-rejilla">
        <section class="tarjeta fz-bloque fz-ancho">
          <header class="fz-bloque-cab"><h2>Evolución mensual</h2><p>Ingresos, gastos y balance por mes</p></header>
          ${serie.length > 1 ? lineas(serie.map((s) => ({ etiqueta: C.nombreMes(s.mes, true), valores: [s.ingresos, s.gastos],
              tip: `${C.nombreMes(s.mes)} · Ingresos ${fm(s.ingresos)} · Gastos ${fm(s.gastos)} · Balance ${fm(s.balance)}` })),
              [{ nombre: "Ingresos", clase: "s-ing" }, { nombre: "Gastos", clase: "s-gas" }], { fmtCorto: fmCorto, titulo: "Evolución de ingresos y gastos" })
            : columnas(serie.map((s) => ({ etiqueta: C.nombreMes(s.mes, true), valores: [s.ingresos, s.gastos], tip: `${C.nombreMes(s.mes)} · Ingresos ${fm(s.ingresos)} · Gastos ${fm(s.gastos)}` })),
              [{ nombre: "Ingresos", clase: "s-ing" }, { nombre: "Gastos", clase: "s-gas" }], { fmtCorto: fmCorto, titulo: "Ingresos y gastos" })}
          ${tablaSerie(serie, true)}
        </section>

        <section class="tarjeta fz-bloque fz-ancho">
          <header class="fz-bloque-cab"><h2>Comparación de períodos</h2><p>Frente a ${esc(etAnt)}</p></header>
          <div class="fz-tabla-marco"><table class="fz-tabla fz-tabla-fija">
            <thead><tr><th scope="col"></th><th scope="col" class="num">Este período</th><th scope="col" class="num">Anterior</th><th scope="col" class="num">Diferencia</th><th scope="col" class="num">Variación</th></tr></thead>
            <tbody>${compara("Ingresos", t.ingresos.total, ta.ingresos.total)}${compara("Gastos", t.gastos.total, ta.gastos.total)}
              ${compara("Balance", t.balance.total, ta.balance.total)}${compara("Recibido", t.recibido.total, ta.recibido.total)}</tbody>
          </table></div>
        </section>

        <section class="tarjeta fz-bloque">
          <header class="fz-bloque-cab"><h2>Ingresos por cliente</h2></header>
          ${porCli.filas.length ? barrasH(porCli.filas.map((x) => ({ etiqueta: cliNombre(x.clave) || "Sin cliente", valor: x.total, texto: fm(x.total) })), { titulo: "Ingresos por cliente" }) : `<p class="fz-nota">Sin ingresos en el período.</p>`}
          ${porCli.fuera ? `<p class="fz-nota">+ ${fm(porCli.fuera, otraMoneda())} en otra moneda sin convertir.</p>` : ""}
        </section>
        <section class="tarjeta fz-bloque">
          <header class="fz-bloque-cab"><h2>Gastos por categoría</h2></header>
          ${porCat.filas.length ? barrasH(porCat.filas.map((x) => ({ etiqueta: catNombre(x.clave), valor: x.total, texto: fm(x.total) })), { titulo: "Gastos por categoría" }) : `<p class="fz-nota">Sin gastos en el período.</p>`}
          ${porCat.fuera ? `<p class="fz-nota">+ ${fm(porCat.fuera, otraMoneda())} en otra moneda sin convertir.</p>` : ""}
        </section>

        <section class="tarjeta fz-bloque">
          <header class="fz-bloque-cab"><h2>Pagos pendientes de clientes</h2><p>A la fecha</p></header>
          ${pendientes.length ? `<ul class="fz-lista" role="list">${pendientes.map((x) => `<li class="fz-item">
            <span class="fz-item-fecha ${x.e.estado === "vencido" ? "fz-vencido" : ""}">${C.formatoFecha(x.c.fechaLimite)}</span>
            <span class="fz-item-texto"><strong>${esc(x.cliente)}</strong><small>${esc(x.c.proyecto)} · ${esc(M.ESTADOS_COBRO[x.e.estado])}</small></span>
            <span class="fz-item-monto">${fm(x.e.saldoCent, x.c.moneda)}</span></li>`).join("")}</ul>` : `<p class="fz-nota">No hay saldos pendientes.</p>`}
        </section>
        <section class="tarjeta fz-bloque">
          <header class="fz-bloque-cab"><h2>Historial de cobros</h2><p>Pagos recibidos en el período</p></header>
          ${historial.length ? `<ul class="fz-lista" role="list">${historial.map((m) => { const c = cobroDe(m.cobroId); return `<li class="fz-item">
            <span class="fz-item-fecha">${C.formatoFecha(m.fecha)}</span>
            <span class="fz-item-texto"><strong>${esc(cliNombre(c?.clienteId))}</strong><small>${esc(c?.proyecto || "")}${m.metodo ? " · " + esc(m.metodo) : ""}</small></span>
            <span class="fz-item-monto fz-positivo">${fm(m.montoCent, m.moneda)}</span></li>`; }).join("")}</ul>` : `<p class="fz-nota">Sin pagos de clientes en el período.</p>`}
        </section>
      </div>

      <section class="fz-seccion">
        <h2 class="fz-h2">Movimientos detallados</h2>
        <div class="fz-no-imprimir">${filtrosMovimientos("reportes", f, false)}</div>
        <div id="fz-res-det">${VISTAS.reportes.detalle()}</div>
      </section>`;
    },
    detalle() {
      const lista = movimientosFiltrados(ui.reportes);
      return resumenLista(lista) + (lista.length ? tablaMovimientos(lista, "reportes") : `<p class="fz-nota fz-sin-res">Ningún movimiento en el período con estos filtros.</p>`);
    },
  },

  /* ---------------- CATEGORÍAS Y AJUSTES ---------------- */
  ajustes: {
    titulo: "Categorías y ajustes",
    marco: () => `<div id="fz-res"></div>`,
    resultados() {
      const uso = (id) => doc().movimientos.filter((m) => m.categoriaId === id).length + doc().recurrentes.filter((r) => r.categoriaId === id).length + doc().cobros.filter((c) => c.categoriaId === id).length;
      const columna = (tipo, titulo) => `
        <section class="tarjeta fz-bloque">
          <header class="fz-bloque-cab"><h2>${titulo}</h2><p>${categoriasDe(tipo).length} categorías</p></header>
          <ul class="fz-lista fz-lista-cat" role="list">${categoriasDe(tipo).map((c) => `
            <li class="fz-item"><span class="fz-item-texto"><strong>${esc(c.nombre)}</strong><small>${uso(c.id) ? uso(c.id) + " registros" : "Sin uso"}</small></span>
              <button class="fz-boton-tabla" data-accion="editar-categoria" data-id="${c.id}">Editar</button>
              <button class="fz-boton-tabla fz-peligro" data-accion="eliminar-categoria" data-id="${c.id}">Eliminar</button></li>`).join("")}
          </ul>
          <form class="fz-form-linea" data-form="categoria" data-tipo="${tipo}" novalidate>
            <label class="fz-campo"><span class="visualmente-oculto">Nueva categoría de ${tipo}</span><input name="nombre" maxlength="60" placeholder="Nueva categoría…" required />
              <small class="fz-error" data-error="nombre"></small></label>
            <button class="boton boton-cristal" type="submit">Añadir</button>
          </form>
        </section>`;
      const tc = doc().ajustes.tipoCambio;
      const clientes = [...doc().clientes].sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
      const usoCli = (id) => doc().movimientos.filter((m) => m.clienteId === id).length + doc().cobros.filter((c) => c.clienteId === id).length;
      return `
      <div class="fz-rejilla">
        ${columna("ingreso", "Categorías de ingresos")}
        ${columna("gasto", "Categorías de gastos")}

        <section class="tarjeta fz-bloque">
          <header class="fz-bloque-cab"><h2>Tipo de cambio manual</h2><p>Solo para ver montos consolidados</p></header>
          <p class="fz-nota">No se usa ningún tipo de cambio automático. Si defines uno, podrás ver todo en una sola moneda desde el selector «Ver montos en». Los movimientos se guardan siempre en su moneda original.</p>
          <form class="fz-form" data-form="tipo-cambio" novalidate>
            <div class="fz-campos">
              <label class="fz-campo"><span>Bs por 1 US$</span><input name="tipoCambio" inputmode="decimal" placeholder="Ej.: el que usaste en tu operación" value="${tc ? String(tc.bobPorUsd).replace(".", ",") : ""}" /><small class="fz-error" data-error="tipoCambio"></small></label>
              <label class="fz-campo"><span>Fecha de referencia</span><input type="date" name="fecha" value="${tc?.fecha || hoy()}" /></label>
            </div>
            <div class="fz-acciones">
              ${tc ? `<button type="button" class="boton boton-cristal" data-accion="quitar-tc">Quitar</button>` : ""}
              <button class="boton boton-primario" type="submit">Guardar tipo de cambio</button>
            </div>
          </form>
        </section>

        <section class="tarjeta fz-bloque">
          <header class="fz-bloque-cab"><h2>Clientes</h2><p>${clientes.length} registrados</p></header>
          ${clientes.length ? `<ul class="fz-lista" role="list">${clientes.map((c) => `<li class="fz-item">
            <span class="fz-item-texto"><strong>${esc(c.nombre)}</strong><small>${esc(c.contacto || "")}${c.contacto ? " · " : ""}${usoCli(c.id)} registros</small></span>
            <button class="fz-boton-tabla" data-accion="editar-cliente" data-id="${c.id}">Editar</button>
            <button class="fz-boton-tabla fz-peligro" data-accion="eliminar-cliente" data-id="${c.id}">Eliminar</button></li>`).join("")}</ul>`
            : `<p class="fz-nota">El portafolio no tiene una base de clientes, así que se crean aquí: al escribir un cliente nuevo en un cobro o movimiento se añade solo.</p>`}
        </section>

        <section class="tarjeta fz-bloque fz-ancho">
          <header class="fz-bloque-cab"><h2>Copia de seguridad</h2><p>${doc().movimientos.length} movimientos · ${doc().cobros.length} cobros · ${doc().recurrentes.length} recurrentes · ${doc().presupuestos.length} presupuestos</p></header>
          <p class="fz-nota">${EN_CLAUDE ? "Tus datos se guardan en tu zona privada de esta página en Claude: solo tú puedes verlos, desde cualquier dispositivo con tu cuenta. Descarga una copia de vez en cuando como respaldo." : "Tus datos se guardan en el archivo <code>finanzas-privado/datos/finanzas.json</code> de esta computadora, con una copia automática por día en <code>datos/copias/</code>. Para llevarlos a otro equipo, descarga una copia y restáurala allí."}</p>
          <div class="fz-acciones fz-acciones-izq">
            <button class="boton boton-cristal" data-accion="exportar-json">Descargar copia (.json)</button>
            <label class="boton boton-cristal fz-archivo">Restaurar copia…<input type="file" accept="application/json,.json" data-accion-archivo="importar-json" /></label>
          </div>
        </section>
      </div>`;
    },
  },
};

/* ---------------- Piezas compartidas ---------------- */

function filtrosMovimientos(zona, f, conFechas) {
  const cats = [...categoriasDe("ingreso").map((c) => [c.id, "Ingreso · " + c.nombre]), ...categoriasDe("gasto").map((c) => [c.id, "Gasto · " + c.nombre])];
  return `<div class="fz-filtros" data-zona-filtros="${zona}">
    ${zona === "reportes" ? `<label class="fz-buscar"><span class="visualmente-oculto">Buscar</span><input type="search" placeholder="Buscar…" value="${esc(f.texto)}" data-filtro="reportes" data-zona="det" name="texto" /></label>` : ""}
    <label class="fz-filtro"><span>Tipo</span><select data-filtro="${zona}" ${zona === "reportes" ? 'data-zona="det"' : ""} name="tipo">${opciones(M.TIPOS, f.tipo, "Todos")}</select></label>
    <label class="fz-filtro"><span>Estado</span><select data-filtro="${zona}" ${zona === "reportes" ? 'data-zona="det"' : ""} name="estado">${opciones(M.ESTADOS_MOV, f.estado, "Todos")}</select></label>
    ${conFechas ? `
    <label class="fz-filtro"><span>Categoría</span><select data-filtro="${zona}" name="categoriaId">${opciones(cats, f.categoriaId, "Todas")}</select></label>
    <label class="fz-filtro"><span>Moneda</span><select data-filtro="${zona}" name="moneda">${opciones({ BOB: "BOB", USD: "USD" }, f.moneda, "Ambas")}</select></label>
    <label class="fz-filtro"><span>Desde</span><input type="date" data-filtro="${zona}" name="desde" value="${f.desde}" /></label>
    <label class="fz-filtro"><span>Hasta</span><input type="date" data-filtro="${zona}" name="hasta" value="${f.hasta}" /></label>
    <button type="button" class="fz-enlace" data-accion="limpiar" data-zona="${zona}">Limpiar</button>` : ""}
  </div>`;
}

function movimientosFiltrados(f) {
  const lista = C.filtrarMovimientos(doc().movimientos, f, { categoria: catNombre, cliente: (id) => cliNombre(id) });
  return C.ordenar(lista, f.orden, f.dir, (m, c) =>
    c === "monto" ? m.montoCent : c === "categoria" ? catNombre(m.categoriaId) : c === "cliente" ? cliNombre(m.clienteId) + " " + (m.proyecto || "") : m[c]);
}

function resumenLista(lista) {
  const v = vista();
  const ing = C.sumar(lista.filter((m) => m.tipo === "ingreso" && m.estado !== "cancelado"), v);
  const gas = C.sumar(lista.filter((m) => m.tipo === "gasto" && m.estado !== "cancelado"), v);
  const fuera = ing.fuera || gas.fuera ? ` · <span class="fz-fuera">+ ${fm(ing.fuera + gas.fuera, otraMoneda())} en ${otraMoneda()} sin convertir</span>` : "";
  return `<p class="fz-resumen-lista"><strong>${lista.length}</strong> ${lista.length === 1 ? "movimiento" : "movimientos"}
    · Ingresos <strong>${fm(ing.total)}</strong> · Gastos <strong>${fm(gas.total)}</strong> · Balance <strong>${fm(ing.total - gas.total)}</strong>${fuera}
    <small>(sin cancelados)</small></p>`;
}

function etiquetasOrigen(m) {
  let s = "";
  if (m.cobroId) s += `<span class="fz-marca-origen">Pago de cobro</span>`;
  if (m.recurrenteId) s += `<span class="fz-marca-origen">Recurrente</span>`;
  return s;
}

function montoFirmado(m) {
  return `<span class="${m.tipo === "ingreso" ? "fz-positivo" : "fz-negativo"} ${m.estado === "cancelado" ? "fz-tachado" : ""}">${m.tipo === "ingreso" ? "+" : "−"}${fm(m.montoCent, m.moneda)}</span>`;
}

function tablaMovimientos(lista, zona) {
  return `<div class="fz-tabla-marco"><table class="fz-tabla">
    <thead><tr>${th(zona, "fecha", "Fecha")}${th(zona, "descripcion", "Descripción")}${th(zona, "categoria", "Categoría")}${th(zona, "cliente", "Cliente / proyecto")}
      ${th(zona, "estado", "Estado")}${th(zona, "monto", "Monto", "num")}<th scope="col" class="fz-no-imprimir"><span class="visualmente-oculto">Acciones</span></th></tr></thead>
    <tbody>${lista.map((m) => `<tr class="${m.estado === "cancelado" ? "fz-fila-cancelada" : ""}">
      <td data-et="Fecha">${C.formatoFecha(m.fecha)}</td>
      <td data-et="Descripción"><strong>${esc(m.descripcion)}</strong>${etiquetasOrigen(m)}${m.notas ? `<small class="fz-sub">${esc(m.notas)}</small>` : ""}${m.metodo ? `<small class="fz-sub">${esc(m.metodo)}</small>` : ""}</td>
      <td data-et="Categoría">${esc(catNombre(m.categoriaId))}</td>
      <td data-et="Cliente / proyecto">${esc(cliNombre(m.clienteId) || "—")}${m.proyecto ? `<small class="fz-sub">${esc(m.proyecto)}</small>` : ""}</td>
      <td data-et="Estado">${chip(m.estado, M.ESTADOS_MOV[m.estado])}</td>
      <td data-et="Monto" class="num fz-fuerte">${montoFirmado(m)}</td>
      <td class="fz-acc fz-no-imprimir">
        <button class="fz-boton-tabla" data-accion="editar-mov" data-id="${m.id}">Editar</button>
        <button class="fz-boton-tabla fz-peligro" data-accion="eliminar-mov" data-id="${m.id}">Eliminar</button>
      </td></tr>`).join("")}
    </tbody></table></div>`;
}

function tablaSerie(serie, abierta = false) {
  return `<details class="fz-datos" ${abierta ? "open" : ""}><summary>${abierta ? "Detalle por mes" : "Ver como tabla"}</summary>
    <div class="fz-tabla-marco"><table class="fz-tabla fz-tabla-fija"><thead><tr><th scope="col">Mes</th><th scope="col" class="num">Ingresos</th><th scope="col" class="num">Gastos</th><th scope="col" class="num">Balance</th><th scope="col" class="num">Recibido</th></tr></thead>
    <tbody>${serie.map((s) => `<tr><th scope="row">${esc(C.nombreMes(s.mes))}</th><td class="num">${fm(s.ingresos)}</td><td class="num">${fm(s.gastos)}</td>
      <td class="num ${s.balance < 0 ? "fz-negativo" : ""}">${fm(s.balance)}</td><td class="num">${fm(s.recibido)}</td></tr>`).join("")}</tbody></table></div></details>`;
}

function itemMovimiento(m) {
  return `<li class="fz-item">
    <span class="fz-item-fecha">${C.formatoFecha(m.fecha)}</span>
    <span class="fz-item-texto"><strong>${esc(m.descripcion)}</strong><small>${esc(catNombre(m.categoriaId))}${m.estado !== "pagado" ? " · " + esc(M.ESTADOS_MOV[m.estado]) : ""}</small></span>
    <span class="fz-item-monto">${montoFirmado(m)}</span>
    <button class="fz-boton-tabla" data-accion="editar-mov" data-id="${m.id}" aria-label="Editar ${esc(m.descripcion)}">Editar</button>
  </li>`;
}

function itemAgenda(a) {
  const titulo = a.origen === "cobro" ? cliNombre(a.ref.clienteId) || "Cobro" : a.origen === "recurrente" ? a.ref.nombre : a.ref.descripcion;
  const sub = a.origen === "cobro" ? "Saldo de " + a.ref.proyecto : a.origen === "recurrente" ? "Costo recurrente · previsión" : (a.sentido === "cobro" ? "Ingreso pendiente" : "Gasto pendiente");
  const accion = a.origen === "cobro" ? `data-accion="pago-cobro"` : a.origen === "recurrente" ? `data-accion="pago-recurrente"` : `data-accion="editar-mov"`;
  return `<li class="fz-item">
    <span class="fz-item-fecha ${a.vencido ? "fz-vencido" : ""}">${C.formatoFecha(a.fecha)}${a.vencido ? "<small>Vencido</small>" : ""}</span>
    <span class="fz-item-texto"><strong>${esc(titulo)}</strong><small>${esc(sub)}</small></span>
    <span class="fz-item-monto ${a.sentido === "cobro" ? "fz-positivo" : "fz-negativo"}">${a.sentido === "cobro" ? "+" : "−"}${fm(a.montoCent, a.moneda)}</span>
    <button class="fz-boton-tabla" ${accion} data-id="${a.id}">${a.origen === "movimiento" ? "Editar" : a.sentido === "cobro" ? "Registrar pago" : "Registrar pago"}</button>
  </li>`;
}

function cobrosConEstado() {
  return doc().cobros.map((c) => ({ c, e: C.estadoCobro(c, doc().movimientos, hoy()), cliente: cliNombre(c.clienteId) }));
}
function valorCobro(x, campo) {
  return { cliente: x.cliente, proyecto: x.c.proyecto, total: x.c.totalCent, pagado: x.e.pagadoCent, saldo: x.e.saldoCent,
    fechaLimite: x.c.fechaLimite, estado: x.e.estado }[campo];
}

function chipNivel(nivel) {
  const t = { ok: ["pagado", "Dentro del límite"], cerca: ["pendiente", "Cerca del límite"], alcanzado: ["vencido", "Límite alcanzado"], superado: ["vencido", "Superado"] }[nivel];
  return `<span class="fz-chip fz-chip-${t[0]}">${nivel !== "ok" ? '<span aria-hidden="true">⚠ </span>' : ""}${t[1]}</span>`;
}

function medidor(titulo, c, moneda) {
  return `<div class="fz-medidor fz-nivel-${c.nivel}">
    <div class="fz-medidor-cab"><strong>${esc(titulo)}</strong>${chipNivel(c.nivel)}</div>
    <div class="fz-medidor-pista" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(c.pct)}" aria-label="${esc(titulo)}: ${Math.round(c.pct)} % consumido">
      <span style="width:${Math.min(100, c.pct).toFixed(1)}%"></span>
    </div>
    <div class="fz-medidor-pie">
      <span>${fm(c.gastado, moneda)} de ${fm(c.limite, moneda)} · <strong>${Math.round(c.pct)} %</strong></span>
      <span>${c.disponible >= 0 ? "Disponible " + fm(c.disponible, moneda) : "Excedido en " + fm(-c.disponible, moneda)}</span>
    </div>
  </div>`;
}

function tarjetaPresupuesto(p, c) {
  const sinLimite = C.sumar(
    doc().movimientos.filter((m) => m.tipo === "gasto" && m.estado !== "cancelado" && C.mesDe(m.fecha) === p.mes && !(p.limitesCategoria || {})[m.categoriaId]),
    { moneda: p.moneda, consolidar: !!doc().ajustes.tipoCambio, tc: doc().ajustes.tipoCambio?.bobPorUsd });
  return `<section class="tarjeta fz-bloque fz-presupuesto">
    <header class="fz-bloque-cab"><h2>Presupuesto · ${esc(C.nombreMes(p.mes))} <small>${p.moneda}</small></h2>
      <div class="fz-acciones"><button class="fz-boton-tabla" data-accion="editar-presupuesto" data-id="${p.id}">Editar</button>
      <button class="fz-boton-tabla fz-peligro" data-accion="eliminar-presupuesto" data-id="${p.id}">Eliminar</button></div></header>
    ${medidor("Límite total de gastos", c, p.moneda)}
    ${c.fuera ? `<p class="fz-nota">Hay ${fm(c.fuera, p.moneda === "BOB" ? "USD" : "BOB")} en gastos de otra moneda que no se incluyen: define un tipo de cambio manual en Ajustes para sumarlos.</p>` : ""}
    ${c.categorias.length ? `<div class="fz-medidores">${c.categorias.map((x) => medidor(catNombre(x.categoriaId), x, p.moneda)).join("")}</div>` : ""}
    ${c.categorias.length && sinLimite.total ? `<p class="fz-nota">Gastos en categorías sin límite propio: ${fm(sinLimite.total, p.moneda)} (cuentan en el total).</p>` : ""}
    ${p.notas ? `<p class="fz-nota">${esc(p.notas)}</p>` : ""}
  </section>`;
}

function aplicarPreset(f) {
  const h = hoy(), m = C.mesDe(h), a = h.slice(0, 4);
  const presets = {
    mes: [m + "-01", C.rangoMes(m).hasta],
    mesAnt: [C.sumarMeses(m, -1) + "-01", C.rangoMes(C.sumarMeses(m, -1)).hasta],
    "3m": [C.sumarMeses(m, -2) + "-01", C.rangoMes(m).hasta],
    "6m": [C.sumarMeses(m, -5) + "-01", C.rangoMes(m).hasta],
    "12m": [C.sumarMeses(m, -11) + "-01", C.rangoMes(m).hasta],
    anio: [a + "-01-01", a + "-12-31"],
    anioAnt: [(a - 1) + "-01-01", (a - 1) + "-12-31"],
  };
  if (presets[f.preset]) [f.desde, f.hasta] = presets[f.preset];
}

/* =========================================================
   RENDER Y NAVEGACIÓN
   ========================================================= */

let rutaActual = "resumen";

function render() {
  const ruta = (location.hash || "#resumen").slice(1);
  rutaActual = VISTAS[ruta] ? ruta : "resumen";
  const v = VISTAS[rutaActual];
  document.title = v.titulo + " · Finanzas | Cali Añez";
  $$(".fz-tabs a").forEach((a) => a.setAttribute("aria-current", a.getAttribute("href") === "#" + rutaActual ? "page" : "false"));
  contenedor.innerHTML = v.marco();
  refrescar();
  pintarSelectorMoneda();
}

function refrescar(zona) {
  if (zona === "det") { const d = $("#fz-res-det"); if (d) d.innerHTML = VISTAS.reportes.detalle(); return; }
  const res = $("#fz-res");
  if (res) res.innerHTML = VISTAS[rutaActual].resultados();
}

function pintarSelectorMoneda() {
  const sel = $("#fz-moneda");
  const tc = doc().ajustes.tipoCambio;
  const v = vista();
  sel.innerHTML = [
    ["BOB", "Bolivianos (Bs)"], ["USD", "Dólares (US$)"],
    ["CONS_BOB", "Todo en Bs (tipo de cambio manual)"], ["CONS_USD", "Todo en US$ (tipo de cambio manual)"],
  ].map(([k, t]) => `<option value="${k}"${k === v.clave ? " selected" : ""}${k.startsWith("CONS") && !tc ? " disabled" : ""}>${t}</option>`).join("");
  $("#fz-moneda-ayuda").textContent = v.consolidar
    ? "1 US$ = Bs " + String(tc.bobPorUsd).replace(".", ",") + " (manual, " + C.formatoFecha(tc.fecha) + ")"
    : tc ? "Solo se suman montos en " + v.moneda : "Sin conversión: define un tipo de cambio en Ajustes para consolidar";
}

/* =========================================================
   PANEL (formularios) Y CONFIRMACIONES
   ========================================================= */

const panel = $("#fz-panel");
let focoPrevio = null;

function abrirPanel(titulo, html, alEnviar, alMontar) {
  focoPrevio = document.activeElement;
  $("#fz-panel-titulo").textContent = titulo;
  const cuerpo = $("#fz-panel-cuerpo");
  cuerpo.innerHTML = html;
  const form = cuerpo.querySelector("form");
  if (form && alEnviar) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      limpiarErrores(form);
      const boton = form.querySelector('[type="submit"]');
      boton.disabled = true;
      try {
        const errores = await alEnviar(new FormData(form), form);
        if (errores && Object.keys(errores).length) mostrarErrores(form, errores);
        else cerrarPanel();
      } catch (err) { avisoError(err); }
      finally { boton.disabled = false; }
    });
  }
  if (alMontar) alMontar(cuerpo);
  if (!panel.open) panel.showModal();
  document.body.classList.add("fz-modal-abierto");
  (cuerpo.querySelector("input:not([type=hidden]):not([type=radio]), select, textarea, button") || cuerpo).focus();
}
function cerrarPanel() {
  if (panel.open) panel.close();
}
panel.addEventListener("close", () => {
  document.body.classList.remove("fz-modal-abierto");
  if (focoPrevio && document.contains(focoPrevio)) focoPrevio.focus({ preventScroll: true });
});
panel.addEventListener("click", (e) => {
  if (e.target === panel || e.target.closest("[data-cerrar]")) cerrarPanel();
});

function limpiarErrores(form) {
  $$("[data-error]", form).forEach((el) => (el.textContent = ""));
  $$("[aria-invalid]", form).forEach((el) => el.removeAttribute("aria-invalid"));
}
function mostrarErrores(form, errores) {
  let primero = null;
  for (const [campo, msg] of Object.entries(errores)) {
    const el = form.querySelector(`[data-error="${campo}"]`);
    if (el) el.textContent = msg; else toast(msg);
    const entrada = form.querySelector(`[name="${campo}"]`);
    if (entrada) { entrada.setAttribute("aria-invalid", "true"); primero = primero || entrada; }
  }
  (primero || form).focus();
}

const dlgConfirmar = $("#fz-confirmar");
function confirmar(texto, etiqueta = "Eliminar") {
  $("#fz-confirmar-texto").textContent = texto;
  dlgConfirmar.querySelector('[value="si"]').textContent = etiqueta;
  dlgConfirmar.showModal();
  dlgConfirmar.querySelector('[value="no"]').focus();
  return new Promise((ok) => {
    const fin = (r) => { dlgConfirmar.close(); dlgConfirmar.removeEventListener("click", clic); dlgConfirmar.removeEventListener("cancel", cancelar); ok(r); };
    const clic = (e) => { const b = e.target.closest("button"); if (b) fin(b.value === "si"); else if (e.target === dlgConfirmar) fin(false); };
    const cancelar = () => fin(false);
    dlgConfirmar.addEventListener("click", clic);
    dlgConfirmar.addEventListener("cancel", cancelar);
  });
}

let temporizador;
function toast(texto) {
  const t = $("#fz-toast");
  t.textContent = texto;
  t.classList.add("visible");
  clearTimeout(temporizador);
  temporizador = setTimeout(() => t.classList.remove("visible"), 3200);
}
function avisoError(err) {
  console.error(err);
  const quota = err && (err.name === "QuotaExceededError" || /quota/i.test(err.message));
  const alerta = $("#fz-alerta");
  alerta.textContent = quota
    ? "No se pudo guardar: el almacenamiento del navegador está lleno. Descarga una copia de seguridad desde Ajustes."
    : "No se pudo guardar el cambio (" + (err?.message || "error desconocido") + "). Tus datos anteriores siguen intactos.";
  alerta.hidden = false;
}

/* ---------------- Campos de formulario ---------------- */

function campo({ nombre, etiqueta, tipo = "text", valor = "", req = false, ayuda = "", attrs = "", clase = "", opciones: ops = "" }) {
  const id = "c-" + nombre;
  const control = tipo === "select" ? `<select id="${id}" name="${nombre}" ${req ? "required" : ""} ${attrs}>${ops}</select>`
    : tipo === "textarea" ? `<textarea id="${id}" name="${nombre}" rows="2" ${attrs}>${esc(valor)}</textarea>`
    : `<input id="${id}" name="${nombre}" type="${tipo}" value="${esc(valor)}" ${req ? "required" : ""} ${attrs} />`;
  return `<label class="fz-campo ${clase}" for="${id}"><span>${esc(etiqueta)}${req ? ' <i aria-hidden="true">*</i>' : ""}</span>${control}
    ${ayuda ? `<small class="fz-ayuda">${ayuda}</small>` : ""}<small class="fz-error" data-error="${nombre}" aria-live="polite"></small></label>`;
}
const campoMonto = (nombre, etiqueta, cent, extra = {}) =>
  campo({ nombre, etiqueta, valor: C.montoParaCampo(cent), req: true, attrs: 'inputmode="decimal" autocomplete="off" placeholder="0,00"', ...extra });
const listaClientes = () => `<datalist id="fz-clientes">${doc().clientes.map((c) => `<option value="${esc(c.nombre)}"></option>`).join("")}</datalist>`;
const texto = (fd, k) => String(fd.get(k) ?? "").trim();

/** Devuelve el id del cliente con ese nombre, creándolo dentro de la transacción si no existe. */
function resolverCliente(copia, util, nombre) {
  if (!nombre) return null;
  const existente = M.buscarCliente(copia, nombre);
  if (existente) return existente.id;
  return util.guardar("clientes", { id: M.nuevoId("cli"), nombre, contacto: "", notas: "" }).id;
}

/* ---------------- Formulario de movimiento ---------------- */

function formMovimiento(original = null, prefill = {}) {
  const m = { tipo: "ingreso", moneda: vista().moneda, fecha: hoy(), estado: "pagado", ...prefill, ...(original || {}) };
  const cobroBloqueado = prefill.cobroId && !original;
  const cobrosAbiertos = cobrosConEstado().filter((x) => x.e.saldoCent > 0 || x.c.id === m.cobroId);
  const rec = m.recurrenteId && doc().recurrentes.find((r) => r.id === m.recurrenteId);
  const html = `
  <form class="fz-form" novalidate>
    ${rec && prefill.avanzar ? `<p class="fz-nota fz-nota-destacada">Registras el pago de <strong>${esc(rec.nombre)}</strong>. Al guardar, su próximo cobro pasará al ${C.formatoFecha(C.avanzarFecha(rec.proximoCobro, rec.frecuencia, rec.diaAncla))}.</p>` : ""}
    ${cobroBloqueado ? `<p class="fz-nota fz-nota-destacada">Este pago se guarda como <strong>un único ingreso</strong> vinculado al cobro: aparece en Movimientos y descuenta el saldo del cliente, sin contarse dos veces.</p>` : ""}
    <fieldset class="fz-segmento" ${cobroBloqueado || rec ? "disabled" : ""}>
      <legend class="visualmente-oculto">Tipo</legend>
      ${Object.entries(M.TIPOS).map(([k, t]) => `<label><input type="radio" name="tipo" value="${k}" ${m.tipo === k ? "checked" : ""} /><span>${t}</span></label>`).join("")}
    </fieldset>
    <div class="fz-campos">
      ${campo({ nombre: "descripcion", etiqueta: "Descripción", valor: m.descripcion || "", req: true, clase: "fz-c-ancho", attrs: 'maxlength="140" autocomplete="off"' })}
      ${campoMonto("monto", "Monto", m.montoCent)}
      ${campo({ nombre: "moneda", etiqueta: "Moneda", tipo: "select", req: true, opciones: opciones({ BOB: "BOB · Bolivianos", USD: "USD · Dólares" }, m.moneda) })}
      ${campo({ nombre: "categoriaId", etiqueta: "Categoría", tipo: "select", req: true, opciones: opcionesCategorias(m.tipo, m.categoriaId, "Elige…") })}
      ${campo({ nombre: "fecha", etiqueta: "Fecha", tipo: "date", valor: m.fecha, req: true })}
      ${campo({ nombre: "estado", etiqueta: "Estado", tipo: "select", req: true, opciones: opciones(M.ESTADOS_MOV, m.estado) })}
      ${campo({ nombre: "metodo", etiqueta: "Método de pago", tipo: "select", opciones: opciones(M.METODOS, m.metodo, "—") })}
      ${campo({ nombre: "cliente", etiqueta: "Cliente (opcional)", valor: cliNombre(m.clienteId) || prefill.clienteNombre || "", attrs: 'list="fz-clientes" autocomplete="off"' })}
      ${campo({ nombre: "proyecto", etiqueta: "Proyecto (opcional)", valor: m.proyecto || "", attrs: 'autocomplete="off"' })}
      <div class="fz-c-ancho" data-solo-ingreso ${m.tipo !== "ingreso" ? "hidden" : ""}>
        ${campo({ nombre: "cobroId", etiqueta: "Pago de un cobro (opcional)", tipo: "select", attrs: cobroBloqueado ? "disabled" : "",
          ayuda: "Vincúlalo si este ingreso es un pago de un cliente registrado en Cobros: así descuenta su saldo una sola vez.",
          opciones: opciones(cobrosAbiertos.map((x) => [x.c.id, `${x.cliente} — ${x.c.proyecto} (saldo ${fm(x.e.saldoCent, x.c.moneda)})`]), m.cobroId, "No es pago de un cobro") })}
      </div>
      ${campo({ nombre: "notas", etiqueta: "Notas", tipo: "textarea", valor: m.notas || "", clase: "fz-c-ancho", attrs: 'maxlength="500"' })}
    </div>
    ${listaClientes()}
    <div class="fz-acciones"><button type="button" class="boton boton-cristal" data-cerrar>Cancelar</button>
      <button type="submit" class="boton boton-primario">${original ? "Guardar cambios" : "Registrar"}</button></div>
  </form>`;

  abrirPanel(original ? "Editar movimiento" : prefill.cobroId ? "Registrar pago de cliente" : rec ? "Registrar pago recurrente" : "Nuevo movimiento", html, async (fd) => {
    const tipo = cobroBloqueado ? "ingreso" : rec ? "gasto" : fd.get("tipo");
    const cobroId = cobroBloqueado ? prefill.cobroId : tipo === "ingreso" ? fd.get("cobroId") || null : null;
    const reg = {
      id: original?.id || M.nuevoId("mov"), creado: original?.creado,
      tipo, descripcion: texto(fd, "descripcion"), montoCent: M.parsearMonto(fd.get("monto")),
      moneda: fd.get("moneda"), categoriaId: fd.get("categoriaId"), fecha: fd.get("fecha"), estado: fd.get("estado"),
      metodo: fd.get("metodo") || "", proyecto: texto(fd, "proyecto"), notas: texto(fd, "notas"),
      cobroId, recurrenteId: m.recurrenteId || null,
    };
    const errores = M.validarMovimiento(reg, doc());
    if (Object.keys(errores).length) return errores;
    await repo.transaccion((copia, util) => {
      reg.clienteId = resolverCliente(copia, util, texto(fd, "cliente"));
      if (!reg.clienteId && cobroId) reg.clienteId = copia.cobros.find((c) => c.id === cobroId)?.clienteId || null;
      util.guardar("movimientos", reg);
      if (rec && prefill.avanzar && !original) {
        const r = copia.recurrentes.find((x) => x.id === rec.id);
        util.guardar("recurrentes", { ...r, proximoCobro: C.avanzarFecha(r.proximoCobro, r.frecuencia, r.diaAncla) });
      }
    });
    toast(original ? "Movimiento actualizado" : "Movimiento registrado");
  }, (cuerpo) => {
    const form = cuerpo.querySelector("form");
    // Al cambiar el tipo se ajustan categorías y el vínculo con cobros
    form.addEventListener("change", (e) => {
      if (e.target.name === "tipo") {
        form.categoriaId.innerHTML = opcionesCategorias(e.target.value, "", "Elige…");
        form.querySelector("[data-solo-ingreso]").hidden = e.target.value !== "ingreso";
      }
      if (e.target.name === "cobroId" && e.target.value) {
        const c = cobroDe(e.target.value);
        form.moneda.value = c.moneda;
        if (!form.cliente.value) form.cliente.value = cliNombre(c.clienteId);
        if (!form.proyecto.value) form.proyecto.value = c.proyecto;
        if (!form.categoriaId.value) form.categoriaId.value = c.categoriaId;
      }
    });
    if (cobroBloqueado) form.moneda.setAttribute("disabled", "");
  });
  // FormData ignora los campos deshabilitados: se reponen con su valor
  const form = $("#fz-panel-cuerpo form");
  form.addEventListener("formdata", (e) => {
    if (form.moneda.disabled) e.formData.set("moneda", form.moneda.value);
  });
}

/* ---------------- Formulario de cobro ---------------- */

function formCobro(original = null) {
  const c = { moneda: vista().moneda, fechaContrato: hoy(), categoriaId: categoriasDe("ingreso")[0]?.id, ...(original || {}) };
  const est = original ? C.estadoCobro(original, doc().movimientos) : { pagadoCent: 0, pagos: [] };
  const html = `
  <form class="fz-form" novalidate>
    <div class="fz-campos">
      ${campo({ nombre: "cliente", etiqueta: "Cliente", valor: cliNombre(c.clienteId), req: true, attrs: 'list="fz-clientes" autocomplete="off"', ayuda: "Elige uno existente o escribe uno nuevo." })}
      ${campo({ nombre: "proyecto", etiqueta: "Proyecto o paquete", valor: c.proyecto || "", req: true, attrs: 'maxlength="120" autocomplete="off"' })}
      ${campoMonto("total", "Monto total contratado", c.totalCent, est.pagadoCent ? { ayuda: "Ya pagado: " + fm(est.pagadoCent, c.moneda) } : {})}
      ${campo({ nombre: "moneda", etiqueta: "Moneda", tipo: "select", req: true, opciones: opciones({ BOB: "BOB · Bolivianos", USD: "USD · Dólares" }, c.moneda), attrs: est.pagos.length ? "disabled" : "",
        ayuda: est.pagos.length ? "No se puede cambiar: ya tiene pagos registrados." : "" })}
      ${campo({ nombre: "categoriaId", etiqueta: "Categoría de ingreso", tipo: "select", req: true, opciones: opcionesCategorias("ingreso", c.categoriaId) })}
      ${campo({ nombre: "fechaContrato", etiqueta: "Fecha de contratación", tipo: "date", valor: c.fechaContrato, req: true })}
      ${campo({ nombre: "fechaLimite", etiqueta: "Fecha límite de pago", tipo: "date", valor: c.fechaLimite || "", req: true })}
      ${campo({ nombre: "notas", etiqueta: "Notas", tipo: "textarea", valor: c.notas || "", clase: "fz-c-ancho", attrs: 'maxlength="500"' })}
    </div>
    ${listaClientes()}
    <p class="fz-nota">El monto contratado no se cuenta como ingreso: solo suman los pagos que registres.</p>
    <div class="fz-acciones"><button type="button" class="boton boton-cristal" data-cerrar>Cancelar</button>
      <button type="submit" class="boton boton-primario">${original ? "Guardar cambios" : "Crear cobro"}</button></div>
  </form>`;
  abrirPanel(original ? "Editar cobro" : "Nuevo cobro", html, async (fd, form) => {
    const reg = {
      ...(original || {}), id: original?.id || M.nuevoId("cob"),
      clienteNombre: texto(fd, "cliente"), proyecto: texto(fd, "proyecto"), totalCent: M.parsearMonto(fd.get("total")),
      moneda: form.moneda.disabled ? original.moneda : fd.get("moneda"), categoriaId: fd.get("categoriaId"),
      fechaContrato: fd.get("fechaContrato"), fechaLimite: fd.get("fechaLimite"), notas: texto(fd, "notas"),
    };
    const errores = M.validarCobro(reg, doc(), est.pagadoCent);
    if (Object.keys(errores).length) return errores;
    let id;
    await repo.transaccion((copia, util) => {
      const { clienteNombre, ...limpio } = reg;
      limpio.clienteId = resolverCliente(copia, util, clienteNombre);
      id = util.guardar("cobros", limpio).id;
    });
    toast(original ? "Cobro actualizado" : "Cobro creado");
    if (!original) setTimeout(() => verCobro(id), 0);
  });
}

function verCobro(id) {
  const c = cobroDe(id);
  if (!c) return;
  const e = C.estadoCobro(c, doc().movimientos);
  const pendientes = doc().movimientos.filter((m) => m.cobroId === id && m.estado !== "pagado");
  const candidatos = doc().movimientos.filter((m) => m.tipo === "ingreso" && !m.cobroId && m.estado !== "cancelado" && m.moneda === c.moneda);
  const html = `
    <div class="fz-detalle">
      <div class="fz-detalle-cab">
        <div><p class="fz-sub">${esc(c.proyecto)}</p>${chip(e.estado, M.ESTADOS_COBRO[e.estado])}</div>
        <p class="fz-detalle-saldo"><small>Saldo pendiente</small>${fm(e.saldoCent, c.moneda)}</p>
      </div>
      <div class="fz-progreso fz-progreso-grande" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(e.pct)}" aria-label="Pagado ${Math.round(e.pct)} %"><span style="width:${e.pct.toFixed(1)}%"></span></div>
      <dl class="fz-datos-lista">
        <div><dt>Contratado</dt><dd>${fm(c.totalCent, c.moneda)}</dd></div>
        <div><dt>Pagado</dt><dd>${fm(e.pagadoCent, c.moneda)} (${Math.round(e.pct)} %)</dd></div>
        ${e.excedenteCent ? `<div><dt>Pagado de más</dt><dd>${fm(e.excedenteCent, c.moneda)}</dd></div>` : ""}
        <div><dt>Contratación</dt><dd>${C.formatoFecha(c.fechaContrato)}</dd></div>
        <div><dt>Fecha límite</dt><dd>${C.formatoFecha(c.fechaLimite)}</dd></div>
        <div><dt>Categoría</dt><dd>${esc(catNombre(c.categoriaId))}</dd></div>
      </dl>
      ${c.notas ? `<p class="fz-nota">${esc(c.notas)}</p>` : ""}
      <h3 class="fz-h3">Historial de pagos</h3>
      ${e.pagos.length || pendientes.length ? `<ul class="fz-lista" role="list">${[...e.pagos, ...pendientes].map((m) => `<li class="fz-item">
        <span class="fz-item-fecha">${C.formatoFecha(m.fecha)}</span>
        <span class="fz-item-texto"><strong>${esc(m.descripcion)}</strong><small>${esc(m.metodo || "Sin método")}${m.estado !== "pagado" ? " · " + M.ESTADOS_MOV[m.estado] + " (no suma)" : ""}</small></span>
        <span class="fz-item-monto">${fm(m.montoCent, m.moneda)}</span>
        <button class="fz-boton-tabla" data-accion="editar-mov" data-id="${m.id}">Editar</button>
        <button class="fz-boton-tabla fz-peligro" data-accion="eliminar-mov" data-id="${m.id}">Eliminar</button></li>`).join("")}</ul>`
        : `<p class="fz-nota">Aún no hay pagos registrados.</p>`}
      ${candidatos.length && e.saldoCent > 0 ? `
      <form class="fz-form-linea fz-vincular" data-form="vincular" data-cobro="${id}" novalidate>
        <label class="fz-campo"><span>¿Ya registraste este pago como ingreso? Vincúlalo para no duplicarlo</span>
          <select name="movimientoId">${opciones(candidatos.map((m) => [m.id, `${C.formatoFecha(m.fecha)} · ${m.descripcion} · ${fm(m.montoCent, m.moneda)}`]), "", "Elige un ingreso…")}</select></label>
        <button class="boton boton-cristal" type="submit">Vincular</button>
      </form>` : ""}
      <div class="fz-acciones">
        <button class="boton boton-cristal fz-peligro-texto" data-accion="eliminar-cobro" data-id="${id}">Eliminar</button>
        <button class="boton boton-cristal" data-accion="editar-cobro" data-id="${id}">Editar</button>
        ${e.saldoCent > 0 ? `<button class="boton boton-primario" data-accion="pago-cobro" data-id="${id}">Registrar pago</button>` : ""}
      </div>
    </div>`;
  abrirPanel(cliNombre(c.clienteId) || "Cobro", html);
}

function registrarPagoCobro(id) {
  const c = cobroDe(id);
  const e = C.estadoCobro(c, doc().movimientos);
  formMovimiento(null, {
    tipo: "ingreso", cobroId: id, moneda: c.moneda, montoCent: e.saldoCent, categoriaId: c.categoriaId, clienteId: c.clienteId,
    proyecto: c.proyecto, descripcion: (e.pagos.length ? "Pago " + (e.pagos.length + 1) : "Pago") + " — " + c.proyecto, estado: "pagado",
  });
}

/* ---------------- Formulario de recurrente ---------------- */

function formRecurrente(original = null) {
  const r = { moneda: vista().moneda, frecuencia: "mensual", estado: "activo", proximoCobro: hoy(), categoriaId: categoriasDe("gasto")[0]?.id, ...(original || {}) };
  const html = `
  <form class="fz-form" novalidate>
    <div class="fz-campos">
      ${campo({ nombre: "nombre", etiqueta: "Nombre del servicio", valor: r.nombre || "", req: true, clase: "fz-c-ancho", attrs: 'maxlength="80" autocomplete="off" placeholder="Ej.: software de edición, almacenamiento…"' })}
      ${campo({ nombre: "categoriaId", etiqueta: "Categoría", tipo: "select", req: true, opciones: opcionesCategorias("gasto", r.categoriaId) })}
      ${campoMonto("monto", "Monto por cobro", r.montoCent)}
      ${campo({ nombre: "moneda", etiqueta: "Moneda", tipo: "select", req: true, opciones: opciones({ BOB: "BOB · Bolivianos", USD: "USD · Dólares" }, r.moneda) })}
      ${campo({ nombre: "frecuencia", etiqueta: "Frecuencia", tipo: "select", req: true, opciones: opciones(M.FRECUENCIAS, r.frecuencia) })}
      ${campo({ nombre: "proximoCobro", etiqueta: "Fecha del próximo cobro", tipo: "date", valor: r.proximoCobro, req: true })}
      ${campo({ nombre: "estado", etiqueta: "Estado", tipo: "select", req: true, opciones: opciones(M.ESTADOS_REC, r.estado) })}
      ${campo({ nombre: "metodo", etiqueta: "Método de pago", tipo: "select", opciones: opciones(M.METODOS, r.metodo, "—") })}
      ${campo({ nombre: "notas", etiqueta: "Notas", tipo: "textarea", valor: r.notas || "", clase: "fz-c-ancho", attrs: 'maxlength="500"' })}
    </div>
    <p class="fz-nota">Genera previsiones de pago. No se registra como gasto hasta que confirmas cada pago con «Registrar pago».</p>
    <div class="fz-acciones"><button type="button" class="boton boton-cristal" data-cerrar>Cancelar</button>
      <button type="submit" class="boton boton-primario">${original ? "Guardar cambios" : "Añadir"}</button></div>
  </form>`;
  abrirPanel(original ? "Editar costo recurrente" : "Nuevo costo recurrente", html, async (fd) => {
    const proximo = fd.get("proximoCobro");
    const reg = {
      ...(original || {}), id: original?.id || M.nuevoId("rec"), nombre: texto(fd, "nombre"), categoriaId: fd.get("categoriaId"),
      montoCent: M.parsearMonto(fd.get("monto")), moneda: fd.get("moneda"), frecuencia: fd.get("frecuencia"), proximoCobro: proximo,
      estado: fd.get("estado"), metodo: fd.get("metodo") || "", notas: texto(fd, "notas"),
      diaAncla: !original || original.proximoCobro !== proximo ? Number(String(proximo).slice(8)) || null : original.diaAncla,
    };
    const errores = M.validarRecurrente(reg, doc());
    if (Object.keys(errores).length) return errores;
    await repo.transaccion((_, util) => util.guardar("recurrentes", reg));
    toast(original ? "Costo recurrente actualizado" : "Costo recurrente añadido");
  });
}

/* ---------------- Formulario de presupuesto ---------------- */

function formPresupuesto(original = null, base = null) {
  const p = { mes: ui.presupuestos.mes, moneda: vista().moneda, limitesCategoria: {}, ...(base || {}), ...(original || {}) };
  const html = `
  <form class="fz-form" novalidate>
    <div class="fz-campos">
      ${campo({ nombre: "mes", etiqueta: "Mes", tipo: "month", valor: p.mes, req: true })}
      ${campo({ nombre: "moneda", etiqueta: "Moneda", tipo: "select", req: true, opciones: opciones({ BOB: "BOB · Bolivianos", USD: "USD · Dólares" }, p.moneda) })}
      ${campoMonto("limite", "Límite total de gastos", p.limiteCent, { clase: "fz-c-ancho" })}
    </div>
    <fieldset class="fz-grupo">
      <legend>Límites por categoría <small>(opcional)</small></legend>
      <div class="fz-campos fz-campos-3">
        ${categoriasDe("gasto").map((c) => `<label class="fz-campo"><span>${esc(c.nombre)}</span>
          <input name="cat_${c.id}" inputmode="decimal" autocomplete="off" placeholder="Sin límite" value="${C.montoParaCampo(p.limitesCategoria[c.id])}" />
          <small class="fz-error" data-error="cat_${c.id}"></small></label>`).join("")}
      </div>
    </fieldset>
    ${campo({ nombre: "notas", etiqueta: "Notas", tipo: "textarea", valor: p.notas || "", attrs: 'maxlength="300"' })}
    <div class="fz-acciones"><button type="button" class="boton boton-cristal" data-cerrar>Cancelar</button>
      <button type="submit" class="boton boton-primario">${original ? "Guardar cambios" : "Crear presupuesto"}</button></div>
  </form>`;
  abrirPanel(original ? "Editar presupuesto" : "Nuevo presupuesto", html, async (fd) => {
    const limites = {};
    const errCat = {};
    for (const c of categoriasDe("gasto")) {
      const v = texto(fd, "cat_" + c.id);
      if (!v) continue;
      const cent = M.parsearMonto(v);
      if (!Number.isInteger(cent) || cent <= 0) errCat["cat_" + c.id] = "Monto no válido.";
      else limites[c.id] = cent;
    }
    const reg = { ...(original || {}), id: original?.id || M.nuevoId("pre"), mes: fd.get("mes"), moneda: fd.get("moneda"),
      limiteCent: M.parsearMonto(fd.get("limite")), limitesCategoria: limites, notas: texto(fd, "notas") };
    const errores = { ...M.validarPresupuesto(reg, doc()), ...errCat };
    if (Object.keys(errores).length) return errores;
    await repo.transaccion((_, util) => util.guardar("presupuestos", reg));
    ui.presupuestos.mes = reg.mes;
    const suma = Object.values(limites).reduce((s, x) => s + x, 0);
    toast(suma > reg.limiteCent ? "Guardado. Ojo: los límites por categoría suman más que el total." : "Presupuesto guardado");
  });
}

/* =========================================================
   ACCIONES
   ========================================================= */

const ACCIONES = {
  "nuevo-mov": () => formMovimiento(),
  "editar-mov": (id) => { const m = doc().movimientos.find((x) => x.id === id); if (m) formMovimiento(m); },
  async "eliminar-mov"(id) {
    const m = doc().movimientos.find((x) => x.id === id);
    if (!m) return;
    const c = m.cobroId && cobroDe(m.cobroId);
    const ok = await confirmar(`¿Eliminar «${m.descripcion}» (${C.formatoMonto(m.montoCent, m.moneda)})?` + (c ? ` Es un pago del cobro «${c.proyecto}»: su saldo pendiente volverá a aumentar.` : "") + " No se puede deshacer.");
    if (!ok) return;
    await repo.transaccion((_, util) => util.eliminar("movimientos", id));
    toast("Movimiento eliminado");
    if (c && panel.open) verCobro(c.id);
  },
  "nuevo-cobro": () => formCobro(),
  "ver-cobro": (id) => verCobro(id),
  "editar-cobro": (id) => formCobro(cobroDe(id)),
  "pago-cobro": (id) => registrarPagoCobro(id),
  async "eliminar-cobro"(id) {
    const c = cobroDe(id);
    const n = doc().movimientos.filter((m) => m.cobroId === id).length;
    const ok = await confirmar(`¿Eliminar el cobro «${c.proyecto}»?` + (n ? ` Sus ${n} pagos se conservan como ingresos (ya los recibiste), pero dejarán de estar vinculados.` : "") + " No se puede deshacer.");
    if (!ok) return;
    await repo.transaccion((copia, util) => {
      copia.movimientos.filter((m) => m.cobroId === id).forEach((m) => util.guardar("movimientos", { ...m, cobroId: null }));
      util.eliminar("cobros", id);
    });
    cerrarPanel();
    toast("Cobro eliminado");
  },
  "nuevo-recurrente": () => formRecurrente(),
  "editar-recurrente": (id) => formRecurrente(doc().recurrentes.find((r) => r.id === id)),
  "pago-recurrente": (id) => {
    const r = doc().recurrentes.find((x) => x.id === id);
    formMovimiento(null, { tipo: "gasto", recurrenteId: id, avanzar: true, descripcion: r.nombre, montoCent: r.montoCent, moneda: r.moneda,
      categoriaId: r.categoriaId, fecha: hoy(), estado: "pagado", metodo: r.metodo, notas: "" });
  },
  async "eliminar-recurrente"(id) {
    const r = doc().recurrentes.find((x) => x.id === id);
    if (!(await confirmar(`¿Eliminar «${r.nombre}»? Los pagos que ya registraste se conservan como gastos.`))) return;
    await repo.transaccion((copia, util) => {
      copia.movimientos.filter((m) => m.recurrenteId === id).forEach((m) => util.guardar("movimientos", { ...m, recurrenteId: null }));
      util.eliminar("recurrentes", id);
    });
    toast("Costo recurrente eliminado");
  },
  "nuevo-presupuesto": () => formPresupuesto(),
  "editar-presupuesto": (id) => formPresupuesto(doc().presupuestos.find((p) => p.id === id)),
  "copiar-presupuesto": () => {
    const base = doc().presupuestos.find((p) => p.mes === C.sumarMeses(ui.presupuestos.mes, -1));
    if (base) formPresupuesto(null, { moneda: base.moneda, limiteCent: base.limiteCent, limitesCategoria: { ...base.limitesCategoria }, notas: base.notas, mes: ui.presupuestos.mes });
  },
  async "eliminar-presupuesto"(id) {
    const p = doc().presupuestos.find((x) => x.id === id);
    if (!(await confirmar(`¿Eliminar el presupuesto de ${C.nombreMes(p.mes)} (${p.moneda})? Tus gastos no cambian.`))) return;
    await repo.transaccion((_, util) => util.eliminar("presupuestos", id));
    toast("Presupuesto eliminado");
  },
  "ir-mes-presupuesto": (_, b) => { ui.presupuestos.mes = b.dataset.mes; render(); scrollTo({ top: 0, behavior: "smooth" }); },
  "editar-categoria": (id) => {
    const c = doc().categorias.find((x) => x.id === id);
    abrirPanel("Editar categoría", `<form class="fz-form" novalidate>
      ${campo({ nombre: "nombre", etiqueta: "Nombre", valor: c.nombre, req: true, attrs: 'maxlength="60"' })}
      <p class="fz-nota">Tipo: ${M.TIPOS[c.tipo]}. Los registros que la usan se actualizan solos.</p>
      <div class="fz-acciones"><button type="button" class="boton boton-cristal" data-cerrar>Cancelar</button><button type="submit" class="boton boton-primario">Guardar</button></div></form>`,
    async (fd) => {
      const reg = { ...c, nombre: texto(fd, "nombre") };
      const err = M.validarCategoria(reg, doc());
      if (Object.keys(err).length) return err;
      await repo.transaccion((_, util) => util.guardar("categorias", reg));
      toast("Categoría actualizada");
    });
  },
  async "eliminar-categoria"(id) {
    const c = doc().categorias.find((x) => x.id === id);
    const enUso = doc().movimientos.some((m) => m.categoriaId === id) || doc().recurrentes.some((r) => r.categoriaId === id) || doc().cobros.some((x) => x.categoriaId === id)
      || doc().presupuestos.some((p) => p.limitesCategoria?.[id]);
    const otras = categoriasDe(c.tipo).filter((x) => x.id !== id);
    if (!otras.length) return toast("Debe quedar al menos una categoría de " + M.TIPOS[c.tipo].toLowerCase() + ".");
    if (!enUso) {
      if (!(await confirmar(`¿Eliminar la categoría «${c.nombre}»?`))) return;
      await repo.transaccion((_, util) => util.eliminar("categorias", id));
      return toast("Categoría eliminada");
    }
    abrirPanel("Eliminar categoría", `<form class="fz-form" novalidate>
      <p>La categoría <strong>${esc(c.nombre)}</strong> está en uso. Elige a cuál mover sus registros (movimientos, cobros, recurrentes y límites de presupuesto) antes de eliminarla.</p>
      ${campo({ nombre: "destino", etiqueta: "Mover a", tipo: "select", req: true, opciones: opciones(otras.map((x) => [x.id, x.nombre])) })}
      <div class="fz-acciones"><button type="button" class="boton boton-cristal" data-cerrar>Cancelar</button><button type="submit" class="boton boton-peligro">Mover y eliminar</button></div></form>`,
    async (fd) => {
      const destino = fd.get("destino");
      await repo.transaccion((copia, util) => {
        for (const col of ["movimientos", "recurrentes", "cobros"]) {
          copia[col].filter((x) => x.categoriaId === id).forEach((x) => util.guardar(col, { ...x, categoriaId: destino }));
        }
        copia.presupuestos.filter((p) => p.limitesCategoria?.[id]).forEach((p) => {
          const l = { ...p.limitesCategoria };
          l[destino] = (l[destino] || 0) + l[id];
          delete l[id];
          util.guardar("presupuestos", { ...p, limitesCategoria: l });
        });
        util.eliminar("categorias", id);
      });
      toast("Registros movidos y categoría eliminada");
    });
  },
  "editar-cliente": (id) => {
    const c = doc().clientes.find((x) => x.id === id);
    abrirPanel("Editar cliente", `<form class="fz-form" novalidate><div class="fz-campos">
      ${campo({ nombre: "nombre", etiqueta: "Nombre", valor: c.nombre, req: true, attrs: 'maxlength="80"' })}
      ${campo({ nombre: "contacto", etiqueta: "Contacto (teléfono o correo)", valor: c.contacto || "", attrs: 'maxlength="80"' })}
      ${campo({ nombre: "notas", etiqueta: "Notas", tipo: "textarea", valor: c.notas || "", clase: "fz-c-ancho", attrs: 'maxlength="300"' })}</div>
      <div class="fz-acciones"><button type="button" class="boton boton-cristal" data-cerrar>Cancelar</button><button type="submit" class="boton boton-primario">Guardar</button></div></form>`,
    async (fd) => {
      const nombre = texto(fd, "nombre");
      if (!nombre) return { nombre: "Escribe un nombre." };
      const dup = M.buscarCliente(doc(), nombre);
      if (dup && dup.id !== id) return { nombre: "Ya existe un cliente con ese nombre." };
      await repo.transaccion((_, util) => util.guardar("clientes", { ...c, nombre, contacto: texto(fd, "contacto"), notas: texto(fd, "notas") }));
      toast("Cliente actualizado");
    });
  },
  async "eliminar-cliente"(id) {
    const c = doc().clientes.find((x) => x.id === id);
    if (doc().cobros.some((x) => x.clienteId === id)) return toast("No se puede eliminar: tiene cobros registrados.");
    if (!(await confirmar(`¿Eliminar a «${c.nombre}»? Sus movimientos se conservan, sin cliente asignado.`))) return;
    await repo.transaccion((copia, util) => {
      copia.movimientos.filter((m) => m.clienteId === id).forEach((m) => util.guardar("movimientos", { ...m, clienteId: null }));
      util.eliminar("clientes", id);
    });
    toast("Cliente eliminado");
  },
  async "quitar-tc"() {
    await repo.transaccion((copia) => { copia.ajustes.tipoCambio = null; if (copia.ajustes.vista.startsWith("CONS")) copia.ajustes.vista = copia.ajustes.vista.slice(5); });
    toast("Tipo de cambio eliminado");
  },
  "exportar-json": async () => {
    if (await descargar("finanzas-cali-anez-" + hoy() + ".json", JSON.stringify(doc(), null, 2), "application/json")) toast("Copia descargada");
  },
  "csv-movimientos": () => exportarCSV(movimientosFiltrados(ui.movimientos), "movimientos"),
  "csv-reporte": () => exportarCSV(movimientosFiltrados(ui.reportes), "reporte-" + ui.reportes.desde + "_" + ui.reportes.hasta),
  imprimir: () => window.print(),
  ordenar: (_, b) => {
    const f = ui[b.dataset.zona];
    if (f.orden === b.dataset.campo) f.dir = f.dir === "asc" ? "desc" : "asc";
    else { f.orden = b.dataset.campo; f.dir = ["fecha", "monto", "total", "pagado", "saldo", "mensual"].includes(b.dataset.campo) ? "desc" : "asc"; }
    refrescar(b.dataset.zona === "reportes" ? "det" : undefined);
  },
  mes: (_, b) => { const f = ui[b.dataset.zona]; f.mes = C.sumarMeses(f.mes, Number(b.dataset.paso)); render(); },
  "mes-hoy": (_, b) => { ui[b.dataset.zona].mes = mesActual(); render(); },
  mas: () => { ui.movimientos.limite += 100; refrescar(); },
  limpiar: (_, b) => {
    const f = ui[b.dataset.zona];
    Object.assign(f, { texto: "", tipo: "", estado: "", categoriaId: "", moneda: "", ...(b.dataset.zona === "movimientos" ? { desde: "", hasta: "" } : {}) });
    render();
  },
};

async function exportarCSV(lista, nombre) {
  if (!lista.length) return toast("No hay movimientos para exportar con estos filtros.");
  const csv = C.aCSV([
    { titulo: "Fecha", valor: (m) => m.fecha },
    { titulo: "Tipo", valor: (m) => M.TIPOS[m.tipo] },
    { titulo: "Descripción", valor: (m) => m.descripcion },
    { titulo: "Categoría", valor: (m) => catNombre(m.categoriaId) },
    { titulo: "Monto", valor: (m) => C.montoCSV(m.montoCent) },
    { titulo: "Moneda", valor: (m) => m.moneda },
    { titulo: "Estado", valor: (m) => M.ESTADOS_MOV[m.estado] },
    { titulo: "Método de pago", valor: (m) => m.metodo },
    { titulo: "Cliente", valor: (m) => cliNombre(m.clienteId) },
    { titulo: "Proyecto", valor: (m) => m.proyecto },
    { titulo: "Cobro vinculado", valor: (m) => (m.cobroId ? cobroDe(m.cobroId)?.proyecto || "" : "") },
    { titulo: "Notas", valor: (m) => m.notas },
  ], lista);
  if (await descargar("finanzas-" + nombre + ".csv", csv, "text/csv;charset=utf-8")) toast(lista.length + " movimientos exportados");
}

/* ---------------- Delegación de eventos ---------------- */

document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-accion]");
  if (!b || !ACCIONES[b.dataset.accion]) return;
  e.preventDefault();
  try { await ACCIONES[b.dataset.accion](b.dataset.id, b); } catch (err) { avisoError(err); }
});

let esperaBusqueda;
document.addEventListener("input", (e) => {
  const el = e.target;
  if (!el.dataset.filtro) return;
  const f = ui[el.dataset.filtro];
  f[el.name] = el.value;
  if ("personalizar" in el.dataset) { f.preset = "pers"; const sel = $('[name="preset"]'); if (sel) sel.value = "pers"; }
  if (el.dataset.filtro === "movimientos") f.limite = 100;
  if ("redibujar" in el.dataset) { render(); return; }
  clearTimeout(esperaBusqueda);
  esperaBusqueda = setTimeout(() => refrescar(el.dataset.zona), el.type === "search" ? 160 : 0);
});

document.addEventListener("submit", async (e) => {
  const form = e.target.closest("[data-form]");
  if (!form) return;
  e.preventDefault();
  limpiarErrores(form);
  const fd = new FormData(form);
  try {
    if (form.dataset.form === "categoria") {
      const reg = { id: M.nuevoId("cat"), tipo: form.dataset.tipo, nombre: texto(fd, "nombre"), orden: 999 };
      const err = M.validarCategoria(reg, doc());
      if (Object.keys(err).length) return mostrarErrores(form, err);
      await repo.transaccion((_, util) => util.guardar("categorias", reg));
      toast("Categoría añadida");
    }
    if (form.dataset.form === "tipo-cambio") {
      const valor = Number(texto(fd, "tipoCambio").replace(",", "."));
      const err = M.validarTipoCambio(valor);
      if (Object.keys(err).length) return mostrarErrores(form, err);
      await repo.transaccion((copia) => { copia.ajustes.tipoCambio = { bobPorUsd: valor, fecha: fd.get("fecha") || hoy() }; });
      toast("Tipo de cambio guardado: ya puedes consolidar montos");
    }
    if (form.dataset.form === "vincular") {
      const movId = fd.get("movimientoId");
      if (!movId) return toast("Elige el ingreso que quieres vincular.");
      const cobroId = form.dataset.cobro;
      const c = cobroDe(cobroId);
      await repo.transaccion((copia, util) => {
        const m = copia.movimientos.find((x) => x.id === movId);
        util.guardar("movimientos", { ...m, cobroId, estado: "pagado", clienteId: m.clienteId || c.clienteId, proyecto: m.proyecto || c.proyecto });
      });
      toast("Ingreso vinculado: el saldo se actualizó sin duplicar el pago");
      verCobro(cobroId);
    }
  } catch (err) { avisoError(err); }
});

document.addEventListener("change", async (e) => {
  if (e.target.id === "fz-moneda") {
    const valor = e.target.value;
    await repo.transaccion((copia) => { copia.ajustes.vista = valor; }).catch(avisoError);
    return;
  }
  if (e.target.dataset.accionArchivo === "importar-json") {
    const archivo = e.target.files[0];
    e.target.value = "";
    if (!archivo) return;
    try {
      const datos = JSON.parse(await archivo.text());
      if (!datos || !Array.isArray(datos.movimientos) || !Array.isArray(datos.categorias)) throw new Error("El archivo no es una copia de Finanzas.");
      const ok = await confirmar(`Restaurar «${archivo.name}» (${datos.movimientos.length} movimientos)? Reemplazará todos los datos actuales de Finanzas. Descarga antes una copia si dudas.`, "Restaurar");
      if (!ok) return;
      await repo.reemplazar(datos);
      toast("Copia restaurada");
    } catch (err) { toast("No se pudo restaurar: " + err.message); }
  }
});

/* ---------------- Tooltip de gráficos ---------------- */

const tip = $("#fz-tip");
function mostrarTip(el) {
  tip.textContent = el.dataset.tip;
  tip.hidden = false;
  const r = el.getBoundingClientRect(), t = tip.getBoundingClientRect();
  const x = Math.min(Math.max(8, r.left + r.width / 2 - t.width / 2), innerWidth - t.width - 8);
  const y = r.top - t.height - 8 < 8 ? r.bottom + 8 : r.top - t.height - 8;
  tip.style.transform = `translate(${x}px, ${y}px)`;
}
document.addEventListener("pointerover", (e) => { const el = e.target.closest("[data-tip]"); if (el) mostrarTip(el); else tip.hidden = true; });
document.addEventListener("focusin", (e) => { const el = e.target.closest("[data-tip]"); if (el) mostrarTip(el); else tip.hidden = true; });
document.addEventListener("scroll", () => (tip.hidden = true), { passive: true });

/* ---------------- Inicio ---------------- */

window.addEventListener("hashchange", () => { cerrarPanel(); render(); contenedor.focus({ preventScroll: true }); scrollTo({ top: 0 }); });
repo.escuchar(() => {
  $("#fz-alerta").hidden = true;
  const enfocado = document.activeElement;
  // Tras guardar se redibuja la vista; el buscador conserva el foco
  if (enfocado && enfocado.dataset && enfocado.dataset.filtro) refrescar(); else render();
});

try {
  await repo.iniciar();
  render();
} catch (err) {
  contenedor.innerHTML = `<p class="fz-alerta">No se pudieron cargar tus finanzas (${esc(err.message)}). ${EN_CLAUDE ? "Revisa tu conexión y vuelve a abrir esta página." : "Abre Finanzas con doble clic en <strong>iniciar-finanzas.bat</strong> (o <code>npm run finanzas</code>) y deja abierta esa ventana."}</p>`;
}
