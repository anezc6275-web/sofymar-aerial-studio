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
 * Adaptador principal: archivo en disco a través del servidor local
 * (scripts/finanzas.mjs → finanzas-privado/datos/finanzas.json).
 * Además deja una copia espejo en localStorage. Si el archivo aún no existe
 * pero el navegador ya tenía datos, los traslada al archivo sin perder nada.
 */
export function crearAlmacenArchivo(url = "/api/datos", storage = globalThis.localStorage, clave = CLAVE) {
  const local = crearAlmacenLocal(storage, clave);
  const espejo = (doc) => { try { storage.setItem(clave, JSON.stringify(doc)); } catch { /* el archivo es la fuente principal */ } };
  return {
    tipo: "archivo",
    async cargar() {
      const r = await fetch(url, { cache: "no-store" });
      if (r.status === 204) {
        const previo = await local.cargar();
        if (previo.movimientos.length || previo.cobros.length || previo.recurrentes.length || previo.presupuestos.length) {
          await this.guardar(previo);
        }
        return previo;
      }
      if (!r.ok) throw new Error("El servidor de Finanzas respondió " + r.status);
      const doc = migrar(await r.json());
      espejo(doc);
      return doc;
    },
    async guardar(doc) {
      let r;
      try {
        r = await fetch(url, { method: "PUT", headers: { "Content-Type": "application/json", "X-Finanzas": "1" }, body: JSON.stringify(doc) });
      } catch {
        throw new Error("no hay conexión con el archivo de Finanzas. ¿Cerraste la ventana de iniciar-finanzas? Vuelve a abrirla e inténtalo de nuevo");
      }
      if (!r.ok) throw new Error("el archivo no aceptó los datos (" + r.status + ")");
      espejo(doc);
    },
    suscribir: () => () => {},
  };
}

/**
 * Adaptador para la página privada en claude.ai (para usar desde el iPhone).
 * Usa la base de datos de la página, en la zona PRIVADA de cada persona
 * (data/users/<id>/…): nadie más puede leerla, ni siquiera con el enlace.
 * Para no superar 256 KiB por documento: un documento por colección y los
 * movimientos agrupados por mes («mov-AAAA-MM»).
 */
export function crearAlmacenClaude(claude = globalThis.claude) {
  const COLS = ["categorias", "clientes", "cobros", "presupuestos", "recurrentes"];
  let col = null;
  let escrito = new Map(); // id de documento → JSON guardado
  let guardando = 0;

  const conLimite = (promesa, ms, msg) => Promise.race([promesa, new Promise((_, no) => setTimeout(() => no(new Error(msg)), ms))]);

  function partir(doc) {
    const partes = new Map();
    partes.set("meta", { version: doc.version, tenant_id: doc.tenant_id, ajustes: doc.ajustes });
    for (const c of COLS) partes.set(c, { items: doc[c] });
    for (const m of doc.movimientos) {
      const k = "mov-" + String(m.fecha || "sin-fecha").slice(0, 7);
      if (!partes.has(k)) partes.set(k, { items: [] });
      partes.get(k).items.push(m);
    }
    return partes;
  }

  function unir(docs) {
    if (!docs.length) return null;
    const salida = { movimientos: [] };
    for (const d of docs) {
      const datos = d.data() || {};
      if (d.id === "meta") Object.assign(salida, { version: datos.version, tenant_id: datos.tenant_id, ajustes: datos.ajustes });
      else if (d.id.startsWith("mov-")) salida.movimientos.push(...(datos.items || []));
      else if (COLS.includes(d.id)) salida[d.id] = datos.items || [];
    }
    return migrar(structuredClone(salida));
  }

  async function coleccion() {
    if (col) return col;
    const [db, user] = await conLimite(Promise.all([claude.use("db"), claude.use("user")]), 15000, "no se pudo conectar con tu base de datos");
    const id = user && (await user.id());
    if (!db || !id) throw new Error("inicia sesión en Claude para usar tus finanzas");
    col = db.collection("data/users/" + id);
    return col;
  }

  return {
    tipo: "claude",
    async cargar() {
      const c = await coleccion();
      const snap = await conLimite(c.get(), 15000, "tu base de datos no responde; revisa la conexión y vuelve a abrir la página");
      escrito = new Map(snap.docs.map((d) => [d.id, JSON.stringify(d.data())]));
      return unir(snap.docs) || documentoInicial();
    },
    async guardar(doc) {
      const c = await coleccion();
      const partes = partir(doc);
      guardando++;
      try {
        for (const [id, cuerpo] of partes) {
          const json = JSON.stringify(cuerpo);
          if (escrito.get(id) === json) continue;
          if (json.length > 250000) throw new Error("demasiados movimientos en un solo mes para guardarlos juntos");
          await c.doc(id).set(cuerpo);
          escrito.set(id, json);
        }
        for (const id of [...escrito.keys()]) {
          if (!partes.has(id)) { await c.doc(id).delete(); escrito.delete(id); }
        }
      } catch (e) {
        if (e && e.code === "quota_exceeded") throw new Error("se llenó el espacio de la base de datos");
        throw e instanceof Error ? e : new Error(e?.message || "no se pudo guardar");
      } finally { guardando--; }
    },
    /** Cambios hechos desde otro dispositivo (por ejemplo, la computadora). */
    suscribir(fn) {
      let cancelar = () => {};
      coleccion().then((c) => {
        cancelar = c.onSnapshot((snap) => {
          if (guardando || snap.metadata.hasPendingWrites || snap.metadata.fromCache) return;
          const nuevo = new Map(snap.docs.map((d) => [d.id, JSON.stringify(d.data())]));
          const igual = nuevo.size === escrito.size && [...nuevo].every(([k, v]) => escrito.get(k) === v);
          if (igual) return;
          escrito = nuevo;
          const doc = unir(snap.docs);
          if (doc) fn(doc);
        }, () => {});
      }).catch(() => {});
      return () => cancelar();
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
