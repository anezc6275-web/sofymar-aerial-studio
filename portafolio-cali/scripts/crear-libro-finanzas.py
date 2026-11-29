from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.formatting.rule import FormulaRule, CellIsRule
from openpyxl.chart import BarChart, Reference
from openpyxl.comments import Comment
import datetime, sys

OUT = sys.argv[1]
N = 1000  # filas preparadas en Movimientos
OLIVA, SALVIA, MARFIL, ARENA, CARBON = "344437", "A3B18A", "F4F1E8", "D8D2C3", "252A26"
F = "Arial"
f_tit = Font(name=F, size=18, bold=True, color=OLIVA)
f_sub = Font(name=F, size=10, italic=True, color="5A6157")
f_cab = Font(name=F, size=10, bold=True, color="FFFFFF")
f_norm = Font(name=F, size=10, color=CARBON)
f_bold = Font(name=F, size=10, bold=True, color=CARBON)
f_sec = Font(name=F, size=12, bold=True, color=OLIVA)
fill_cab = PatternFill("solid", fgColor=OLIVA)
fill_in = PatternFill("solid", fgColor="E8ECDF")   # celdas para escribir
fill_calc = PatternFill("solid", fgColor=MARFIL)   # celdas calculadas
fill_kpi = PatternFill("solid", fgColor=ARENA)
borde = Border(bottom=Side(style="thin", color=ARENA))
centro = Alignment(horizontal="center", vertical="center", wrap_text=True)
BS, USD, NUM, FECHA, PCT = '"Bs" #,##0.00;-"Bs" #,##0.00;"-"', '"US$" #,##0.00;-"US$" #,##0.00;"-"', '#,##0.00', 'DD/MM/YYYY', '0%'

CAT_ING = ["Producción audiovisual", "Edición de video", "Grabación", "Fotografía", "Publicidad", "Gestión de contenido", "Otros servicios"]
CAT_GAS = ["Software y suscripciones", "Equipos audiovisuales", "Transporte", "Alimentación de producción", "Alquiler",
           "Personal y colaboradores", "Marketing y publicidad", "Servicios", "Mantenimiento", "Otros"]
METODOS = ["Transferencia bancaria", "QR", "Efectivo", "Tarjeta", "PayPal", "Otro"]

wb = Workbook()

def cabecera(ws, fila, textos, anchos=None):
    for i, t in enumerate(textos, 1):
        c = ws.cell(fila, i, t); c.font = f_cab; c.fill = fill_cab; c.alignment = centro
    ws.row_dimensions[fila].height = 30
    if anchos:
        for i, w in enumerate(anchos, 1):
            ws.column_dimensions[ws.cell(fila, i).column_letter].width = w

def titulo(ws, texto, sub):
    ws["A1"] = texto; ws["A1"].font = f_tit
    ws["A2"] = sub; ws["A2"].font = f_sub
    ws.row_dimensions[1].height = 28

def lista(ws, rango, origen, msg):
    dv = DataValidation(type="list", formula1=origen, allow_blank=True, showErrorMessage=True,
                        errorTitle="Valor no válido", error=msg)
    ws.add_data_validation(dv); dv.add(rango)

