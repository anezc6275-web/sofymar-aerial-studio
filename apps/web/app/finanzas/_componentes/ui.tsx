"use client";

import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from "react";
import { centavosATexto, formatearBs, parsearMonto } from "@/lib/finanzas/dinero";
import type { Movimiento, TipoMovimiento } from "@/lib/finanzas/modelo";

// ---------- Contexto de interfaz (formularios y confirmaciones globales) ----------

export interface AbrirMovimiento {
  movimiento?: Movimiento;
  tipo?: TipoMovimiento;
  fecha?: string;
  objetivoId?: string | null;
  sentido?: "aporte" | "retiro";
}

interface Confirmacion {
  titulo: string;
  texto?: string;
  confirmar: string;
  peligro?: boolean;
  /** Opción secundaria (p. ej. "Eliminar también los aportes"). */
  alterno?: { texto: string; accion: () => void };
  accion: () => void;
}

interface UICtx {
  abrirMovimiento: (o?: AbrirMovimiento) => void;
  movimientoAbierto: AbrirMovimiento | null;
  cerrarMovimiento: () => void;
  confirmar: (c: Confirmacion) => void;
}

const UIContexto = createContext<UICtx | null>(null);

export function UIProvider({ children }: { children: React.ReactNode }) {
  const [movimientoAbierto, setMov] = useState<AbrirMovimiento | null>(null);
  const [conf, setConf] = useState<Confirmacion | null>(null);
  const abrirMovimiento = useCallback((o: AbrirMovimiento = {}) => setMov(o), []);
  const cerrarMovimiento = useCallback(() => setMov(null), []);
  const confirmar = useCallback((c: Confirmacion) => setConf(c), []);
  return (
    <UIContexto.Provider value={{ abrirMovimiento, movimientoAbierto, cerrarMovimiento, confirmar }}>
      {children}
      {conf && (
        <Modal titulo={conf.titulo} onCerrar={() => setConf(null)} estrecho>
          {conf.texto && <p className="f-muted">{conf.texto}</p>}
          <div className="f-acciones">
            <button type="button" className="f-btn" onClick={() => setConf(null)}>
              Cancelar
            </button>
            {conf.alterno && (
              <button
                type="button"
                className="f-btn f-btn-peligro-suave"
                onClick={() => {
                  conf.alterno!.accion();
                  setConf(null);
                }}
              >
                {conf.alterno.texto}
              </button>
            )}
            <button
              type="button"
              className={conf.peligro ? "f-btn f-btn-peligro" : "f-btn f-btn-primario"}
              onClick={() => {
                conf.accion();
                setConf(null);
              }}
            >
              {conf.confirmar}
            </button>
          </div>
        </Modal>
      )}
    </UIContexto.Provider>
  );
}

export function useUI(): UICtx {
  const c = useContext(UIContexto);
  if (!c) throw new Error("useUI fuera de UIProvider");
  return c;
}

// ---------- Modal ----------

export function Modal({
  titulo,
  onCerrar,
  children,
  estrecho,
}: {
  titulo: string;
  onCerrar: () => void;
  children: React.ReactNode;
  estrecho?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const idTitulo = useId();
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const primero = ref.current?.querySelector<HTMLElement>(
      "input:not([type=hidden]), select, textarea, button.f-btn-primario",
    );
    primero?.focus();
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && onCerrar();
    document.addEventListener("keydown", tecla);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", tecla);
      document.body.style.overflow = overflow;
      prev?.focus?.();
    };
  }, [onCerrar]);
  return (
    <div className="f-fondo" onMouseDown={(e) => e.target === e.currentTarget && onCerrar()}>
      <div
        ref={ref}
        className={`f-modal${estrecho ? " f-modal-estrecho" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={idTitulo}
      >
        <div className="f-modal-cab">
          <h2 id={idTitulo}>{titulo}</h2>
          <button type="button" className="f-icono" onClick={onCerrar} aria-label="Cerrar">
            ×
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

// ---------- Piezas pequeñas ----------

export function Vacio({
  titulo,
  texto,
  accion,
  icono = "◌",
}: {
  titulo: string;
  texto?: string;
  accion?: React.ReactNode;
  icono?: string;
}) {
  return (
    <div className="f-vacio">
      <div className="f-vacio-icono" aria-hidden>
        {icono}
      </div>
      <h3>{titulo}</h3>
      {texto && <p>{texto}</p>}
      {accion && <div className="f-vacio-accion">{accion}</div>}
    </div>
  );
}

export function BarraProgreso({
  valor,
  color,
  excedido,
  etiqueta,
}: {
  valor: number | null;
  color?: string;
  excedido?: boolean;
  etiqueta: string;
}) {
  const pct = valor === null ? 0 : Math.min(100, Math.max(0, valor * 100));
  return (
    <div
      className={`f-barra${excedido ? " excedida" : ""}`}
      role="progressbar"
      aria-label={etiqueta}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
    >
      <span style={{ width: `${pct}%`, background: excedido ? undefined : color }} />
    </div>
  );
}

export function Punto({ color }: { color: string }) {
  return <span className="f-punto" style={{ background: color }} aria-hidden />;
}

/**
 * Campo de monto en bolivianos. Acepta "1.500,50", "1500.5", "1000".
 * Guarda el texto escrito y avisa el valor interpretado.
 */
export function CampoMonto({
  etiqueta,
  valor,
  onCambio,
  requerido,
  id,
}: {
  etiqueta: string;
  valor: string;
  onCambio: (texto: string) => void;
  requerido?: boolean;
  id?: string;
}) {
  const autoId = useId();
  const cent = parsearMonto(valor);
  return (
    <label className="f-campo" htmlFor={id ?? autoId}>
      <span>{etiqueta}</span>
      <div className="f-monto">
        <span aria-hidden>Bs</span>
        <input
          id={id ?? autoId}
          inputMode="decimal"
          autoComplete="off"
          placeholder="0,00"
          value={valor}
          required={requerido}
          onChange={(e) => onCambio(e.target.value)}
        />
      </div>
      {valor.trim() !== "" && (
        <small className={cent === null ? "f-error" : "f-muted"}>
          {cent === null ? "Monto no válido" : formatearBs(cent)}
        </small>
      )}
    </label>
  );
}

export { centavosATexto };
