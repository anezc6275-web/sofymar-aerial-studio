"""Crea «Finanzas Cali Añez.xlsx»: archivo de finanzas en bolivianos, pensado para el celular
(Numbers o Excel en iPhone). Uso: python3 crear-libro-finanzas.py salida.xlsx"""
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.formatting.rule import FormulaRule, CellIsRule
from openpyxl.chart import BarChart, Reference
from openpyxl.comments import Comment
import datetime, sys

OUT = sys.argv[1]
# Identidad del portafolio: blanco editorial, tinta casi negra, grises y el rojo REC solo para avisos
OLIVA, SALVIA, MARFIL, ARENA, CARBON = "111214", "8A8D94", "F5F5F3", "ECEBE8", "111214"
REC = "C8102E"
F = "Arial"
f_tit = Font(name=F, size=20, bold=True, color=OLIVA)
f_sub = Font(name=F, size=11, italic=True, color="6B6E76")
f_cab = Font(name=F, size=11, bold=True, color="FFFFFF")
f_norm = Font(name=F, size=12, color=CARBON)
f_bold = Font(name=F, size=12, bold=True, color=CARBON)
f_big = Font(name=F, size=16, bold=True, color=CARBON)
f_big_claro = Font(name=F, size=16, bold=True, color="FFFFFF")
f_sec = Font(name=F, size=13, bold=True, color=OLIVA)
fill_cab = PatternFill("solid", fgColor=OLIVA)
fill_in = PatternFill("solid", fgColor="FFFFFF")    # escribe aquí (blanco)
fill_calc = PatternFill("solid", fgColor=MARFIL)    # se calcula solo
fill_kpi = PatternFill("solid", fgColor=ARENA)
fill_clave = PatternFill("solid", fgColor=OLIVA)
borde = Border(bottom=Side(style="thin", color=ARENA))
envolver = Alignment(wrap_text=True, vertical="center")
centro = Alignment(horizontal="center", vertical="center", wrap_text=True)
BS = '"Bs" #,##0.00;-"Bs" #,##0.00;"Bs" 0'
NUM, FECHA, MES, PCT = '#,##0.00', 'DD/MM/YY', 'MMM YYYY', '0%'
ALERTA = (("Superado", "F6D5DA"), ("Límite alcanzado", "F6D5DA"), ("Cerca del límite", "EFEDE6"), ("Bien", "FFFFFF"))

CAT_ING = ["Producción audiovisual", "Edición de video", "Grabación", "Fotografía", "Publicidad", "Gestión de contenido", "Otros servicios"]
CAT_GAS = ["Software y suscripciones", "Equipos audiovisuales", "Transporte", "Alimentación de producción", "Alquiler",
           "Personal y colaboradores", "Marketing y publicidad", "Servicios", "Mantenimiento", "Otros"]
METODOS = ["QR", "Transferencia", "Efectivo", "Tarjeta", "Otro"]

wb = Workbook()

def cabecera(ws, fila, textos, anchos):
    for i, (t, w) in enumerate(zip(textos, anchos), 1):
        c = ws.cell(fila, i, t); c.font = f_cab; c.fill = fill_cab; c.alignment = centro
        ws.column_dimensions[c.column_letter].width = w
    ws.row_dimensions[fila].height = 34

def titulo(ws, texto, sub):
    ws["A1"] = texto; ws["A1"].font = f_tit
    ws["A2"] = sub; ws["A2"].font = f_sub; ws["A2"].alignment = Alignment(wrap_text=True, vertical="top")
    ws.row_dimensions[1].height = 30; ws.row_dimensions[2].height = 44

def lista(ws, rango, origen, msg):
    dv = DataValidation(type="list", formula1=origen, allow_blank=True, showErrorMessage=True, errorTitle="Valor no válido", error=msg)
    ws.add_data_validation(dv); dv.add(rango)

caja = Border(*(Side(style="thin", color="C9C9C4"),) * 4)

def entrada(cel, fmt=None):
    cel.fill = fill_in; cel.font = f_norm; cel.border = caja
    if fmt: cel.number_format = fmt