# ======================= INICIO =======================
ws = wb.active; ws.title = "Inicio"
titulo(ws, "Finanzas · Cali Añez", "Tu archivo privado de finanzas del estudio. Guárdalo en la app Archivos y ábrelo con Numbers o Excel.")
ws.column_dimensions["A"].width = 4; ws.column_dimensions["B"].width = 100
pasos = [
    ("Cómo se usa", None),
    ("1. Movimientos: registra cada ingreso y gasto (una fila cada uno). Elige Tipo, Categoría, Moneda y Estado de las listas.", None),
    ("2. Cobros: anota lo que contrata cada cliente y dale un ID (C001, C002…). Cuando el cliente te pague, registra el pago en Movimientos como Ingreso y escribe ese ID en la columna «Cobro». El pagado, el saldo y el estado se calculan solos.", None),
    ("    Así cada pago se cuenta una sola vez: no lo anotes también como ingreso aparte. Lo contratado no cuenta como ingreso hasta que registras el pago.", None),
    ("3. Presupuestos: una fila por mes y categoría con tu límite (usa «TOTAL» para el límite de todo el mes). Verás lo gastado, lo disponible, el % y la alerta.", None),
    ("4. Recurrentes: tus suscripciones y pagos fijos. Son solo previsiones: cuando pagues, regístralo en Movimientos y actualiza la fecha del próximo cobro.", None),
    ("5. Resumen: escribe una fecha del mes que quieres ver. Muestra ingresos, gastos, balance, lo recibido, lo pendiente y los últimos 12 meses.", None),
    ("6. Reportes: elige «Desde» y «Hasta» para ver cualquier período, compararlo con el anterior, ver ingresos por cliente y gastos por categoría.", None),
    ("7. Listas: aquí puedes cambiar, añadir o quitar categorías, métodos de pago y clientes. Las listas desplegables se actualizan solas.", None),
    ("", None),
    ("Colores", None),
    ("Celdas verde claro: escribe aquí. Celdas marfil: se calculan solas, no las toques.", "in"),
    ("Monedas", None),
    ("Bs y US$ se suman por separado. Nunca se inventa un tipo de cambio: si quieres ver todo en Bs, escribe tu tipo de cambio en Resumen (celda C5).", None),
    ("Los movimientos «Cancelado» no cuentan en ningún total. La fila de ejemplo de Movimientos está cancelada: bórrala cuando quieras.", None),
    ("Filtrar y buscar", None),
    ("En Movimientos, Cobros y Recurrentes usa los filtros de la fila de títulos (o la búsqueda de la app) para filtrar por fecha, tipo, categoría o estado y ordenar.", None),
]
for i, (t, est) in enumerate(pasos, 4):
    c = ws.cell(i, 2, t)
    c.font = f_sec if t in ("Cómo se usa", "Colores", "Monedas", "Filtrar y buscar") else f_norm
    c.alignment = Alignment(wrap_text=True, vertical="top")
    if est == "in": c.fill = fill_in

# ======================= LISTAS =======================
wl = wb.create_sheet("Listas")
titulo(wl, "Listas", "Edita libremente: categorías, métodos de pago y clientes que aparecen en los desplegables.")
cabecera(wl, 4, ["Categorías de ingreso", "Categorías de gasto", "Métodos de pago", "Clientes"], [28, 28, 24, 30])
for col, valores in enumerate([CAT_ING, CAT_GAS, METODOS, []], 1):
    for r in range(5, 45):
        c = wl.cell(r, col, valores[r - 5] if r - 5 < len(valores) else None)
        c.font = f_norm; c.fill = fill_in
RNG_ING, RNG_GAS, RNG_MET, RNG_CLI = "Listas!$A$5:$A$44", "Listas!$B$5:$B$44", "Listas!$C$5:$C$44", "Listas!$D$5:$D$44"
wl["F4"] = "Todas las categorías (automático)"; wl["F4"].font = f_cab; wl["F4"].fill = fill_cab; wl.column_dimensions["F"].width = 30
for r in range(5, 85):
    wl.cell(r, 6, f'=IF(A{r}="","",A{r})' if r <= 44 else f'=IF(OR(B{r-40}="",B{r-40}="TOTAL"),"",B{r-40})').font = f_sub
wl["F4"].alignment = centro

# ======================= MOVIMIENTOS =======================
wm = wb.create_sheet("Movimientos", 1)
titulo(wm, "Movimientos", "Una fila por ingreso o gasto. Para un pago de cliente, escribe el ID del cobro en la columna «Cobro».")
cols = ["Fecha", "Tipo", "Descripción", "Categoría", "Monto", "Moneda", "Estado", "Método de pago", "Cliente", "Proyecto", "Cobro (ID)", "Notas", "Mes (auto)"]
cabecera(wm, 4, cols, [12, 10, 34, 26, 13, 9, 12, 20, 22, 22, 11, 30, 10])
P, U = 5, 4 + N
for r in range(P, U + 1):
    for c in range(1, 13):
        cel = wm.cell(r, c); cel.fill = fill_in; cel.font = f_norm
    wm.cell(r, 1).number_format = FECHA
    wm.cell(r, 5).number_format = NUM
    m = wm.cell(r, 13, f'=IF(A{r}="","",YEAR(A{r})*100+MONTH(A{r}))'); m.font = f_sub; m.fill = fill_calc
ejemplo = [datetime.date.today(), "Ingreso", "EJEMPLO: edición de reel (bórrame)", "Edición de video", 1500, "BOB", "Cancelado",
           "QR", "", "", "", "Fila de ejemplo: está cancelada, no cuenta en los totales"]
