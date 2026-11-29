# ADR 0003 — MI FINANZAS: finanzas personales del propietario

Fecha: 2026-11-29 · Estado: aceptada

## Contexto

El propietario quiere, dentro de la misma aplicación, una sección **independiente** para administrar su
dinero personal (no el de la agencia, ni de clientes, ni de producciones). Requisitos clave:

- Todo editable: no hay sueldos, alquileres, presupuestos ni metas impuestas. Sin datos de ejemplo.
- Ingresos y gastos variables de un mes a otro; el sistema solo organiza, calcula y visualiza.
- Moneda principal: boliviano, formato `Bs 1.500,00`.
- Todas las vistas conectadas a la misma información (sin módulos con datos duplicados).
- Persistencia al recargar, sin tocar los datos de otras secciones. Sin conexión bancaria.

La aplicación está en Etapa 0: aún no existe base de datos ni autenticación; la Estación ya persiste
su estado en `localStorage`.

## Decisión

1. **Ruta propia** `apps/web/app/finanzas` con estilos aislados bajo `.fin` (paleta salvia, marfil,
   oliva, arena y carbón). No se modifica ninguna otra pantalla; solo se añade un enlace en el inicio.
2. **Una sola fuente de datos**: `DatosFinanzas` (categorías, movimientos, objetivos, presupuestos,
   métodos), validada con Zod (`apps/web/lib/finanzas/modelo.ts`). Panel, calendario, presupuesto,
   ahorros, historial y estadísticas **derivan** sus cifras de los movimientos en cada render
   (`calculos.ts`); ninguna vista guarda totales propios.
3. **Montos en centavos enteros** para evitar errores de coma flotante.
4. **Persistencia local**: `localStorage`, clave `sofymar.mi-finanzas.v1`, versionada. Si los datos
   guardados no son válidos, no se sobrescriben: se aparta una copia y se avisa. Respaldo y
   restauración en JSON desde «Categorías y ajustes». Nada se envía a servidores.
5. **El ahorro es una reasignación, no un gasto.** Hay tres tipos de movimiento:
   - `ingreso`: suma a ingresos.
   - `gasto` (pagado o pendiente): suma a gastos. Los pendientes cuentan como gasto comprometido.
   - `ahorro` (aporte o retiro, con objetivo opcional): no cuenta como gasto ni cambia el balance.

   Definiciones del mes:
   - Balance = ingresos − gastos.
   - Ahorro neto = aportes − retiros.
   - Dinero disponible («me quedó») = balance − ahorro neto.

   Por eso «Ahorros» **no** se crea como categoría de gasto: registrarlo también como gasto lo
   contaría dos veces. Si el propietario crea por su cuenta una categoría de gasto llamada así,
   se tratará como gasto. El «saldo inicial» de un objetivo (dinero ahorrado antes de usar la app)
   suma al total ahorrado pero no a ningún mes.
6. **Presupuestos por mes**, creados solo por el propietario (desde cero o copiando un mes anterior
   a petición). Un mes nunca hereda automáticamente el presupuesto de otro.
7. Eliminar una categoría no borra movimientos: pasan a otra categoría elegida o a «Sin categoría».
   Eliminar un objetivo permite conservar sus aportes como ahorro general o borrarlos.

## Relación con las reglas del proyecto

- Estos datos son **personales**, no de negocio, y hoy viven solo en el navegador; por eso no hay
  tablas con `tenant_id`/RLS. Si en el futuro se sincronizan con el backend, irán en tablas propias
  ligadas al **usuario** (no al tenant de la agencia), con RLS por `user_id`, y separadas del
  modelo comercial.
- Sin servicios de pago ni dependencias nuevas de terceros: gráficos en SVG propio. Se añadió `zod`
  (ya usado en el monorepo) a `apps/web` y `tsx` como dependencia de desarrollo para las pruebas.
- Sin llamadas a Claude en esta sección.

## Consecuencias

- Los datos dependen del navegador/dispositivo: borrar los datos del sitio los elimina. Se mitiga
  con el respaldo JSON. Para usarlos en varios dispositivos hará falta el backend (decisión futura).
- No hay bloqueo con contraseña/PIN: la privacidad depende del acceso al dispositivo.

## Verificación

- `pnpm --filter @sofymar/web test:finanzas`: pruebas de formato, fechas, totales, edición,
  eliminación, cambio de mes, presupuestos, ahorros y categorías.
- Prueba de extremo a extremo en Chromium (escritorio y móvil 375 px) de todo el flujo.