def calculo(cel, f, fmt=BS, fuente=None):
    cel.value = f; cel.fill = fill_calc; cel.font = fuente or f_norm; cel.number_format = fmt; cel.border = borde

# ======================= hojas (en orden de uso en el celular) =======================
wmi = wb.active; wmi.title = "Mi mes"
wm = wb.create_sheet("Movimientos")
wpl = wb.create_sheet("Plan")
wc = wb.create_sheet("Cobros")
wp = wb.create_sheet("Presupuesto")
wr = wb.create_sheet("Recurrentes")
wrp = wb.create_sheet("Reportes")
wl = wb.create_sheet("Listas")
wi = wb.create_sheet("Ayuda")

# ======================= LISTAS =======================
titulo(wl, "Listas", "Cambia, añade o quita lo que quieras. Los desplegables se actualizan solos.")
cabecera(wl, 4, ["Categorías de ingreso", "Categorías de gasto", "Método de pago", "Clientes"], [26, 26, 18, 26])
for col, valores in enumerate([CAT_ING, CAT_GAS, METODOS, []], 1):
    for r in range(5, 45):
        c = wl.cell(r, col, valores[r - 5] if r - 5 < len(valores) else None); entrada(c)
wl["F4"] = "Todas las categorías (automático)"; wl["F4"].font = f_cab; wl["F4"].fill = fill_cab; wl.column_dimensions["F"].width = 28
for r in range(5, 85):
    wl.cell(r, 6, f'=IF(A{r}="","",A{r})' if r <= 44 else f'=IF(B{r - 40}="","",B{r - 40})').font = f_sub

# ======================= MOVIMIENTOS =======================
N = 1000
P, U = 5, 4 + N
titulo(wm, "Movimientos", "Una fila por cada ingreso o gasto, en Bs. Si es el pago de un cliente, pon el ID del cobro (C001…).")
cols = ["Fecha", "Tipo", "Monto (Bs)", "Descripción", "Categoría", "Estado", "Cliente", "Cobro (ID)", "Método", "Notas", "Mes"]
cabecera(wm, 4, cols, [11, 10, 14, 26, 22, 12, 20, 10, 14, 26, 9])
for r in range(P, U + 1):
    for c in range(1, 11): entrada(wm.cell(r, c))
    wm.cell(r, 1).number_format = FECHA; wm.cell(r, 3).number_format = NUM
    m = wm.cell(r, 11, f'=IF(A{r}="","",YEAR(A{r})*100+MONTH(A{r}))'); m.font = f_sub; m.fill = fill_calc
hoy = datetime.date.today()
for c, v in enumerate([hoy, "Ingreso", 1500, "EJEMPLO (bórrame)", "Edición de video", "Cancelado", None, None, "QR",
                       "Fila de ejemplo: está cancelada y no suma"], 1):
    wm.cell(P, c, v)
wm.freeze_panes = "B5"; wm.auto_filter.ref = f"A4:K{U}"
lista(wm, f"B{P}:B{U}", '"Ingreso,Gasto"', "Elige Ingreso o Gasto.")
lista(wm, f"E{P}:E{U}", "=Listas!$F$5:$F$84", "Elige una categoría (puedes crearla en Listas).")
lista(wm, f"F{P}:F{U}", '"Pagado,Pendiente,Cancelado"', "Elige Pagado, Pendiente o Cancelado.")
lista(wm, f"G{P}:G{U}", "=Listas!$D$5:$D$44", "Añade el cliente en la hoja Listas.")
lista(wm, f"I{P}:I{U}", "=Listas!$C$5:$C$44", "Elige un método de pago.")
dv = DataValidation(type="decimal", operator="greaterThan", formula1="0", allow_blank=True, showErrorMessage=True, error="El monto debe ser mayor que 0.")
wm.add_data_validation(dv); dv.add(f"C{P}:C{U}")
wm.conditional_formatting.add(f"A{P}:J{U}", FormulaRule(formula=[f'$F{P}="Cancelado"'], font=Font(color="9A9A9A", strike=True)))
wm.conditional_formatting.add(f"C{P}:C{U}", FormulaRule(formula=[f'$B{P}="Gasto"'], font=Font(color=REC, bold=True)))
wm.conditional_formatting.add(f"C{P}:C{U}", FormulaRule(formula=[f'$B{P}="Ingreso"'], font=Font(color=OLIVA, bold=True)))
wm.conditional_formatting.add(f"F{P}:F{U}", CellIsRule(operator="equal", formula=['"Pendiente"'], fill=PatternFill("solid", fgColor="EFEDE6")))
M = {k: f"Movimientos!${l}${P}:${l}${U}" for k, l in dict(fecha="A", tipo="B", monto="C", cat="E", est="F", cli="G", cobro="H", mes="K").items()}

