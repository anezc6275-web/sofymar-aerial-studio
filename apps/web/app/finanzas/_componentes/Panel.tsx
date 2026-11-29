"use client";

import {
  compararConAnterior,
  delMes,
  disponibleAcumulado,
  estadoPresupuesto,
  mayoresGastos,
  ordenarMovimientos,
  porCategoria,
  resumenMes,
  type Variacion,
} from "@/lib/finanzas/calculos";
import { formatearBs, porcentaje } from "@/lib/finanzas/dinero";
import { fechaCorta, nombreMes, sumarMeses } from "@/lib/finanzas/fechas";
import { useFinanzas } from "@/lib/finanzas/store";
import { FilaMovimiento } from "./Lista";
import { BarraProgreso, Punto, Vacio, useUI } from "./ui";

export function Panel({ mes, irA }: { mes: string; irA: (seccion: string) => void }) {
  const { datos } = useFinanzas();
  const { abrirMovimiento } = useUI();
  const r = resumenMes(datos, mes);
  const movsMes = delMes(datos.movimientos, mes);

  if (datos.movimientos.length === 0) {
    return (
      <div className="f-bienvenida">
        <div className="f-bienvenida-texto">
          <p className="f-sobretitulo">Tu dinero, tus reglas</p>
          <h2>Empieza a registrar tu dinero</h2>
          <p>
            Aquí no hay sueldos fijos ni presupuestos impuestos. Todo se calcula a partir de lo que tú
            anotes, y cada cifra se puede editar o eliminar cuando quieras.
          </p>
          <ol className="f-pasos">
            <li>
              <strong>Registra lo que recibes.</strong> Cada ingreso con su monto, fecha y categoría.
            </li>
            <li>
              <strong>Anota tus gastos.</strong> Pagados o pendientes; el calendario se llena solo.
            </li>
            <li>
              <strong>Si quieres,</strong> crea presupuestos y objetivos de ahorro a tu medida.
            </li>
          </ol>
          <div className="f-fila-botones">
            <button className="f-btn f-btn-primario" onClick={() => abrirMovimiento({ tipo: "ingreso" })}>
              Registrar un ingreso
            </button>
            <button className="f-btn" onClick={() => abrirMovimiento({ tipo: "gasto" })}>
              Registrar un gasto
            </button>
          </div>
        </div>
        <div className="f-bienvenida-arte" aria-hidden>
          <span className="f-circulo c1" />
          <span className="f-circulo c2" />
          <span className="f-circulo c3" />
          <strong>Bs 0,00</strong>
          <small>hasta que tú lo decidas</small>
        </div>
      </div>
    );
  }

  const acumulado = disponibleAcumulado(datos, mes);
  const cats = porCategoria(movsMes, datos.categorias, "gasto");
  const grandes = mayoresGastos(movsMes, 5);
  const comp = compararConAnterior(datos, mes);
  const pres = estadoPresupuesto(datos, mes);
  const recientes = ordenarMovimientos(movsMes).slice(0, 6);
  const usado = r.porcentajeGastado;

  return (
    <div className="f-seccion">
      <div className="f-tarjetas">
        <Tarjeta titulo="Ingresos" valor={r.ingresos} clase="ingreso" detalle={registros(contar(movsMes, "ingreso"))} />
        <Tarjeta titulo="Gastos" valor={r.gastos} clase="gasto" detalle={registros(contar(movsMes, "gasto"))} />
        <Tarjeta
          titulo="Balance"
          valor={r.balance}
          clase={r.balance < 0 ? "negativo" : "balance"}
          detalle="Ingresos − gastos"
          signo
        />
        <Tarjeta
          titulo="Dinero disponible"
          valor={r.disponible}
          clase={r.disponible < 0 ? "negativo" : "destacada"}
          detalle={`Acumulado a la fecha: ${formatearBs(acumulado)}`}
        />
        <Tarjeta
          titulo="Destinado al ahorro"
          valor={r.ahorroNeto}
          clase="ahorro"
          detalle={r.retiros > 0 ? `Aportes ${formatearBs(r.aportes)} · retiros ${formatearBs(r.retiros)}` : "Aportes del mes"}
        />
        <Tarjeta
          titulo="Gastos pendientes"
          valor={r.gastosPendientes}
          clase={r.cantidadPendientes > 0 ? "pendiente" : "neutra"}
          detalle={r.cantidadPendientes === 1 ? "1 por pagar" : `${r.cantidadPendientes} por pagar`}
        />
        <div className="f-tarjeta f-tarjeta-porcentaje">
          <span className="f-tarjeta-titulo">Gastado de tus ingresos</span>
          <strong className="f-tarjeta-valor">{usado === null ? "—" : porcentaje(usado)}</strong>
          <BarraProgreso valor={usado} excedido={usado !== null && usado > 1} etiqueta="Porcentaje gastado" />
          <small>
            {usado === null
              ? r.gastos > 0
                ? "Sin ingresos registrados este mes"
                : "Aún sin datos este mes"
              : usado > 1
                ? "Gastaste más de lo que ingresó"
                : `Te queda ${porcentaje(1 - usado)} sin gastar`}
          </small>
        </div>
      </div>

      {pres.excedidas.length > 0 && (
        <button className="f-alerta" onClick={() => irA("presupuesto")}>
          <span aria-hidden>!</span>
          <span>
            Superaste el presupuesto en {pres.excedidas.map((l) => l.nombre).join(", ")}. Ver presupuesto →
          </span>
        </button>
      )}

      {movsMes.length === 0 ? (
        <Vacio
          icono="◷"
          titulo={`Sin movimientos en ${nombreMes(mes)}`}
          texto="Tus otros meses siguen intactos. Registra algo de este mes para ver su resumen."
          accion={
            <button className="f-btn f-btn-primario" onClick={() => abrirMovimiento({ fecha: `${mes}-01` })}>
              Registrar movimiento
            </button>
          }
        />
      ) : (
        <>
          <h2 className="f-titulo-seccion">Resumen de {nombreMes(mes)}</h2>
          <div className="f-rejilla-2">
            <section className="f-panel">
              <h3>¿Cómo me fue?</h3>
              <dl className="f-resumen-lista">
                <div>
                  <dt>Gané</dt>
                  <dd className="f-monto-ingreso">{formatearBs(r.ingresos)}</dd>
                </div>
                <div>
                  <dt>Gasté</dt>
                  <dd className="f-monto-gasto">{formatearBs(r.gastos)}</dd>
                </div>
                <div>
                  <dt>Ahorré</dt>
                  <dd className="f-monto-ahorro">{formatearBs(r.ahorroNeto)}</dd>
                </div>
                <div className="total">
                  <dt>Me quedó</dt>
                  <dd className={r.disponible < 0 ? "f-negativo" : ""}>{formatearBs(r.disponible)}</dd>
                </div>
              </dl>
            </section>

            <section className="f-panel">
              <h3>Comparado con {nombreMes(sumarMeses(mes, -1), false).toLowerCase()}</h3>
              {comp.anteriorTieneDatos ? (
                <ul className="f-comparacion">
                  <FilaComp etiqueta="Ingresos" v={comp.ingresos} masEsBueno />
                  <FilaComp etiqueta="Gastos" v={comp.gastos} masEsBueno={false} />
                  <FilaComp etiqueta="Ahorro" v={comp.ahorro} masEsBueno />
                  <FilaComp etiqueta="Me quedó" v={comp.disponible} masEsBueno />
                </ul>
              ) : (
                <p className="f-muted">El mes anterior no tiene registros para comparar.</p>
              )}
            </section>

            <section className="f-panel">
              <h3>Categorías que más consumieron</h3>
              {cats.length === 0 ? (
                <p className="f-muted">Sin gastos este mes.</p>
              ) : (
                <ul className="f-cats">
                  {cats.slice(0, 6).map((c) => (
                    <li key={c.categoriaId ?? "sin"}>
                      <div className="f-fila">
                        <span>
                          <Punto color={c.color} /> {c.nombre}
                        </span>
                        <span>
                          <strong>{formatearBs(c.total)}</strong>{" "}
                          <small className="f-muted">{porcentaje(c.participacion)}</small>
                        </span>
                      </div>
                      <BarraProgreso valor={c.participacion} color={c.color} etiqueta={`Participación de ${c.nombre}`} />
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="f-panel">
              <h3>Gastos más grandes</h3>
              {grandes.length === 0 ? (
                <p className="f-muted">Sin gastos este mes.</p>
              ) : (
                <ol className="f-ranking">
                  {grandes.map((m) => (
                    <li key={m.id}>
                      <button type="button" onClick={() => abrirMovimiento({ movimiento: m })}>
                        <span>
                          {m.nombre} <small className="f-muted">{fechaCorta(m.fecha)}</small>
                        </span>
                        <strong>{formatearBs(m.montoCent)}</strong>
                      </button>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </div>

          <section className="f-panel">
            <div className="f-fila">
              <h3>Últimos movimientos del mes</h3>
              <button className="f-enlace" onClick={() => irA("movimientos")}>
                Ver todos →
              </button>
            </div>
            <ul className="f-lista">
              {recientes.map((m) => (
                <FilaMovimiento key={m.id} m={m} />
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}

function registros(n: number) {
  return n === 1 ? "1 registro" : `${n} registros`;
}

function contar(movs: { tipo: string }[], tipo: string) {
  return movs.filter((m) => m.tipo === tipo).length;
}

function Tarjeta({
  titulo,
  valor,
  clase,
  detalle,
  signo,
}: {
  titulo: string;
  valor: number;
  clase: string;
  detalle?: string;
  signo?: boolean;
}) {
  return (
    <div className={`f-tarjeta f-tarjeta-${clase}`}>
      <span className="f-tarjeta-titulo">{titulo}</span>
      <strong className="f-tarjeta-valor">{formatearBs(valor, { signo })}</strong>
      {detalle && <small>{detalle}</small>}
    </div>
  );
}

function FilaComp({ etiqueta, v, masEsBueno }: { etiqueta: string; v: Variacion; masEsBueno: boolean }) {
  const sube = v.diferencia > 0;
  const igual = v.diferencia === 0;
  const bueno = igual ? null : sube === masEsBueno;
  return (
    <li>
      <span>{etiqueta}</span>
      <span className="f-muted f-chico">{formatearBs(v.anterior)} →</span>
      <strong>{formatearBs(v.actual)}</strong>
      <span className={`f-delta ${bueno === null ? "" : bueno ? "bueno" : "malo"}`}>
        {igual ? "=" : `${sube ? "▲" : "▼"} ${v.relativa === null ? formatearBs(Math.abs(v.diferencia)) : porcentaje(Math.abs(v.relativa))}`}
      </span>
    </li>
  );
}