for c, v in enumerate(ejemplo, 1): wm.cell(P, c, v if v != "" else None)
wm.freeze_panes = "B5"
wm.auto_filter.ref = f"A4:M{U}"
lista(wm, f"B{P}:B{U}", '"Ingreso,Gasto"', "Elige Ingreso o Gasto.")
lista(wm, f"D{P}:D{U}", "=Listas!$F$5:$F$84", "Elige una categoría de la hoja Listas.")
lista(wm, f"F{P}:F{U}", '"BOB,USD"', "Elige BOB o USD.")
lista(wm, f"G{P}:G{U}", '"Pagado,Pendiente,Cancelado"', "Elige Pagado, Pendiente o Cancelado.")
lista(wm, f"H{P}:H{U}", "=" + RNG_MET, "Elige un método de la hoja Listas.")
lista(wm, f"I{P}:I{U}", "=" + RNG_CLI, "Añade el cliente en la hoja Listas.")
dvm = DataValidation(type="decimal", operator="greaterThan", formula1="0", allow_blank=True, showErrorMessage=True, error="El monto debe ser mayor que 0.")
wm.add_data_validation(dvm); dvm.add(f"E{P}:E{U}")
dvf = DataValidation(type="date", operator="greaterThan", formula1="36526", allow_blank=True, showErrorMessage=True, error="Escribe una fecha válida.")
wm.add_data_validation(dvf); dvf.add(f"A{P}:A{U}")
wm.conditional_formatting.add(f"A{P}:L{U}", FormulaRule(formula=[f'$G{P}="Cancelado"'], font=Font(color="9A9A9A", strike=True)))
wm.conditional_formatting.add(f"E{P}:E{U}", FormulaRule(formula=[f'$B{P}="Gasto"'], font=Font(color="7A3524")))
wm.conditional_formatting.add(f"G{P}:G{U}", CellIsRule(operator="equal", formula=['"Pendiente"'], fill=PatternFill("solid", fgColor="F1E7CC")))
# Rangos con nombre para fórmulas legibles
M = {k: f"Movimientos!${l}${P}:${l}${U}" for k, l in
     dict(fecha="A", tipo="B", cat="D", monto="E", mon="F", est="G", cli="I", cobro="K", mes="M").items()}

# ======================= COBROS =======================
wc = wb.create_sheet("Cobros", 2)
titulo(wc, "Cobros", "Lo contratado por cada cliente. Los pagos se registran en Movimientos con el ID del cobro: aquí se suman solos.")
cabecera(wc, 4, ["ID", "Cliente", "Proyecto o paquete", "Monto contratado", "Moneda", "Fecha contratación", "Fecha límite de pago",
                 "Pagado", "Saldo pendiente", "Estado", "N.º de pagos", "Notas"], [8, 24, 28, 15, 9, 13, 13, 14, 15, 13, 10, 30])
CP, CU = 5, 304
for r in range(CP, CU + 1):
    for c in (1, 2, 3, 4, 5, 6, 7, 12):
        cel = wc.cell(r, c); cel.fill = fill_in; cel.font = f_norm
    wc.cell(r, 4).number_format = NUM
    wc.cell(r, 6).number_format = FECHA; wc.cell(r, 7).number_format = FECHA
    form = {
        8: f'=IF(A{r}="","",SUMIFS({M["monto"]},{M["cobro"]},A{r},{M["tipo"]},"Ingreso",{M["est"]},"Pagado"))',
        9: f'=IF(OR(A{r}="",D{r}=""),"",MAX(0,D{r}-H{r}))',
        10: f'=IF(OR(A{r}="",D{r}=""),"",IF(I{r}=0,"Pagado",IF(AND(G{r}<>"",TODAY()>G{r}),"Vencido",IF(H{r}>0,"Pago parcial","Pendiente"))))',
        11: f'=IF(A{r}="","",COUNTIFS({M["cobro"]},A{r},{M["tipo"]},"Ingreso",{M["est"]},"Pagado"))',
    }
    for c, f in form.items():
        cel = wc.cell(r, c, f); cel.fill = fill_calc; cel.font = f_bold if c == 9 else f_norm
        if c in (8, 9): cel.number_format = NUM
wc.freeze_panes = "C5"; wc.auto_filter.ref = f"A4:L{CU}"
lista(wc, f"B{CP}:B{CU}", "=" + RNG_CLI, "Añade el cliente en la hoja Listas.")
lista(wc, f"E{CP}:E{CU}", '"BOB,USD"', "Elige BOB o USD.")
dvi = DataValidation(type="custom", formula1=f'COUNTIF($A${CP}:$A${CU},A{CP})=1', allow_blank=True, showErrorMessage=True, error="Ese ID ya existe. Usa uno distinto.")
wc.add_data_validation(dvi); dvi.add(f"A{CP}:A{CU}")
for est, color in (("Pagado", "DCE4CF"), ("Pago parcial", "F1E7CC"), ("Pendiente", "F1E7CC"), ("Vencido", "F2DFD6")):
    wc.conditional_formatting.add(f"J{CP}:J{CU}", CellIsRule(operator="equal", formula=[f'"{est}"'], fill=PatternFill("solid", fgColor=color), font=Font(bold=True)))