def suma(extra): return f'SUMIFS({M["monto"]}{extra})'
ING_MES = lambda key: suma(f',{M["tipo"]},"Ingreso",{M["est"]},"<>Cancelado",{M["mes"]},{key}')
GAS_MES = lambda key: suma(f',{M["tipo"]},"Gasto",{M["est"]},"<>Cancelado",{M["mes"]},{key}')
REC_MES = lambda key: suma(f',{M["tipo"]},"Ingreso",{M["est"]},"Pagado",{M["mes"]},{key}')

# ======================= PLAN (meta mensual editable) =======================
titulo(wpl, "Plan del mes", "Cada mes es distinto: escribe y cambia cuando quieras cuánto esperas ganar y cuánto quieres gastar como máximo.")
cabecera(wpl, 4, ["Mes", "Espero ganar", "Máximo a gastar", "Ganado", "Gastado", "Me falta ganar", "Puedo gastar aún"], [11, 15, 15, 14, 14, 15, 15])
PLP, PLU = 5, 40
inicio = datetime.date(hoy.year, 1, 1)
for k in range(PLU - PLP + 1):
    r = PLP + k
    a, m = divmod(inicio.month - 1 + k, 12)
    d = wpl.cell(r, 1, datetime.date(inicio.year + a, m + 1, 1)); d.number_format = MES; d.font = f_bold; d.border = borde
    entrada(wpl.cell(r, 2), NUM); entrada(wpl.cell(r, 3), NUM)
    key = f"(YEAR(A{r})*100+MONTH(A{r}))"
    calculo(wpl.cell(r, 4), "=" + ING_MES(key), NUM)
    calculo(wpl.cell(r, 5), "=" + GAS_MES(key), NUM)
    calculo(wpl.cell(r, 6), f'=IF(B{r}="","",MAX(0,B{r}-D{r}))', NUM)
    calculo(wpl.cell(r, 7), f'=IF(C{r}="","",C{r}-E{r})', NUM)
wpl.freeze_panes = "B5"
wpl.conditional_formatting.add(f"G{PLP}:G{PLU}", CellIsRule(operator="lessThan", formula=["0"], fill=PatternFill("solid", fgColor="F6D5DA"), font=Font(bold=True, color=REC)))
wpl.conditional_formatting.add(f"F{PLP}:F{PLU}", FormulaRule(formula=[f'AND($B{PLP}<>"",$D{PLP}>=$B{PLP})'], fill=PatternFill("solid", fgColor="FFFFFF"), font=Font(bold=True)))
wpl["A42"] = "Si dejas «Espero ganar» o «Máximo a gastar» en blanco, ese mes no tiene meta y no se muestran avisos."; wpl["A42"].font = f_sub
PLAN = {k: f"Plan!${l}${PLP}:${l}${PLU}" for k, l in dict(mes="A", meta="B", tope="C").items()}

# ======================= COBROS =======================
CP, CU = 5, 304
titulo(wc, "Cobros", "Lo que contrata cada cliente. Sus pagos los anotas en Movimientos con el mismo ID: aquí se suman solos.")
cabecera(wc, 4, ["ID", "Cliente", "Total (Bs)", "Pagado", "Saldo", "Estado", "Fecha límite", "Proyecto", "Contratado el", "Pagos", "Notas"],
         [8, 20, 13, 13, 13, 13, 11, 22, 11, 7, 24])
