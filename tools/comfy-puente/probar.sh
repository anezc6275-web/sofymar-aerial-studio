#!/bin/sh
# Ejecuta todas las pruebas en paralelo. Requiere haber ejecutado antes ./iniciar.sh
cd "$(dirname "$0")" || exit 1
pids=
for t in Puente DesdeElIphone PaqueteReal.test_director_produce_un_corto PaqueteReal.test_todos_los_flujos_del_paquete \
         PaqueteReal.test_cliente_sin_modificar PaqueteReal.test_preflight_sin_modificar; do
  python3 -B test_puente.py "$t" & pids="$pids $!"
done
r=0; for p in $pids; do wait "$p" || r=1; done
rmdir .tmp-pruebas 2>/dev/null
[ $r = 0 ] && echo "TODO CORRECTO" || echo "HAY FALLOS"
exit $r