wc["A3"] = "Historial de pagos de un cliente: en Movimientos, filtra la columna «Cobro (ID)» por su ID."; wc["A3"].font = f_sub
C = {k: f"Cobros!${l}${CP}:${l}${CU}" for k, l in dict(id="A", cli="B", total="D", mon="E", pag="H", saldo="I", est="J").items()}

# ======================= PRESUPUESTOS =======================
wp = wb.create_sheet("Presupuestos", 3)
titulo(wp, "Presupuestos", "Una fila por mes y categoría. Escribe «TOTAL» en Categoría para el límite de todo el mes. No cuentan los cancelados.")
cabecera(wp, 4, ["Mes (cualquier fecha del mes)", "Categoría", "Moneda", "Límite", "Gastado", "Disponible", "% consumido", "Alerta"],
         [16, 28, 9, 14, 14, 14, 12, 22])
PP, PU = 5, 204
for r in range(PP, PU + 1):
    for c in (1, 2, 3, 4):
        cel = wp.cell(r, c); cel.fill = fill_in; cel.font = f_norm
    wp.cell(r, 1).number_format = 'MM/YYYY'; wp.cell(r, 4).number_format = NUM
    key = f'YEAR(A{r})*100+MONTH(A{r})'
    form = {
        5: f'=IF(OR(A{r}="",B{r}="",C{r}=""),"",IF(B{r}="TOTAL",SUMIFS({M["monto"]},{M["tipo"]},"Gasto",{M["mon"]},C{r},{M["mes"]},{key},{M["est"]},"<>Cancelado"),'
           f'SUMIFS({M["monto"]},{M["tipo"]},"Gasto",{M["mon"]},C{r},{M["mes"]},{key},{M["est"]},"<>Cancelado",{M["cat"]},B{r})))',
        6: f'=IF(OR(E{r}="",D{r}=""),"",D{r}-E{r})',
        7: f'=IF(OR(E{r}="",D{r}="",D{r}=0),"",E{r}/D{r})',
        8: f'=IF(G{r}="","",IF(E{r}>D{r},"⚠ Superado",IF(E{r}=D{r},"⚠ Límite alcanzado",IF(G{r}>=0.8,"Cerca del límite","Dentro del límite"))))',
    }
    for c, f in form.items():
        cel = wp.cell(r, c, f); cel.fill = fill_calc; cel.font = f_norm
        cel.number_format = PCT if c == 7 else NUM
wp.freeze_panes = "C5"; wp.auto_filter.ref = f"A4:H{PU}"
lista(wp, f"B{PP}:B{PU}", "=Listas!$B$5:$B$44", "Elige una categoría de gasto o TOTAL.")
wl["B4"].value = "Categorías de gasto"
# «TOTAL» como opción: se añade al final de la lista de gastos (celda B44)
wl["B44"] = "TOTAL"; wl["B44"].fill = fill_calc
lista(wp, f"C{PP}:C{PU}", '"BOB,USD"', "Elige BOB o USD.")
for txt, color in (("⚠ Superado", "F2DFD6"), ("⚠ Límite alcanzado", "F2DFD6"), ("Cerca del límite", "F1E7CC"), ("Dentro del límite", "DCE4CF")):
    wp.conditional_formatting.add(f"H{PP}:H{PU}", CellIsRule(operator="equal", formula=[f'"{txt}"'], fill=PatternFill("solid", fgColor=color), font=Font(bold=True)))
wp.conditional_formatting.add(f"F{PP}:F{PU}", CellIsRule(operator="lessThan", formula=["0"], font=Font(color="9B4630", bold=True)))

# ======================= RECURRENTES =======================
wr = wb.create_sheet("Recurrentes", 4)
titulo(wr, "Costos recurrentes", "Suscripciones y pagos fijos. Son previsiones: no cuentan como gasto hasta que registras el pago en Movimientos.")
cabecera(wr, 7, ["Servicio", "Categoría", "Monto", "Moneda", "Frecuencia", "Próximo cobro", "Estado", "Notas",
                 "Costo mensual est.", "Costo anual est.", "Días para el cobro"], [28, 26, 12, 9, 12, 13, 11, 28, 15, 15, 12])
