"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { DatosFinanzas, datosIniciales } from "./modelo";

/**
 * Almacén único de MI FINANZAS.
 * Todas las vistas leen y escriben aquí: no hay copias ni totales duplicados.
 * Persistencia: localStorage del navegador, con clave propia que no toca otras secciones.
 */

export const CLAVE_FINANZAS = "sofymar.mi-finanzas.v1";
const CLAVE_RESPALDO_INVALIDO = "sofymar.mi-finanzas.v1.no-legible";

type EstadoCarga = "cargando" | "listo" | "error";

interface Deshacer {
  mensaje: string;
  anterior: DatosFinanzas;
}

interface Ctx {
  datos: DatosFinanzas;
  carga: EstadoCarga;
  aviso: string | null;
  /** Aplica una transformación pura. Si `deshacer` tiene texto, se ofrece deshacer. */
  actualizar: (fn: (d: DatosFinanzas) => DatosFinanzas, deshacer?: string) => void;
  reemplazar: (d: DatosFinanzas) => void;
  ultimoDeshacer: Deshacer | null;
  deshacer: () => void;
  descartarDeshacer: () => void;
  notificar: (msg: string) => void;
  mensaje: string | null;
}

const Contexto = createContext<Ctx | null>(null);

function leer(): { datos: DatosFinanzas; aviso: string | null } {
  const raw = localStorage.getItem(CLAVE_FINANZAS);
  if (!raw) return { datos: datosIniciales(), aviso: null };
  try {
    const r = DatosFinanzas.safeParse(JSON.parse(raw));
    if (r.success) return { datos: r.data, aviso: null };
  } catch {
    /* JSON dañado */
  }
  // No se borra nada: se aparta una copia para poder recuperarla.
  localStorage.setItem(CLAVE_RESPALDO_INVALIDO, raw);
  return {
    datos: datosIniciales(),
    aviso:
      "No se pudieron leer los datos guardados. Se apartó una copia en este navegador; restaura un respaldo desde Ajustes.",
  };
}

export function FinanzasProvider({ children }: { children: React.ReactNode }) {
  const [datos, setDatos] = useState<DatosFinanzas>(() => datosIniciales());
  const [carga, setCarga] = useState<EstadoCarga>("cargando");
  const [aviso, setAviso] = useState<string | null>(null);
  const [ultimoDeshacer, setUltimoDeshacer] = useState<Deshacer | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const datosRef = useRef(datos);
  const temporizador = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    try {
      const r = leer();
      datosRef.current = r.datos;
      setDatos(r.datos);
      setAviso(r.aviso);
      if (!r.aviso && !localStorage.getItem(CLAVE_FINANZAS)) {
        localStorage.setItem(CLAVE_FINANZAS, JSON.stringify(r.datos));
      }
      setCarga("listo");
    } catch {
      setCarga("error");
      setAviso("Este navegador no permite guardar datos (modo privado o almacenamiento bloqueado).");
    }
    // Sincroniza si se edita en otra pestaña.
    const alCambiar = (e: StorageEvent) => {
      if (e.key !== CLAVE_FINANZAS || !e.newValue) return;
      try {
        const r = DatosFinanzas.safeParse(JSON.parse(e.newValue));
        if (r.success) {
          datosRef.current = r.data;
          setDatos(r.data);
        }
      } catch {
        /* ignorar */
      }
    };
    window.addEventListener("storage", alCambiar);
    return () => window.removeEventListener("storage", alCambiar);
  }, []);

  const persistir = useCallback((nuevo: DatosFinanzas) => {
    datosRef.current = nuevo;
    setDatos(nuevo);
    try {
      localStorage.setItem(CLAVE_FINANZAS, JSON.stringify(nuevo));
    } catch {
      setAviso("No se pudo guardar el último cambio en este navegador (¿almacenamiento lleno o bloqueado?).");
    }
  }, []);

  const notificar = useCallback((msg: string) => {
    setMensaje(msg);
    if (temporizador.current) clearTimeout(temporizador.current);
    temporizador.current = setTimeout(() => {
      setMensaje(null);
      setUltimoDeshacer(null);
    }, 6000);
  }, []);

  const actualizar = useCallback<Ctx["actualizar"]>(
    (fn, textoDeshacer) => {
      const anterior = datosRef.current;
      const nuevo = fn(anterior);
      const valido = DatosFinanzas.safeParse(nuevo);
      if (!valido.success) {
        notificar("No se guardó: hay datos no válidos.");
        return;
      }
      persistir(valido.data);
      if (textoDeshacer) {
        setUltimoDeshacer({ mensaje: textoDeshacer, anterior });
        notificar(textoDeshacer);
      }
    },
    [persistir, notificar],
  );

  const reemplazar = useCallback((d: DatosFinanzas) => persistir(d), [persistir]);

  const deshacer = useCallback(() => {
    if (!ultimoDeshacer) return;
    persistir(ultimoDeshacer.anterior);
    setUltimoDeshacer(null);
    setMensaje("Cambio deshecho");
  }, [ultimoDeshacer, persistir]);

  const descartarDeshacer = useCallback(() => {
    setUltimoDeshacer(null);
    setMensaje(null);
  }, []);

  return (
    <Contexto.Provider
      value={{
        datos,
        carga,
        aviso,
        actualizar,
        reemplazar,
        ultimoDeshacer,
        deshacer,
        descartarDeshacer,
        notificar,
        mensaje,
      }}
    >
      {children}
    </Contexto.Provider>
  );
}

export function useFinanzas(): Ctx {
  const c = useContext(Contexto);
  if (!c) throw new Error("useFinanzas fuera de FinanzasProvider");
  return c;
}
