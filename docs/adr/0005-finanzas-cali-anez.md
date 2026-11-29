# ADR 0005 — Módulo de Finanzas de Cali Añez

Fecha: 2026-11-29 · Estado: aceptada

(Se numera 0005 porque otra rama sin fusionar ya usa 0003 y 0004.)

## Contexto

Cali Añez necesita gestionar ingresos, gastos, cobros a clientes, presupuestos, costos recurrentes y reportes de su estudio audiovisual. La plataforma actual (`portafolio-cali/`, ADR 0003) es un sitio estático sin backend, base de datos ni autenticación. No existe una base de clientes previa ni un formulario de preferencias del cliente en el repositorio.

## Decisión

- **Ubicación (decisión del propietario):** página `portafolio-cali/public/finanzas.html` dentro del sitio público, enlazada desde el menú y el pie del portafolio. Lleva `noindex` y no expone datos: todo se guarda en el navegador de quien la usa.
- **Sin dependencias ni compilación**, igual que el portafolio: módulos ES nativos en `public/finanzas/`. Reutiliza `estilos.css` (barra, marca, botones, tarjetas, pie, tipografía Archivo + Inter) y añade `finanzas.css` con la paleta salvia `#A3B18A`, marfil `#F4F1E8`, oliva `#344437`, arena `#D8D2C3` y carbón `#252A26`, aplicada solo a Finanzas (el portafolio no cambia).
- **Persistencia:** `localStorage`, clave única `cali-anez:finanzas` (no toca otras claves). Capa en tres piezas:
  - `modelo.js`: esquema versionado (`version`, `migrar`), validaciones y categorías iniciales.
  - `almacen.js`: adaptador asíncrono (`cargar`, `guardar`, `suscribir`) + repositorio transaccional (si guardar falla, no se cambia nada; un documento ilegible se conserva aparte, nunca se sobrescribe).
  - `calculos.js`: funciones puras probadas con `node --test`.
- **Migración futura a base de datos:** cada colección equivale a una tabla (`categorias`, `clientes`, `movimientos`, `cobros`, `presupuestos`, `recurrentes`, `ajustes`); cada registro ya lleva `id`, `tenant_id`, `creado` y `actualizado`. Basta con escribir otro adaptador con la misma interfaz que llame a la API; la interfaz no cambia. En ese momento aplican las reglas de RLS por `tenant_id`.
- **Reglas contables:**
  - Montos en centavos enteros; monedas BOB y USD.
  - Sin conversiones automáticas: solo con un tipo de cambio manual que define el usuario, y solo para ver montos consolidados. Sin él, la otra moneda se muestra aparte («sin convertir»).
  - Los movimientos cancelados nunca suman. «Recibido» = ingresos pagados.
  - Un cobro no es un ingreso. **Cada pago es un movimiento de ingreso con `cobroId`**: el saldo del cobro se calcula a partir de esos movimientos, por lo que un pago no puede contarse dos veces. Un ingreso ya registrado puede vincularse a un cobro en lugar de crear otro.
  - Los costos recurrentes solo generan previsiones; el gasto se crea al confirmar «Registrar pago», que además avanza la fecha del próximo cobro (sin deriva de fin de mes).
- **CSV:** separador `;`, coma decimal y BOM UTF-8 (lo abre bien Excel en español). Reporte imprimible con `window.print()` y estilos de impresión.

## Consecuencias

- Los datos viven en un solo navegador y dispositivo: se pierden si se borran los datos del sitio. Se ofrece descargar y restaurar una copia `.json` desde «Categorías y ajustes».
- Cualquier visitante puede abrir la herramienta vacía, pero nunca ve los datos de otra persona.
- No usa Claude ni servicios de pago.