RP, RU = 8, 107
for r in range(RP, RU + 1):
    for c in range(1, 9):
        cel = wr.cell(r, c); cel.fill = fill_in; cel.font = f_norm
    wr.cell(r, 3).number_format = NUM; wr.cell(r, 6).number_format = FECHA
    fac = f'IF(E{r}="Semanal",52/12,IF(E{r}="Mensual",1,IF(E{r}="Trimestral",1/3,IF(E{r}="Anual",1/12,0))))'
    form = {9: f'=IF(OR(A{r}="",C{r}="",G{r}<>"Activo"),"",C{r}*{fac})',
            10: f'=IF(I{r}="","",I{r}*12)',
            11: f'=IF(OR(F{r}="",G{r}<>"Activo"),"",F{r}-TODAY())'}
    for c, f in form.items():
        cel = wr.cell(r, c, f); cel.fill = fill_calc; cel.font = f_norm; cel.number_format = '0' if c == 11 else NUM
wr.freeze_panes = "B8"; wr.auto_filter.ref = f"A7:K{RU}"
lista(wr, f"B{RP}:B{RU}", "=" + RNG_GAS, "Elige una categoría de gasto.")
lista(wr, f"D{RP}:D{RU}", '"BOB,USD"', "Elige BOB o USD.")
lista(wr, f"E{RP}:E{RU}", '"Semanal,Mensual,Trimestral,Anual"', "Elige la frecuencia.")
lista(wr, f"G{RP}:G{RU}", '"Activo,Pausado,Cancelado"', "Elige el estado.")
wr.conditional_formatting.add(f"K{RP}:K{RU}", CellIsRule(operator="between", formula=["0", "7"], fill=PatternFill("solid", fgColor="F1E7CC"), font=Font(bold=True)))
wr.conditional_formatting.add(f"K{RP}:K{RU}", CellIsRule(operator="lessThan", formula=["0"], fill=PatternFill("solid", fgColor="F2DFD6"), font=Font(bold=True)))
# Totales arriba
for i, (et, f_bs, f_us) in enumerate([
    ("Suscripciones activas", f'=COUNTIFS($G${RP}:$G${RU},"Activo",$D${RP}:$D${RU},"BOB")', f'=COUNTIFS($G${RP}:$G${RU},"Activo",$D${RP}:$D${RU},"USD")'),
    ("Costo mensual estimado", f'=SUMIFS($I${RP}:$I${RU},$D${RP}:$D${RU},"BOB")', f'=SUMIFS($I${RP}:$I${RU},$D${RP}:$D${RU},"USD")'),
    ("Costo anual estimado", f'=SUMIFS($J${RP}:$J${RU},$D${RP}:$D${RU},"BOB")', f'=SUMIFS($J${RP}:$J${RU},$D${RP}:$D${RU},"USD")'),
]):
    r = 3 + i
    wr.cell(r, 9, et).font = f_bold
    a = wr.cell(r, 10, f_bs); b = wr.cell(r, 11, f_us)
    for cel in (a, b):
        cel.fill = fill_kpi; cel.font = f_bold
    a.number_format = '0' if i == 0 else BS; b.number_format = '0' if i == 0 else USD
wr["J2"] = "En Bs"; wr["K2"] = "En US$"
for k in ("J2", "K2"): wr[k].font = f_bold; wr[k].alignment = centro