for r in range(CP, CU + 1):
    for c in (1, 2, 3, 7, 8, 9, 11): entrada(wc.cell(r, c))
    wc.cell(r, 3).number_format = NUM; wc.cell(r, 7).number_format = FECHA; wc.cell(r, 9).number_format = FECHA
    calculo(wc.cell(r, 4), f'=IF(A{r}="","",SUMIFS({M["monto"]},{M["cobro"]},A{r},{M["tipo"]},"Ingreso",{M["est"]},"Pagado"))', NUM)
    calculo(wc.cell(r, 5), f'=IF(OR(A{r}="",C{r}=""),"",MAX(0,C{r}-D{r}))', NUM, f_bold)
    calculo(wc.cell(r, 6), f'=IF(OR(A{r}="",C{r}=""),"",IF(E{r}=0,"Pagado",IF(AND(G{r}<>"",TODAY()>G{r}),"Vencido",IF(D{r}>0,"Pago parcial","Pendiente"))))', "@")
    calculo(wc.cell(r, 10), f'=IF(A{r}="","",COUNTIFS({M["cobro"]},A{r},{M["tipo"]},"Ingreso",{M["est"]},"Pagado"))', "0")
wc.freeze_panes = "C5"; wc.auto_filter.ref = f"A4:K{CU}"
lista(wc, f"B{CP}:B{CU}", "=Listas!$D$5:$D$44", "Añade el cliente en la hoja Listas.")
dvi = DataValidation(type="custom", formula1=f'COUNTIF($A${CP}:$A${CU},A{CP})=1', allow_blank=True, showErrorMessage=True, error="Ese ID ya existe. Usa otro.")
wc.add_data_validation(dvi); dvi.add(f"A{CP}:A{CU}")
for est, color in (("Pagado", "FFFFFF"), ("Pago parcial", "EFEDE6"), ("Pendiente", "EFEDE6"), ("Vencido", "F6D5DA")):
    wc.conditional_formatting.add(f"F{CP}:F{CU}", CellIsRule(operator="equal", formula=[f'"{est}"'], fill=PatternFill("solid", fgColor=color), font=Font(bold=True)))
wc["A3"] = "Para ver el historial de pagos de un cliente: en Movimientos filtra «Cobro (ID)»."; wc["A3"].font = f_sub
C = {k: f"Cobros!${l}${CP}:${l}${CU}" for k, l in dict(saldo="E", est="F").items()}

# ======================= PRESUPUESTO POR CATEGORÍA =======================
PP, PU = 5, 204
titulo(wp, "Presupuesto por categoría", "Opcional: límites por categoría para un mes. El límite total del mes va en la hoja Plan.")
cabecera(wp, 4, ["Mes", "Categoría", "Límite", "Gastado", "Me queda", "%", "Aviso"], [10, 22, 13, 13, 13, 8, 15])
for r in range(PP, PU + 1):
    for c in (1, 2, 3): entrada(wp.cell(r, c))
    wp.cell(r, 1).number_format = 'MM/YY'; wp.cell(r, 3).number_format = NUM
    key = f"YEAR(A{r})*100+MONTH(A{r})"
    extra = "," + M["tipo"] + ',"Gasto",' + M["est"] + ',"<>Cancelado",' + M["cat"] + ",B" + str(r) + "," + M["mes"] + "," + key
    calculo(wp.cell(r, 4), f'=IF(OR(A{r}="",B{r}=""),"",{suma(extra)})', NUM)
    calculo(wp.cell(r, 5), f'=IF(OR(D{r}="",C{r}=""),"",C{r}-D{r})', NUM)
    calculo(wp.cell(r, 6), f'=IF(OR(D{r}="",C{r}="",C{r}=0),"",D{r}/C{r})', PCT)
    calculo(wp.cell(r, 7), f'=IF(F{r}="","",IF(D{r}>C{r},"Superado",IF(D{r}=C{r},"Límite alcanzado",IF(F{r}>=0.8,"Cerca del límite","Bien"))))', "@")
