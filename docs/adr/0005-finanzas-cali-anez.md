# ADR 0005 — Módulo de Finanzas de Cali Añez

Fecha: 2026-11-29 · Estado: aceptada

(Se numera 0005 porque otra rama sin fusionar ya usa 0003 y 0004.)

## Contexto

Cali Añez necesita gestionar ingresos, gastos, cobros a clientes, presupuestos, costos recurrentes y reportes de su estudio audiovisual. La plataforma actual (`portafolio-cali/`, ADR 0003) es un sitio estático sin backend, base de datos ni autenticación. No existe una base de clientes previa ni un formulario de preferencias del cliente en el repositorio.

## Decisión

- **Ubicación (decisión del propietario, 2026-11-29): privado, no publicado.** El módulo vive en `portafolio-cali/finanzas-privado/`, fuera de `public/` (lo único que se despliega en Netlify), y el portafolio no lo enlaza. Se abre solo en la computadora del propietario con `iniciar-finanzas.bat` / `npm run finanzas` (`scripts/finanzas.mjs`), que escucha únicamente en `127.0.0.1:4322`, rechaza cabeceras `Host` ajenas y exige una cabecera propia para escribir.
- **Sin dependencias ni compilación**, igual que el portafolio: módulos ES nativos en `finanzas-privado/finanzas/`. Reutiliza `estilos.css` (barra, marca, botones, tarjetas, pie, tipografía Archivo + Inter) y añade `finanzas.css` con la paleta salvia `#A3B18A`, marfil `#F4F1E8`, oliva `#344437`, arena `#D8D2C3` y carbón `#252A26`, aplicada solo a Finanzas (el portafolio no cambia).
- **Persistencia:** archivo en disco `finanzas-privado/datos/finanzas.json` (en `.gitignore`), escrito de forma atómica, con una copia diaria en `datos/copias/` (60 días). El navegador guarda además una copia espejo en `localStorage` (clave `cali-anez:finanzas`); si el archivo aún no existe, los datos del navegador se trasladan a él. Capa en tres piezas:
  - `modelo.js`: esquema versionado (`version`, `migrar`), validaciones y categorías iniciales.
  - `almacen.js`: adaptadores asíncronos con la misma interfaz (`cargar`, `guardar`, `suscribir`): archivo (principal) y local; repositorio transaccional (si guardar falla, no se cambia nada; un documento ilegible se conserva aparte, nunca se sobrescribe).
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

- Los datos están en un archivo de la computadora del propietario: sobreviven a borrar el navegador, pero para cambiar de equipo hay que copiar `finanzas-privado/datos/` (o usar «Descargar copia» y «Restaurar copia»).
- Nadie más puede ver ni abrir Finanzas: no está en internet.
- No usa Claude ni servicios de pago.
