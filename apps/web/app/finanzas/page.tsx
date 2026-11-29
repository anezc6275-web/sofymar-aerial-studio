"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { MESES, crearMes, mesActual, partesMes, sumarMeses } from "@/lib/finanzas/fechas";
import { FinanzasProvider, useFinanzas } from "@/lib/finanzas/store";
import { Ahorros } from "./_componentes/Ahorros";
import { Ajustes } from "./_componentes/Ajustes";
import { Calendario } from "./_componentes/Calendario";
import { Estadisticas } from "./_componentes/Estadisticas";
import { FormMovimiento } from "./_componentes/FormMovimiento";
import { Movimientos } from "./_componentes/Movimientos";
import { Panel } from "./_componentes/Panel";
import { Presupuesto } from "./_componentes/Presupuesto";
import { UIProvider, useUI } from "./_componentes/ui";
import { VistaTipo, mesEsActualOFecha } from "./_componentes/VistaTipo";

const SECCIONES = [
  { id: "panel", nombre: "Panel", mes: true },
  { id: "ingresos", nombre: "Ingresos", mes: true },
  { id: "gastos", nombre: "Gastos", mes: true },
  { id: "calendario", nombre: "Calendario", mes: true },
  { id: "presupuesto", nombre: "Presupuesto", mes: true },
  { id: "ahorros", nombre: "Ahorros", mes: false },
  { id: "movimientos", nombre: "Movimientos", mes: false },
  { id: "estadisticas", nombre: "Estadísticas", mes: true },
  { id: "ajustes", nombre: "Categorías y ajustes", mes: false },
] as const;
type Seccion = (typeof SECCIONES)[number]["id"];

export default function MiFinanzasPage() {
  return (
    <FinanzasProvider>
      <UIProvider>
        <App />
      </UIProvider>
    </FinanzasProvider>
  );
}

function App() {
  const { carga, aviso, mensaje, ultimoDeshacer, deshacer, descartarDeshacer } = useFinanzas();
  const { abrirMovimiento, movimientoAbierto } = useUI();
  const [seccion, setSeccion] = useState<Seccion>("panel");
  const [mes, setMes] = useState<string>(mesActual());

  useEffect(() => {
    const leerHash = () => {
      const h = window.location.hash.slice(1);
      if (SECCIONES.some((s) => s.id === h)) setSeccion(h as Seccion);
    };
    leerHash();
    window.addEventListener("hashchange", leerHash);
    return () => window.removeEventListener("hashchange", leerHash);
  }, []);

  const irA = useCallback((s: string) => {
    if (!SECCIONES.some((x) => x.id === s)) return;
    setSeccion(s as Seccion);
    history.replaceState(null, "", `#${s}`);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const actual = SECCIONES.find((s) => s.id === seccion)!;

  return (
    <div className="fin">
      <header className="f-cabecera">
        <div className="f-cabecera-interior">
          <div className="f-marca">
            <Link href="/" className="f-volver" aria-label="Volver al inicio de Sofymar">
              ←
            </Link>
            <div>
              <h1>Mi Finanzas</h1>
              <p>Personal y privado · solo en este dispositivo</p>
            </div>
          </div>
          <button className="f-btn f-btn-primario f-solo-escritorio" onClick={() => abrirMovimiento({ fecha: mesEsActualOFecha(mes) })}>
            + Registrar
          </button>
        </div>
        <nav className="f-nav" aria-label="Secciones de Mi Finanzas">
          {SECCIONES.map((s) => (
            <button
              key={s.id}
              className={`f-tab${seccion === s.id ? " activo" : ""}`}
              aria-current={seccion === s.id ? "page" : undefined}
              onClick={() => irA(s.id)}
            >
              {s.nombre}
            </button>
          ))}
        </nav>
      </header>

      <main className="f-contenido">
        {aviso && (
          <div className="f-alerta" role="alert">
            <span aria-hidden>!</span>
            <span>{aviso}</span>
          </div>
        )}
        {actual.mes && <SelectorMes mes={mes} setMes={setMes} />}
        {carga === "cargando" ? (
          <div className="f-cargando" aria-busy="true">
            Cargando tus datos…
          </div>
        ) : (
          <>
            {seccion === "panel" && <Panel mes={mes} irA={irA} />}
            {seccion === "ingresos" && <VistaTipo tipo="ingreso" mes={mes} irA={irA} />}
            {seccion === "gastos" && <VistaTipo tipo="gasto" mes={mes} irA={irA} />}
            {seccion === "calendario" && <Calendario mes={mes} />}
            {seccion === "presupuesto" && <Presupuesto mes={mes} />}
            {seccion === "ahorros" && <Ahorros />}
            {seccion === "movimientos" && <Movimientos />}
            {seccion === "estadisticas" && <Estadisticas mes={mes} />}
            {seccion === "ajustes" && <Ajustes />}
          </>
        )}
      </main>

      <button
        className="f-fab"
        aria-label="Registrar movimiento"
        onClick={() => abrirMovimiento({ fecha: mesEsActualOFecha(mes) })}
      >
        +
      </button>

      {movimientoAbierto && (
        <FormMovimiento key={movimientoAbierto.movimiento?.id ?? "nuevo"} inicial={movimientoAbierto} />
      )}

      {mensaje && (
        <div className="f-toast" role="status" aria-live="polite">
          <span>{mensaje}</span>
          {ultimoDeshacer && (
            <button className="f-toast-btn" onClick={deshacer}>
              Deshacer
            </button>
          )}
          <button className="f-toast-x" aria-label="Cerrar aviso" onClick={descartarDeshacer}>
            ×
          </button>
        </div>
      )}
    </div>
  );
}

function SelectorMes({ mes, setMes }: { mes: string; setMes: (m: string) => void }) {
  const { anio, mes: m } = partesMes(mes);
  const hoy = mesActual();
  const anioHoy = partesMes(hoy).anio;
  const anios: number[] = [];
  for (let a = Math.min(anio, anioHoy) - 5; a <= Math.max(anio, anioHoy) + 3; a++) anios.push(a);
  return (
    <div className="f-selector-mes">
      <button className="f-icono f-flecha" aria-label="Mes anterior" onClick={() => setMes(sumarMeses(mes, -1))}>
        ‹
      </button>
      <select aria-label="Mes" value={m} onChange={(e) => setMes(crearMes(anio, Number(e.target.value)))}>
        {MESES.map((n, i) => (
          <option key={n} value={i + 1}>
            {n.charAt(0).toUpperCase() + n.slice(1)}
          </option>
        ))}
      </select>
      <select aria-label="Año" value={anio} onChange={(e) => setMes(crearMes(Number(e.target.value), m))}>
        {anios.map((a) => (
          <option key={a} value={a}>
            {a}
          </option>
        ))}
      </select>
      <button className="f-icono f-flecha" aria-label="Mes siguiente" onClick={() => setMes(sumarMeses(mes, 1))}>
        ›
      </button>
      {mes !== hoy && (
        <button className="f-enlace" onClick={() => setMes(hoy)}>
          Ir a hoy
        </button>
      )}
    </div>
  );
}
