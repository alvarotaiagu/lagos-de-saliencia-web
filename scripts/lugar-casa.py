# La casa de Lagos de Saliencia: el GPS de Turismo Asturias comprobado contra el Catastro y la ortofoto PNOA.
# Salida: data/lugar-casa.json  { lat, lon, cota, catastro, fuente, … }  (contrato del ENCARGO; lo usan Web y el 3D)
#         ref/raw/lugar-casa-orto.jpg  (la ortofoto con los edificios del Catastro encima: la prueba a ojo)
#
# Cómo se ha encontrado (2026-11-27; detalle en LUGAR.md, «La casa»):
#   1. Edificios del Catastro (INSPIRE wfsBU) en 490 × 490 m alrededor del GPS de Turismo Asturias y su ficha
#      (Consulta_DNPRC) uno a uno: solo dos tienen uso «Ocio y Hostelería». Uno es el Albergue de Saliencia
#      (LG Saliencia 23, con el nodo del albergue de OSM encima); el otro, LG Saliencia 12, es la casa.
#   2. Su ficha cuadra con las fotos: reforma de 2007, 399 m² de uso hotelero en semisótano, baja, primera y
#      bajo cubierta (los dos apartamentos abuhardillados).
#   3. La planta (BuildingPart) cuadra con la fachada: 13 × 8 m, una banda de ~1,2 m en voladizo en la fachada
#      suroeste (la galería) con dos «dientes» de tres plantas (las buhardillas sobre la galería); el GPS de
#      Turismo Asturias cae en la plaza, delante de esa fachada; la peña caliza al nordeste (detrás, como en la foto).
#
# Uso: python -I -X utf8 scripts/lugar-casa.py
import json, math, re, runpy, time, pathlib
import numpy as np
from PIL import ImageDraw

C = runpy.run_path(str(pathlib.Path(__file__).with_name('lugar-comun.py')))
R, CACHE, DATA, bajar, altura_geo, haversine = C['R'], C['CACHE'], C['DATA'], C['bajar'], C['altura_geo'], C['haversine']

GPS_TA = (43.0881539, -6.1432806)            # Turismo Asturias, ficha AR0517 (ref/raw/ta.html)
RC = 'C00301200QH37C'                        # LG Saliencia 12(A)
RC_HORREO = 'C00309600QH37C'                 # LG Saliencia 96(A): almacén de 27 m², 1 planta, delante a la derecha


def dnprc(rc):
    url = 'https://ovc.catastro.meh.es/ovcservweb/OVCSWLocalizacionRC/OVCCallejero.asmx/Consulta_DNPRC?Provincia=&Municipio=&RC=' + rc
    return bajar(url, CACHE / f'dnprc-{rc}.xml', minimo=300, espera=2).decode('utf-8', 'replace')


# ------------------------------------------------------------------ 1. los edificios con uso hotelero cerca del GPS
la_g, lo_g = GPS_TA
xml = C['wfs_bu']('BU:Building', la_g - 0.0022, lo_g - 0.0030, la_g + 0.0022, lo_g + 0.0030, 'bu-saliencia.xml')
hoteleros = []
for e in C['poligonos'](xml):
    rc = e['id'][:14]
    x = dnprc(rc)
    usos = set(re.findall(r'<luso>([^<]+)</luso>', x))
    if any('Hosteler' in u for u in usos):
        la, lo, a = C['centro_geo'](e['anillos'][0])
        hoteleros.append((rc, re.search(r'<ldt>([^<]+)', x).group(1), round(float(haversine(la_g, lo_g, la, lo)))))
print('edificios de uso hotelero en la caja:', hoteleros)
assert RC in [h[0] for h in hoteleros]

# ------------------------------------------------------------------ 2. la ficha de la casa
x = dnprc(RC)
ficha = {
    'direccion': re.search(r'<ldt>([^<]+)', x).group(1).strip(),
    'uso': re.search(r'<luso>([^<]+)', x).group(1),
    'm2Construidos': int(re.search(r'<sfc>([^<]+)', x).group(1)),
    'ano': int(re.search(r'<ant>([^<]+)', x).group(1)),
    'plantas': [{'planta': pt, 'uso': lcd, 'm2': int(stl)} for lcd, pt, stl in
                re.findall(r'<lcd>([^<]+)</lcd>.*?<pt>([^<]+)</pt>.*?<stl>([^<]+)</stl>', x, re.S)],
}
print('ficha:', ficha)

# ------------------------------------------------------------------ 3. la planta (BuildingPart) en metros locales
xml_p = C['wfs_bu']('BU:BuildingPart', la_g - 0.0006, lo_g - 0.0008, la_g + 0.0006, lo_g + 0.0008, 'bp-casa.xml')
partes = [p for p in C['poligonos'](xml_p) if p['id'].startswith(RC)]
horreo = [p for p in C['poligonos'](xml_p) if p['id'].startswith(RC_HORREO)]
# centro: el del cuerpo de cuatro plantas (part1) ponderado con el resto de partes por superficie
A = sla = slo = 0.0
for p in partes:
    la, lo, a = C['centro_geo'](p['anillos'][0])
    A += a; sla += la * a; slo += lo * a
LAT, LON = sla / A, slo / A
k = 111320 * math.cos(math.radians(LAT))
loc = lambda la, lo: [round((lo - LON) * k, 2), round((LAT - la) * 110950, 2)]       # x al este, z al sur