wp.freeze_panes = "C5"; wp.auto_filter.ref = f"A4:G{PU}"
lista(wp, f"B{PP}:B{PU}", "=Listas!$B$5:$B$44", "Elige una categoría de gasto.")
for txt, color in ALERTA:
    wp.conditional_formatting.add(f"G{PP}:G{PU}", CellIsRule(operator="equal", formula=[f'"{txt}"'], fill=PatternFill("solid", fgColor=color), font=Font(bold=True)))

# ======================= RECURRENTES =======================
RP, RU = 8, 107
titulo(wr, "Pagos fijos", "Suscripciones y pagos que se repiten. Son un aviso: cuando pagues, anótalo en Movimientos y cambia la fecha del próximo cobro.")
cabecera(wr, 7, ["Servicio", "Monto (Bs)", "Cada", "Próximo cobro", "Faltan (días)", "Estado", "Al mes (aprox.)", "Categoría", "Notas"],
         [22, 13, 12, 12, 10, 11, 14, 22, 24])
for r in range(RP, RU + 1):
    for c in (1, 2, 3, 4, 6, 8, 9): entrada(wr.cell(r, c))
    wr.cell(r, 2).number_format = NUM; wr.cell(r, 4).number_format = FECHA
    fac = f'IF(C{r}="Semana",52/12,IF(C{r}="Mes",1,IF(C{r}="Trimestre",1/3,IF(C{r}="Año",1/12,0))))'
    calculo(wr.cell(r, 5), f'=IF(OR(D{r}="",F{r}<>"Activo"),"",D{r}-TODAY())', "0")
    calculo(wr.cell(r, 7), f'=IF(OR(A{r}="",B{r}="",F{r}<>"Activo"),"",B{r}*{fac})', NUM)
wr.freeze_panes = "B8"; wr.auto_filter.ref = f"A7:I{RU}"
lista(wr, f"C{RP}:C{RU}", '"Semana,Mes,Trimestre,Año"', "Elige cada cuánto se cobra.")
lista(wr, f"F{RP}:F{RU}", '"Activo,Pausado,Cancelado"', "Elige el estado.")
lista(wr, f"H{RP}:H{RU}", "=Listas!$B$5:$B$44", "Elige una categoría de gasto.")
wr.conditional_formatting.add(f"E{RP}:E{RU}", CellIsRule(operator="between", formula=["0", "7"], fill=PatternFill("solid", fgColor="EFEDE6"), font=Font(bold=True)))
wr.conditional_formatting.add(f"E{RP}:E{RU}", CellIsRule(operator="lessThan", formula=["0"], fill=PatternFill("solid", fgColor="F6D5DA"), font=Font(bold=True)))
for i, (et, f, fmt) in enumerate([("Activos", f'=COUNTIF($F${RP}:$F${RU},"Activo")', "0"),
                                  ("Al mes (aprox.)", f"=SUM($G${RP}:$G${RU})", BS),
                                  ("Al año (aprox.)", f"=SUM($G${RP}:$G${RU})*12", BS)]):
    wr.cell(3 + i, 1, et).font = f_bold
    c = wr.cell(3 + i, 2, f); c.fill = fill_kpi; c.font = f_bold; c.number_format = fmt

# ======================= MI MES (pantalla principal, una columna) =======================
ws = wmi
titulo(ws, "Mi mes", "Toca la fecha y escribe cualquier día del mes que quieres ver.")
ws.merge_cells("A2:B2")
ws.column_dimensions["A"].width = 24; ws.column_dimensions["B"].width = 22; ws.column_dimensions["C"].width = 4
ws.column_dimensions["D"].width = 10; ws.column_dimensions["E"].width = 10
ws["A4"] = "Mes"; ws["A4"].font = f_bold
ws["B4"] = "=TODAY()"; entrada(ws["B4"], 'MMM YYYY'); ws["B4"].font = f_bold; ws["B4"].alignment = Alignment(horizontal="center", vertical="center")
ws["B4"].comment = Comment("Muestra el mes actual. Escribe una fecha (p. ej. 15/10/2026) para ver otro mes.", "Finanzas")
ws["D4"] = "=YEAR(B4)*100+MONTH(B4)"; ws["E4"] = "=YEAR(DATE(YEAR(B4),MONTH(B4)-1,1))*100+MONTH(DATE(YEAR(B4),MONTH(B4)-1,1))"
for k in ("D4", "E4"): ws[k].font = Font(name=F, size=8, color="FFFFFF")
ws.row_dimensions[4].height = 30
K, KA = "$D$4", "$E$4"