# ======================= RESUMEN =======================
wsr = wb.create_sheet("Resumen", 1)
titulo(wsr, "Resumen del mes", "Todo se calcula con lo que registras. Sin datos, verás guiones: empieza por la hoja Movimientos.")
for col, w in zip("ABCDEFGH", [30, 16, 16, 18, 16, 16, 16, 16]): wsr.column_dimensions[col].width = w
wsr["A4"] = "Mes a revisar (escribe cualquier fecha de ese mes)"; wsr["A4"].font = f_bold
wsr["C4"] = "=TODAY()"; wsr["C4"].fill = fill_in; wsr["C4"].number_format = 'MMMM YYYY'; wsr["C4"].font = f_bold
wsr["C4"].comment = Comment("Por defecto muestra el mes actual. Escribe una fecha (p. ej. 15/10/2026) para ver otro mes.", "Finanzas")
wsr["A5"] = "Tipo de cambio manual (Bs por 1 US$, opcional)"; wsr["A5"].font = f_bold
wsr["C5"].fill = fill_in; wsr["C5"].number_format = '0.00'
wsr["C5"].comment = Comment("Déjalo vacío si no quieres convertir. Solo se usa para la columna «Total en Bs». Escribe el tipo que tú uses.", "Finanzas")
wsr["E4"] = "Clave mes"; wsr["F4"] = "=YEAR(C4)*100+MONTH(C4)"
wsr["E5"] = "Mes anterior"; wsr["F5"] = "=YEAR(DATE(YEAR(C4),MONTH(C4)-1,1))*100+MONTH(DATE(YEAR(C4),MONTH(C4)-1,1))"
for k in ("E4", "E5", "F4", "F5"): wsr[k].font = f_sub
cabecera(wsr, 7, ["Concepto", "Bs", "US$", "Total en Bs (con tu TC)", "Mes anterior Bs", "Mes anterior US$", "Variación Bs"])
def s_mes(mon, key, extra): return f'SUMIFS({M["monto"]},{M["mon"]},"{mon}",{M["mes"]},{key}{extra})'
filas = [
    ("Ingresos del mes", ',{t},"Ingreso",{e},"<>Cancelado"'),
    ("Gastos del mes", ',{t},"Gasto",{e},"<>Cancelado"'),
    ("Balance neto del mes", None),
    ("Dinero recibido realmente", ',{t},"Ingreso",{e},"Pagado"'),
]
for i, (et, ex) in enumerate(filas):
    r = 8 + i
    wsr.cell(r, 1, et).font = f_bold
    for col, mon, key in ((2, "BOB", "$F$4"), (3, "USD", "$F$4"), (5, "BOB", "$F$5"), (6, "USD", "$F$5")):
        L = wsr.cell(r, col).column_letter
        if ex is None:
            f = f"={L}8-{L}9"
        else:
            f = "=" + s_mes(mon, key, ex.format(t=M["tipo"], e=M["est"]))
        cel = wsr.cell(r, col, f)
        cel.number_format = BS if mon == "BOB" else USD
    wsr.cell(r, 4, f'=IF($C$5>0,B{r}+C{r}*$C$5,"Define TC")').number_format = BS
    wsr.cell(r, 7, f'=IF(E{r}=0,"-",(B{r}-E{r})/ABS(E{r}))').number_format = '+0%;-0%;0%'
r = 12
wsr.cell(r, 1, "Por cobrar (a la fecha)").font = f_bold
for col, mon in ((2, "BOB"), (3, "USD")):
    f = (f'=SUMIFS({C["saldo"]},{C["mon"]},"{mon}")+SUMIFS({M["monto"]},{M["tipo"]},"Ingreso",{M["est"]},"Pendiente",{M["mon"]},"{mon}",{M["cobro"]},"")')
    wsr.cell(r, col, f).number_format = BS if mon == "BOB" else USD
wsr.cell(r, 4, f'=IF($C$5>0,B{r}+C{r}*$C$5,"Define TC")').number_format = BS
r = 13
wsr.cell(r, 1, "Gastos pendientes de pagar (a la fecha)").font = f_bold
for col, mon in ((2, "BOB"), (3, "USD")):
    wsr.cell(r, col, f'=SUMIFS({M["monto"]},{M["tipo"]},"Gasto",{M["est"]},"Pendiente",{M["mon"]},"{mon}")').number_format = BS if mon == "BOB" else USD
wsr.cell(r, 4, f'=IF($C$5>0,B{r}+C{r}*$C$5,"Define TC")').number_format = BS
for rr in range(8, 14):
    for cc in range(1, 8):
        cel = wsr.cell(rr, cc); cel.border = borde
        if cc > 1: cel.fill = fill_kpi if rr == 10 else fill_calc; cel.font = f_bold if rr == 10 else f_norm
wsr.conditional_formatting.add("B10:D10", CellIsRule(operator="lessThan", formula=["0"], font=Font(color="9B4630", bold=True)))
wsr["A14"] = "Cobros vencidos"; wsr["A14"].font = f_bold
wsr["B14"] = f'=COUNTIF({C["est"]},"Vencido")'; wsr["B14"].fill = fill_calc
wsr.conditional_formatting.add("B14", CellIsRule(operator="greaterThan", formula=["0"], fill=PatternFill("solid", fgColor="F2DFD6"), font=Font(bold=True, color="9B4630")))

# Últimos 12 meses
wsr["A16"] = "Ingresos y gastos · últimos 12 meses"; wsr["A16"].font = f_sec
cabecera_r = ["Mes", "Ingresos Bs", "Gastos Bs", "Balance Bs", "Ingresos US$", "Gastos US$", "Balance US$"]
for i, t in enumerate(cabecera_r, 1):
    c = wsr.cell(17, i, t); c.font = f_cab; c.fill = fill_cab; c.alignment = centro
