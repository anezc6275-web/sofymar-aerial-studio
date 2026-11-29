/*
 * FINANZAS · Almacenamiento
 * ------------------------------------------------------------
 * El sitio no tiene backend: los datos viven en localStorage de este navegador,
 * bajo una clave propia («cali-anez:finanzas»). No toca ninguna otra clave.
 *
 * La interfaz es asíncrona (Promise) a propósito: para migrar a una base de
 * datos basta con escribir otro adaptador con los mismos métodos
 * (cargar, guardar, suscribir) que hable con una API REST, sin cambiar la UI.
 */
import { migrar, documentoInicial, TENANT_ID } from "./modelo.js";

export const CLAVE = "cali-anez:finanzas";

export function crearAlmacenLocal(storage = globalThis.localStorage, clave = CLAVE) {
  return {
    tipo: "local",
    async cargar() {
      const crudo = storage.getItem(clave);
      if (!crudo) return documentoInicial();
      try { return migrar(JSON.parse(crudo)); }
      catch {
        // Nunca se sobrescribe un dato ilegible: se conserva una copia aparte.
        storage.setItem(clave + ":danado:" + Date.now(), crudo);
        return documentoInicial();
      }
    },
    async guardar(doc) {
      storage.setItem(clave, JSON.stringify(doc));
    },
    /** Avisa cuando otra pestaña cambia los datos. */
    suscribir(fn) {
      if (typeof window === "undefined") return () => {};
      const oyente = (e) => { if (e.key === clave && e.newValue) fn(migrar(JSON.parse(e.newValue))); };
      window.addEventListener("storage", oyente);
      return () => window.removeEventListener("storage", oyente);
    },
  };
}

/**
 * Repositorio en memoria sobre un adaptador. Cada cambio se hace como una
 * transacción: se aplica sobre una copia y solo se adopta si se guardó bien.
 */
export function crearRepositorio(adaptador) {
  let doc = null;
  const oyentes = new Set();
  const avisar = () => oyentes.forEach((fn) => fn(doc));

  const marcar = (reg) => {
    const ahora = new Date().toISOString();
    return { ...reg, tenant_id: TENANT_ID, creado: reg.creado || ahora, actualizado: ahora };
  };

  return {
    async iniciar() {
      doc = await adaptador.cargar();
      adaptador.suscribir((nuevo) => { doc = nuevo; avisar(); });
      return doc;
    },
    get doc() { return doc; },
    escuchar(fn) { oyentes.add(fn); return () => oyentes.delete(fn); },

    /** fn(copia, utilidades) modifica la copia; si guardar falla, no cambia nada. */
    async transaccion(fn) {
      const copia = structuredClone(doc);
      const util = {
        guardar(col, reg) {
          const r = marcar(reg);
          const i = copia[col].findIndex((x) => x.id === r.id);
          if (i >= 0) copia[col][i] = r; else copia[col].push(r);
          return r;
        },
        eliminar(col, id) { copia[col] = copia[col].filter((x) => x.id !== id); },
      };
      const resultado = await fn(copia, util);
      await adaptador.guardar(copia);
      doc = copia;
      avisar();
      return resultado;
    },

    /** Reemplaza todo (restaurar copia de seguridad). */
    async reemplazar(nuevo) {
      const limpio = migrar(nuevo);
      await adaptador.guardar(limpio);
      doc = limpio;
      avisar();
    },
  };
}