def bloque(fila, texto):
    c = ws.cell(fila, 1, texto); c.font = f_sec; ws.row_dimensions[fila].height = 26

def linea(fila, et, f, clave=False, fmt=BS):
    a = ws.cell(fila, 1, et); a.font = f_big_claro if clave else f_norm; a.alignment = envolver
    b = ws.cell(fila, 2, f); b.number_format = fmt; b.alignment = Alignment(horizontal="right", vertical="center")
    if clave:
        a.fill = fill_clave; b.fill = fill_clave; b.font = f_big_claro; ws.row_dimensions[fila].height = 38
    else:
        b.font = f_bold; b.fill = fill_calc; a.border = borde; b.border = borde; ws.row_dimensions[fila].height = 24

meta = f'SUMIFS({PLAN["meta"]},{PLAN["mes"]},DATE(YEAR($B$4),MONTH($B$4),1))'
tope = f'SUMIFS({PLAN["tope"]},{PLAN["mes"]},DATE(YEAR($B$4),MONTH($B$4),1))'
bloque(6, "Mi meta de este mes")
linea(7, "Espero ganar", f"={meta}")
linea(8, "Llevo ganado", f"={ING_MES(K)}")
linea(9, "Me falta", f'=IF(B7=0,"Ve a Plan",MAX(0,B7-B8))', clave=True)
linea(10, "Avance de la meta", f'=IF(B7=0,"-",B8/B7)', fmt=PCT)
bloque(12, "Mis gastos de este mes")
linea(13, "Máximo a gastar", f"={tope}")
linea(14, "Llevo gastado", f"={GAS_MES(K)}")
linea(15, "Puedo gastar aún", f'=IF(B13=0,"Ve a Plan",B13-B14)', clave=True)
linea(16, "Aviso", f'=IF(B13=0,"-",IF(B14>B13,"Superado",IF(B14=B13,"Límite alcanzado",IF(B14>=0.8*B13,"Cerca del límite","Bien"))))', fmt="@")
bloque(18, "Resultado")
linea(19, "Me queda", "=B8-B14", clave=True)
linea(20, "Dinero que ya recibí", f"={REC_MES(K)}")
linea(21, "Me deben (a la fecha)", f'=SUMIFS({C["saldo"]},{C["saldo"]},">0")+{suma(chr(44)+M["tipo"]+",\"Ingreso\","+M["est"]+",\"Pendiente\","+M["cobro"]+",\"\"")}')
linea(22, "Debo pagar (a la fecha)", f'={suma(chr(44)+M["tipo"]+",\"Gasto\","+M["est"]+",\"Pendiente\"")}')
linea(23, "Cobros vencidos", f'=COUNTIF({C["est"]},"Vencido")', fmt="0")
bloque(25, "Frente al mes anterior")
linea(26, "Gané el mes anterior", f"={ING_MES(KA)}")
linea(27, "Gasté el mes anterior", f"={GAS_MES(KA)}")
linea(28, "Cambio en lo ganado", f'=IF(B26=0,"-",(B8-B26)/B26)', fmt='+0%;-0%;0%')
for txt, color in ALERTA:
    ws.conditional_formatting.add("B16", CellIsRule(operator="equal", formula=[f'"{txt}"'], fill=PatternFill("solid", fgColor=color)))
ws.conditional_formatting.add("B15", CellIsRule(operator="lessThan", formula=["0"], fill=PatternFill("solid", fgColor=REC)))
ws.conditional_formatting.add("B19", CellIsRule(operator="lessThan", formula=["0"], fill=PatternFill("solid", fgColor=REC)))
ws.conditional_formatting.add("B23", CellIsRule(operator="greaterThan", formula=["0"], fill=PatternFill("solid", fgColor="F6D5DA"), font=Font(bold=True, color=REC)))