for k in range(12):
    r = 18 + k
    d = wsr.cell(r, 1, f"=DATE(YEAR($C$4),MONTH($C$4)-{11 - k},1)"); d.number_format = 'MMM YYYY'
    key = f"(YEAR(A{r})*100+MONTH(A{r}))"
    for col, mon, tipo in ((2, "BOB", "Ingreso"), (3, "BOB", "Gasto"), (5, "USD", "Ingreso"), (6, "USD", "Gasto")):
        wsr.cell(r, col, f'=SUMIFS({M["monto"]},{M["tipo"]},"{tipo}",{M["mon"]},"{mon}",{M["mes"]},{key},{M["est"]},"<>Cancelado")').number_format = BS if mon == "BOB" else USD
    wsr.cell(r, 4, f"=B{r}-C{r}").number_format = BS
    wsr.cell(r, 7, f"=E{r}-F{r}").number_format = USD
    for cc in range(1, 8): wsr.cell(r, cc).fill = fill_calc; wsr.cell(r, cc).font = f_norm; wsr.cell(r, cc).border = borde
ch = BarChart(); ch.type = "col"; ch.title = "Ingresos y gastos (Bs)"; ch.height = 7.5; ch.width = 17
ch.add_data(Reference(wsr, min_col=2, max_col=3, min_row=17, max_row=29), titles_from_data=True)
ch.set_categories(Reference(wsr, min_col=1, min_row=18, max_row=29))
ch.roundedCorners = False; ch.legend.position = "b"; ch.legend.overlay = False
ch.x_axis.delete = False; ch.y_axis.delete = False; ch.y_axis.numFmt = '#,##0'
ch.series[0].graphicalProperties.solidFill = OLIVA; ch.series[1].graphicalProperties.solidFill = SALVIA
ch.gapWidth = 60
wsr.add_chart(ch, "A31")

# Gastos por categoría del mes
wsr["I16"] = "Gastos del mes por categoría"; wsr["I16"].font = f_sec
for i, t in enumerate(["Categoría", "Bs", "US$", "% de Bs"], 9):
    c = wsr.cell(17, i, t); c.font = f_cab; c.fill = fill_cab; c.alignment = centro
wsr.column_dimensions["I"].width = 28
for col in "JKL": wsr.column_dimensions[col].width = 14
for k in range(20):
    r = 18 + k
    wsr.cell(r, 9, f'=IF(Listas!B{5 + k}="","",IF(Listas!B{5 + k}="TOTAL","",Listas!B{5 + k}))')
    for col, mon in ((10, "BOB"), (11, "USD")):
        wsr.cell(r, col, f'=IF(I{r}="","",SUMIFS({M["monto"]},{M["tipo"]},"Gasto",{M["cat"]},I{r},{M["mon"]},"{mon}",{M["mes"]},$F$4,{M["est"]},"<>Cancelado"))').number_format = BS if mon == "BOB" else USD
    wsr.cell(r, 12, f'=IF(OR(I{r}="",$B$9=0),"",J{r}/$B$9)').number_format = PCT
    for cc in range(9, 13): wsr.cell(r, cc).fill = fill_calc; wsr.cell(r, cc).font = f_norm; wsr.cell(r, cc).border = borde
wsr.freeze_panes = "A7"