# la fachada principal: el lado largo del cuerpo de 4 plantas que mira a la plaza (suroeste)
cuerpo = max(partes, key=lambda p: (p['pisos'] or 0, len(p['anillos'][0])))
P = np.array([loc(*q) for q in cuerpo['anillos'][0][:-1]])
mejor = None
for i in range(len(P)):                                     # rectángulo mínimo orientado
    a, b = P[i], P[(i + 1) % len(P)]
    u = (b - a) / max(np.hypot(*(b - a)), 1e-9); n = np.array([-u[1], u[0]])
    pu, pn = P @ u, P @ n
    area = (pu.max() - pu.min()) * (pn.max() - pn.min())
    if mejor is None or area < mejor[0]:
        mejor = (area, u, n, pu.max() - pu.min(), pn.max() - pn.min())
_, u, n, largo, fondo = mejor
if largo < fondo: u, n, largo, fondo = n, -u, fondo, largo
# la normal que apunta al GPS de Turismo Asturias (en la plaza, delante) es la de la fachada
g = np.array(loc(*GPS_TA))
if g @ n < 0: n = -n
rumbo = (math.degrees(math.atan2(n[0], -n[1])) + 360) % 360       # x este, z sur → acimut desde el norte
print(f'casa: {LAT:.6f}, {LON:.6f} · cuerpo {largo:.1f} × {fondo:.1f} m · fachada al {rumbo:.0f}° · {len(partes)} partes · GPS de Turismo Asturias a {np.hypot(*g):.1f} m, delante de la fachada')

COTA = float(altura_geo([LAT], [LON])[0])
d_gps = float(haversine(GPS_TA[0], GPS_TA[1], LAT, LON))

# hórreo (probable): almacén de 27 m² y una planta, de 1945, 14 m al sur, delante a la derecha de la fachada como en las fotos
x_h = dnprc(RC_HORREO)
hor = None
if horreo:
    an = horreo[0]['anillos'][0]
    la_h, lo_h, a_h = C['centro_geo'](an)
    hor = {'catastro': RC_HORREO, 'probable': True, 'uso': re.search(r'<lcd>([^<]+)', x_h).group(1), 'm2': round(a_h),
           'planta': [loc(*q) for q in an[:-1]], 'nota': 'Almacén de una planta de 27 m² donde las fotos enseñan el hórreo (delante a la derecha). Que sea el hórreo es deducción, no dato del Catastro.'}

casa = {
    'lat': round(LAT, 6), 'lon': round(LON, 6), 'cota': round(COTA),
    'catastro': RC,
    'fuente': 'Dirección General del Catastro (INSPIRE wfsBU y Consulta_DNPRC, 2026-11-27); ortofoto PNOA (© IGN, CC BY 4.0); '
              'cota del MDT05 del IGN (CC BY 4.0). Comprobación en LUGAR.md, «La casa».',
    'nombre': 'Lagos de Saliencia',
    'direccion': 'La Torre s/n, 33840 Saliencia (Somiedo). En el Catastro: ' + ficha['direccion'],
    'catastroFicha': ficha,
    'gpsTurismoAsturias': {'lat': GPS_TA[0], 'lon': GPS_TA[1], 'aMetros': round(d_gps, 1),
                           'nota': 'Cae en la plaza, delante de la fachada principal de esta casa: es la casa buena.'},
    'fachada': {'rumbo': round(rumbo), 'nota': 'acimut hacia el que mira la fachada de la galería (suroeste, a la plaza)'},
    'cuerpo': {'largo': round(float(largo), 1), 'fondo': round(float(fondo), 1)},
    'planta': [{'id': p['id'], 'pisos': p['pisos'], 'anillo': [loc(*q) for q in p['anillos'][0][:-1]]} for p in partes],
    'horreo': hor,
    'coordenadas': 'planta y hórreo en metros desde el centro de la casa: x al este, z al sur',
}
(DATA / 'lugar-casa.json').write_text(json.dumps(casa, ensure_ascii=False, indent=1), encoding='utf-8')
print('escrito data/lugar-casa.json · cota', round(COTA), 'm')

# ------------------------------------------------------------------ la prueba a ojo: ortofoto z19 con el Catastro encima
M = 45
dla = M / 110950; dlo = M / k
S, N, O, E = LAT - dla, LAT + dla, LON - dlo, LON + dlo
W = 900
im = C['orto_geo'](S, N, O, E, 19, W, W).convert('RGB')
d = ImageDraw.Draw(im)
px = lambda la, lo: ((lo - O) / (E - O) * W, (N - la) / (N - S) * W)
for e in C['poligonos'](xml):
    rc = e['id'][:14]
    col = (255, 40, 40) if rc == RC else (90, 200, 255) if rc == RC_HORREO else (255, 255, 0)
    d.line([px(*q) for q in e['anillos'][0]], fill=col, width=3 if rc in (RC, RC_HORREO) else 1)
x0, y0 = px(*GPS_TA)
d.ellipse([x0 - 6, y0 - 6, x0 + 6, y0 + 6], outline=(0, 255, 255), width=3)
d.text((8, 8), 'Rojo: C00301200QH37C (la casa) · azul: C00309600QH37C (hórreo probable) · círculo: GPS de Turismo Asturias · 0,1 m/px · PNOA © IGN', fill=(255, 255, 255))
im.save(R / 'ref' / 'raw' / 'lugar-casa-orto.jpg', quality=88)
print('escrito ref/raw/lugar-casa-orto.jpg')