bloque(30, "Gastos del mes por categoría")
for k in range(20):
    r = 31 + k
    a = ws.cell(r, 1, f'=IF(Listas!B{5 + k}="","",Listas!B{5 + k})'); a.font = f_norm; a.border = borde
    calculo(ws.cell(r, 2), f'=IF(A{r}="","",SUMIFS({M["monto"]},{M["tipo"]},"Gasto",{M["cat"]},A{r},{M["mes"]},{K},{M["est"]},"<>Cancelado"))', BS)
ws.freeze_panes = "A5"

# ======================= REPORTES =======================
titulo(wrp, "Reportes", "Cambia «Desde» y «Hasta» para ver cualquier período. Debajo, tus últimos 12 meses.")
for col, w in zip("ABCDEF", [24, 15, 15, 15, 15, 14]): wrp.column_dimensions[col].width = w
wrp["A4"] = "Desde"; wrp["A5"] = "Hasta"
wrp["B4"] = "=DATE(YEAR(TODAY()),MONTH(TODAY())-5,1)"; wrp["B5"] = "=DATE(YEAR(TODAY()),MONTH(TODAY())+1,0)"
for k in ("B4", "B5"): entrada(wrp[k], FECHA); wrp[k].font = f_bold
for k in ("A4", "A5"): wrp[k].font = f_bold
wrp["D4"] = "=B4-(B5-B4+1)"; wrp["D5"] = "=B4-1"; wrp["C4"] = "Antes desde"; wrp["C5"] = "Antes hasta"
for k in ("C4", "C5", "D4", "D5"): wrp[k].font = f_sub
wrp["D4"].number_format = FECHA; wrp["D5"].number_format = FECHA
cabecera(wrp, 7, ["Concepto", "Este período", "Período anterior", "Cambio"], [24, 15, 15, 12])
def rango(d, h, ex): return f'SUMIFS({M["monto"]},{M["fecha"]},">="&{d},{M["fecha"]},"<="&{h}{ex})'
for i, (et, ex) in enumerate([("Ganado", f',{M["tipo"]},"Ingreso",{M["est"]},"<>Cancelado"'), ("Gastado", f',{M["tipo"]},"Gasto",{M["est"]},"<>Cancelado"'),
                              ("Me quedó", None), ("Recibido", f',{M["tipo"]},"Ingreso",{M["est"]},"Pagado"')]):
    r = 8 + i
    wrp.cell(r, 1, et).font = f_bold
    for col, d, h in ((2, "$B$4", "$B$5"), (3, "$D$4", "$D$5")):
        L = wrp.cell(r, col).column_letter
        calculo(wrp.cell(r, col), f"={L}8-{L}9" if ex is None else "=" + rango(d, h, ex))
    calculo(wrp.cell(r, 4), f'=IF(C{r}=0,"-",(B{r}-C{r})/ABS(C{r}))', '+0%;-0%;0%')

wrp["A13"] = "Últimos 12 meses"; wrp["A13"].font = f_sec
for i, t in enumerate(["Mes", "Meta", "Ganado", "Gastado", "Me quedó"], 1):
    c = wrp.cell(14, i, t); c.font = f_cab; c.fill = fill_cab; c.alignment = centro
for k in range(12):
    r = 15 + k
    d = wrp.cell(r, 1, f"=DATE(YEAR(TODAY()),MONTH(TODAY())-{11 - k},1)"); d.number_format = MES; d.font = f_norm; d.border = borde
    key = f"(YEAR(A{r})*100+MONTH(A{r}))"
    calculo(wrp.cell(r, 2), f'=SUMIFS({PLAN["meta"]},{PLAN["mes"]},A{r})')
    calculo(wrp.cell(r, 3), "=" + ING_MES(key)); calculo(wrp.cell(r, 4), "=" + GAS_MES(key)); calculo(wrp.cell(r, 5), f"=C{r}-D{r}")