# ======================= REPORTES =======================
wrp = wb.create_sheet("Reportes", 5)
titulo(wrp, "Reportes", "Elige el período. Se compara con el período anterior de la misma duración.")
for col, w in zip("ABCDEFG", [30, 16, 16, 16, 16, 16, 14]): wrp.column_dimensions[col].width = w
wrp["A4"] = "Desde"; wrp["A5"] = "Hasta"
wrp["B4"] = "=DATE(YEAR(TODAY()),MONTH(TODAY())-5,1)"; wrp["B5"] = "=DATE(YEAR(TODAY()),MONTH(TODAY())+1,0)"
for k in ("B4", "B5"): wrp[k].fill = fill_in; wrp[k].number_format = FECHA; wrp[k].font = f_bold
for k in ("A4", "A5"): wrp[k].font = f_bold
wrp["C4"] = "Período anterior desde"; wrp["D4"] = "=B4-(B5-B4+1)"
wrp["C5"] = "Período anterior hasta"; wrp["D5"] = "=B4-1"
for k in ("C4", "C5"): wrp[k].font = f_sub
for k in ("D4", "D5"): wrp[k].number_format = FECHA; wrp[k].font = f_sub
wrp["B4"].comment = Comment("Por defecto: últimos 6 meses. Escribe tus propias fechas.", "Finanzas")
cabecera(wrp, 7, ["Concepto", "Este período Bs", "Anterior Bs", "Variación Bs", "Este período US$", "Anterior US$", "Variación US$"])
def s_rng(mon, d, h, ex): return f'SUMIFS({M["monto"]},{M["mon"]},"{mon}",{M["fecha"]},">="&{d},{M["fecha"]},"<="&{h}{ex})'
for i, (et, ex) in enumerate([("Ingresos", ',{t},"Ingreso",{e},"<>Cancelado"'), ("Gastos", ',{t},"Gasto",{e},"<>Cancelado"'),
                              ("Balance", None), ("Recibido", ',{t},"Ingreso",{e},"Pagado"')]):
    r = 8 + i
    wrp.cell(r, 1, et).font = f_bold
    for col, mon, d, h in ((2, "BOB", "$B$4", "$B$5"), (3, "BOB", "$D$4", "$D$5"), (5, "USD", "$B$4", "$B$5"), (6, "USD", "$D$4", "$D$5")):
        L = wrp.cell(r, col).column_letter
        f = f"={L}8-{L}9" if ex is None else "=" + s_rng(mon, d, h, ex.format(t=M["tipo"], e=M["est"]))
        wrp.cell(r, col, f).number_format = BS if mon == "BOB" else USD
    wrp.cell(r, 4, f'=IF(C{r}=0,"-",(B{r}-C{r})/ABS(C{r}))').number_format = '+0%;-0%;0%'
    wrp.cell(r, 7, f'=IF(F{r}=0,"-",(E{r}-F{r})/ABS(F{r}))').number_format = '+0%;-0%;0%'
    for cc in range(2, 8): wrp.cell(r, cc).fill = fill_calc; wrp.cell(r, cc).font = f_norm; wrp.cell(r, cc).border = borde
wrp["A13"] = "Ingresos por cliente"; wrp["A13"].font = f_sec
for i, t in enumerate(["Cliente", "Bs", "US$"], 1):
    c = wrp.cell(14, i, t); c.font = f_cab; c.fill = fill_cab; c.alignment = centro
wrp["E13"] = "Gastos por categoría"; wrp["E13"].font = f_sec
for i, t in enumerate(["Categoría", "Bs", "US$"], 5):
    c = wrp.cell(14, i, t); c.font = f_cab; c.fill = fill_cab; c.alignment = centro
wrp.column_dimensions["E"].width = 28
for k in range(40):
    r = 15 + k
    wrp.cell(r, 1, f'=IF(Listas!D{5 + k}="","",Listas!D{5 + k})')
    for col, mon in ((2, "BOB"), (3, "USD")):
        # Ingresos con cliente en el movimiento
        wrp.cell(r, col, f'=IF(A{r}="","",{s_rng(mon, "$B$4", "$B$5", "," + M["tipo"] + ",\"Ingreso\"," + M["est"] + ",\"<>Cancelado\"," + M["cli"] + ",A" + str(r))})').number_format = BS if mon == "BOB" else USD
    if k < 20:
        wrp.cell(r, 5, f'=IF(OR(Listas!B{5 + k}="",Listas!B{5 + k}="TOTAL"),"",Listas!B{5 + k})')
        for col, mon in ((6, "BOB"), (7, "USD")):
            wrp.cell(r, col, f'=IF(E{r}="","",{s_rng(mon, "$B$4", "$B$5", "," + M["tipo"] + ",\"Gasto\"," + M["est"] + ",\"<>Cancelado\"," + M["cat"] + ",E" + str(r))})').number_format = BS if mon == "BOB" else USD
    for cc in (1, 2, 3) + ((5, 6, 7) if k < 20 else ()):
        wrp.cell(r, cc).fill = fill_calc; wrp.cell(r, cc).font = f_norm; wrp.cell(r, cc).border = borde
wrp["A56"] = "Cliente: en los pagos de cobros escribe también el cliente en Movimientos para que aparezca aquí."; wrp["A56"].font = f_sub

for w in wb.worksheets:
    w.sheet_view.showGridLines = False
    w.sheet_properties.tabColor = OLIVA if w.title in ("Resumen", "Movimientos") else SALVIA
wb.active = 0
wb.save(OUT)
print("ok", OUT)