ch = BarChart(); ch.type = "col"; ch.title = "Ganado y gastado (Bs)"; ch.height = 7.5; ch.width = 15
ch.add_data(Reference(wrp, min_col=3, max_col=4, min_row=14, max_row=26), titles_from_data=True)
ch.set_categories(Reference(wrp, min_col=1, min_row=15, max_row=26))
ch.roundedCorners = False; ch.legend.position = "b"; ch.legend.overlay = False
ch.x_axis.delete = False; ch.y_axis.delete = False; ch.y_axis.numFmt = '#,##0'; ch.gapWidth = 60
ch.series[0].graphicalProperties.solidFill = OLIVA; ch.series[1].graphicalProperties.solidFill = SALVIA
wrp.add_chart(ch, "A28")

wrp["A45"] = "Ganado por cliente (en el período)"; wrp["A45"].font = f_sec
wrp["D45"] = "Gastado por categoría"; wrp["D45"].font = f_sec
for i, t in enumerate(["Cliente", "Bs"], 1):
    c = wrp.cell(46, i, t); c.font = f_cab; c.fill = fill_cab
for i, t in enumerate(["Categoría", "Bs"], 4):
    c = wrp.cell(46, i, t); c.font = f_cab; c.fill = fill_cab
wrp.column_dimensions["D"].width = 24
for k in range(40):
    r = 47 + k
    wrp.cell(r, 1, f'=IF(Listas!D{5 + k}="","",Listas!D{5 + k})').font = f_norm
    calculo(wrp.cell(r, 2), f'=IF(A{r}="","",{rango("$B$4", "$B$5", "," + M["tipo"] + ",\"Ingreso\"," + M["est"] + ",\"<>Cancelado\"," + M["cli"] + ",A" + str(r))})')
    if k < 20:
        wrp.cell(r, 4, f'=IF(Listas!B{5 + k}="","",Listas!B{5 + k})').font = f_norm
        calculo(wrp.cell(r, 5), f'=IF(D{r}="","",{rango("$B$4", "$B$5", "," + M["tipo"] + ",\"Gasto\"," + M["est"] + ",\"<>Cancelado\"," + M["cat"] + ",D" + str(r))})')

# ======================= AYUDA =======================
titulo(wi, "Cómo se usa", "Todo en bolivianos. Pensado para el celular.")
wi.column_dimensions["A"].width = 46
pasos = [
    "1. PLAN: escribe cuánto esperas ganar y cuánto quieres gastar como máximo cada mes. Cámbialo cuando quieras: un mes más, otro menos.",
    "2. MOVIMIENTOS: anota cada ingreso o gasto: fecha, tipo y monto. Lo demás es opcional.",
    "3. MI MES: te dice cuánto llevas ganado, cuánto te falta para tu meta, cuánto puedes gastar aún y cuánto te queda.",
    "4. COBROS: lo que contrata cada cliente, con un ID (C001…). Cuando te pague, anótalo en Movimientos como Ingreso con ese ID. El saldo y el estado se calculan solos y el pago no se cuenta dos veces.",
    "5. PAGOS FIJOS (Recurrentes): tus suscripciones. Solo avisan; cuando pagues, anótalo en Movimientos.",
    "6. PRESUPUESTO: límites opcionales por categoría.",
    "7. REPORTES: cualquier período y tus últimos 12 meses con gráfico.",
    "Celdas verde claro: escribe aquí. Celdas color crema: se calculan solas.",
    "Lo que está «Cancelado» no suma. La fila de ejemplo de Movimientos está cancelada: bórrala cuando quieras.",
]
for i, t in enumerate(pasos, 4):
    c = wi.cell(i, 1, t); c.font = f_norm; c.alignment = Alignment(wrap_text=True, vertical="top")
    if t.startswith("Celdas"): c.fill = fill_in
    wi.row_dimensions[i].height = 64

for w in wb.worksheets:
    w.sheet_view.showGridLines = False
    w.sheet_view.zoomScale = 100
    w.sheet_properties.tabColor = OLIVA if w.title in ("Mi mes", "Movimientos", "Plan") else SALVIA
wb.save(OUT)
print("ok", OUT)
