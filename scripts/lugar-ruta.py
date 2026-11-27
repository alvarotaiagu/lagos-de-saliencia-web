# «De casa a los lagos» · la carretera real de Saliencia al Alto de La Farrapona y la senda real a los cuatro lagos.
# Salida: data/lugar-ruta.json (contrato del ENCARGO; lo usan Web en sus textos y «Desde la casa», y el 3D)
#
#   casa       data/lugar-casa.json (Catastro C00301200QH37C; la escribe scripts/lugar-casa.py)
#   carretera  OSRM (perfil de coche, datos de OSM) de la casa al Alto de La Farrapona (nodo «Alto de la Farrapona»,
#              mountain_pass, de OSM): la SD-2 «Saliencia - Límite Provincia de León». km medidos sobre la geometría
#              COMPLETA de OSRM; cota del MDT05 del IGN suavizada ±25 m (en los puentes el MDT da el fondo del río)
#   senda      camino más corto en el grafo de sendas y pistas de OSM, preferida la del PR-AS 15 «Ruta de los Ḷḷagos»
#              (relation 5373049), desde el alto por los cuatro lagos en el orden en que se pasan: La Cueva,
#              Almagrera o La Mina, Cerveriz y Calabazosa o Negro (donde acaba); cota del MDT05 suavizada ±10 m
#   lagos      contornos de OSM (ref/raw/lagos.json, Overpass 2026-11-27); cota del agua = percentil 10 del MDT05
#              dentro del polígono (el agua es lo más bajo y llano); área sobre el contorno
#   farrapona  la subida de la carretera: km, cota, desnivel, pendiente media y máxima (en 1 km y en 200 m)
#
# Uso: python -I -X utf8 scripts/lugar-ruta.py
import heapq, json, math, runpy, time, pathlib
import numpy as np

C = runpy.run_path(str(pathlib.Path(__file__).with_name('lugar-comun.py')))
R, CACHE, DATA, bajar, altura_geo, haversine = C['R'], C['CACHE'], C['DATA'], C['bajar'], C['altura_geo'], C['haversine']
UA = C['UA']

CASA = json.loads((DATA / 'lugar-casa.json').read_text(encoding='utf-8'))
LA0, LO0 = CASA['lat'], CASA['lon']
KX = 111320 * math.cos(math.radians(LA0))

# ------------------------------------------------------------------ OSM (Overpass, con espejos)
OSM = CACHE / 'osm-ruta.json'
if not OSM.exists():
    import urllib.parse, urllib.request
    q = ('[out:json][timeout:160];(way(43.025,-6.170,43.100,-6.080)["highway"];way(43.025,-6.170,43.100,-6.080)["natural"="water"];'
         'relation(43.025,-6.170,43.100,-6.080)["natural"="water"];node(43.025,-6.170,43.100,-6.080)["place"];'
         'node(43.025,-6.170,43.100,-6.080)["natural"~"peak|saddle|spring"];node(43.025,-6.170,43.100,-6.080)["mountain_pass"];'
         'node(43.025,-6.170,43.100,-6.080)["tourism"];nwr(43.025,-6.170,43.100,-6.080)["amenity"="parking"];'
         'relation(43.025,-6.170,43.100,-6.080)["route"~"hiking|foot|bicycle|road"];'
         'way(43.025,-6.170,43.100,-6.080)["waterway"~"river|stream"]["name"];);out body geom;')
    for m in ('overpass-api.de', 'overpass.kumi.systems', 'overpass.private.coffee'):
        try:
            b = urllib.request.urlopen(urllib.request.Request(f'https://{m}/api/interpreter', data=urllib.parse.urlencode({'data': q}).encode(), headers=UA), timeout=180).read()
            json.loads(b); OSM.write_bytes(b); break
        except Exception as e:
            print('Overpass', m, 'falla:', str(e)[:80])
    else:
        raise SystemExit('Overpass no responde en ningún espejo')
D = json.loads(OSM.read_text(encoding='utf-8'))['elements']
WAYS = {e['id']: e for e in D if e['type'] == 'way'}
RELS = {e['id']: e for e in D if e['type'] == 'relation'}
NODES = [e for e in D if e['type'] == 'node']

PASO = next(n for n in NODES if n.get('tags', {}).get('mountain_pass') == 'yes' and 'Farrapona' in n['tags'].get('name', ''))
PASO_LL = (PASO['lat'], PASO['lon'])
print('Alto de La Farrapona (OSM node', PASO['id'], '):', PASO_LL, 'ele', PASO['tags'].get('ele'))

# ------------------------------------------------------------------ 1. la carretera (OSRM)
url = (f'https://router.project-osrm.org/route/v1/driving/{LO0:.6f},{LA0:.6f};{PASO_LL[1]:.6f},{PASO_LL[0]:.6f}'
       '?overview=full&geometries=geojson&steps=true&annotations=distance,duration')
osrm = json.loads(bajar(url, CACHE / 'osrm-farrapona.json', minimo=500))
assert osrm['code'] == 'Ok'
ruta_o = osrm['routes'][0]
GC = np.array(ruta_o['geometry']['coordinates'])                 # lon, lat
tr = haversine(GC[:-1, 1], GC[:-1, 0], GC[1:, 1], GC[1:, 0])
KMC = np.concatenate([[0], np.cumsum(tr)]) / 1000
KM_CARR = float(KMC[-1])
nombres = []
for s in ruta_o['legs'][0]['steps']:
    nm = (s.get('ref') or '') + ' ' + (s.get('name') or '')
    if nm.strip() and (not nombres or nombres[-1][0] != nm.strip()): nombres.append([nm.strip(), round(s['distance'])])
print(f"OSRM: {ruta_o['distance'] / 1000:.3f} km · {ruta_o['duration'] / 60:.1f} min · suma de la geometría {KM_CARR:.3f} km · "
      f"enganche: casa a {osrm['waypoints'][0]['distance']:.0f} m, alto a {osrm['waypoints'][1]['distance']:.0f} m · por {nombres}")

# ------------------------------------------------------------------ 2. la senda (grafo de OSM)
PR = 5373049
pr_ways = {m['ref'] for m in RELS[PR]['members'] if m['type'] == 'way'}
# y las vías que llevan la referencia del PR aunque no estén en la relación (la pista que sale del alto, 96463396)
pr_ways |= {wid for wid, w in WAYS.items() if 'PR-AS15' in w.get('tags', {}).get('ref', '').replace(' ', '')}
SENDA_TIPOS = {'path', 'track', 'footway', 'service', 'unclassified', 'tertiary', 'bridleway', 'steps'}
G = {}
COORD = {}
for wid, w in WAYS.items():
    t = w.get('tags', {})
    if t.get('highway') not in SENDA_TIPOS or t.get('access') in ('private', 'no') or t.get('foot') == 'no':
        continue
    nd = w['nodes']; geo = w['geometry']
    for i, (a, b) in enumerate(zip(nd[:-1], nd[1:])):
        COORD[a] = (geo[i]['lat'], geo[i]['lon']); COORD[b] = (geo[i + 1]['lat'], geo[i + 1]['lon'])
        d = float(haversine(*COORD[a], *COORD[b]))
        peso = 0.5 if wid in pr_ways else (3.0 if t.get('highway') == 'tertiary' else 1.0)   # el PR manda; la carretera, no
        G.setdefault(a, []).append((b, d * peso, wid)); G.setdefault(b, []).append((a, d * peso, wid))
IDS = list(G.keys()); PTS = np.array([COORD[i] for i in IDS])


def nodo_cerca(lat, lon, solo=None):
    m = np.ones(len(IDS), bool) if solo is None else np.array([i in solo for i in IDS])
    d = haversine(lat, lon, PTS[:, 0], PTS[:, 1]); d = np.where(m, d, 1e12); k = int(d.argmin())
    return IDS[k], float(d[k])


def dijkstra(o, dst):
    dist = {o: 0.0}; prev = {}; cola = [(0.0, o)]
    while cola:
        d, u = heapq.heappop(cola)
        if u == dst: break
        if d > dist[u]: continue
        for v, c, _ in G[u]:
            if d + c < dist.get(v, 1e18):
                dist[v] = d + c; prev[v] = u; heapq.heappush(cola, (d + c, v))
    cam = [dst]
    while cam[-1] != o: cam.append(prev[cam[-1]])
    return cam[::-1]


# los lagos (ref/raw/lagos.json, la copia de Overpass que dejó el chat principal)
LAGOS_OSM = {13794045: 'Cerveriz', 13794158: 'Almagrera', 176478704: 'La Cueva', 176478705: 'Calabazosa'}
LJ = {e['id']: e for e in json.loads((R / 'ref' / 'raw' / 'lagos.json').read_text(encoding='utf-8'))['elements'] if e['type'] == 'way'}
LAGO_POL = {}
for wid in LAGOS_OSM:
    e = LJ.get(wid) or WAYS.get(wid)
    LAGO_POL[wid] = np.array([(g['lat'], g['lon']) for g in e['geometry']])
ORDEN = [176478704, 13794158, 13794045, 176478705]     # el orden en que se pasan desde el alto (ver LUGAR.md)

# en cada lago, el nodo del PR más cercano a su orilla (a menos de 250 m). Así la senda no hace idas y vueltas a la
# orilla: va por el PR y cada lago queda en el punto en que más se le acerca
paradas = []
nodos_pr = set()
for wid in pr_ways:
    if wid in WAYS: nodos_pr.update(WAYS[wid]['nodes'])
ids_pr = [i for i in IDS if i in nodos_pr]
Q = np.array([COORD[i] for i in ids_pr])
for wid in ORDEN:
    P = LAGO_POL[wid]
    dd = np.array([float(haversine(q[0], q[1], P[:, 0], P[:, 1]).min()) for q in Q])
    k = int(dd.argmin())
    assert dd[k] < 250, 'el PR no pasa cerca de ' + str(wid)
    paradas.append((ids_pr[k], float(dd[k])))
    print(f'  {LJ[wid]["tags"]["name"]}: el PR pasa a {dd[k]:.0f} m (node {ids_pr[k]})')

o, d_o = nodo_cerca(*PASO_LL)
print(f'arranque de la senda: node {o} a {d_o:.0f} m del alto')
camino = [o]
for nid, _ in paradas:
    seg = dijkstra(camino[-1], nid)
    camino += seg[1:]
usadas = []
for a, b in zip(camino[:-1], camino[1:]):
    wid = next(w for v, c, w in G[a] if v == b)
    if not usadas or usadas[-1][0] != wid: usadas.append([wid, 0.0])
    usadas[-1][1] += float(haversine(*COORD[a], *COORD[b]))
GS = np.array([COORD[n] for n in camino])                       # lat, lon
trs = haversine(GS[:-1, 0], GS[:-1, 1], GS[1:, 0], GS[1:, 1])
KMS = np.concatenate([[0], np.cumsum(trs)]) / 1000
KM_SENDA = float(KMS[-1])
en_pr = sum(m for w, m in usadas if w in pr_ways) / 1000
print(f'senda: {KM_SENDA:.3f} km ({en_pr:.2f} por el PR-AS 15) · vías:', ' · '.join(f"{w}{'*' if w in pr_ways else ''} {m:.0f}" for w, m in usadas))
# ¿vuelve sobre sus pasos? (ida y vuelta a un lago que queda a un lado)
rep = len(camino) - len(set(camino))
print('nodos repetidos en la senda:', rep)

# ------------------------------------------------------------------ 3. una sola línea: carretera + senda
# la senda arranca donde acaba la carretera de OSRM (el alto); si hay hueco, se une en recta
hueco = float(haversine(GC[-1, 1], GC[-1, 0], GS[0, 0], GS[0, 1]))
print(f'hueco carretera → senda: {hueco:.0f} m')
LAT = np.concatenate([GC[:, 1], GS[:, 0]]); LON = np.concatenate([GC[:, 0], GS[:, 1]])
KM = np.concatenate([KMC, KM_CARR + hueco / 1000 + KMS])
TRAMO_KM = KM_CARR                                               # frontera: el alto
KM_TOT = float(KM[-1])
# quitar duplicados exactos de km (el hueco 0)
keep = np.concatenate([[True], np.diff(KM) > 1e-7]); LAT, LON, KM = LAT[keep], LON[keep], KM[keep]

# cotas: MDT05 cada 5 m; suavizado ±25 m en carretera y ±10 m en la senda
dens = np.arange(0, KM_TOT + 1e-9, 0.005)
dlat = np.interp(dens, KM, LAT); dlon = np.interp(dens, KM, LON)
dh = altura_geo(dlat, dlon)
assert not np.isnan(dh).any(), 'hay puntos fuera del MDT'
car = dens <= TRAMO_KM
h_c = np.convolve(np.pad(dh[car], 5, mode='edge'), np.ones(11) / 11, mode='valid')
h_s = np.convolve(np.pad(dh[~car], 2, mode='edge'), np.ones(5) / 5, mode='valid')
dhs = np.concatenate([h_c, h_s])
cota_en = lambda km: float(np.interp(km, dens, dhs))
lat_en = lambda km: float(np.interp(km, KM, LAT)); lon_en = lambda km: float(np.interp(km, KM, LON))


def desnivel(h, umbral=3.0):
    sube = baja = 0.0; ref = h[0]
    for v in h[1:]:
        if v - ref >= umbral: sube += v - ref; ref = v
        elif ref - v >= umbral: baja += ref - v; ref = v
    return sube, baja


# ------------------------------------------------------------------ 4. adelgazar (DP) y puntos intermedios
XY = np.stack([(LON - LO0) * KX, (LA0 - LAT) * 110950], 1)
icar = np.flatnonzero(KM <= TRAMO_KM + 1e-9); isen = np.flatnonzero(KM >= TRAMO_KM - 1e-9)


def adelgaza(idx, eps, paso):
    keep = C['dp'](XY[idx], eps)
    kms = [float(KM[idx][i]) for i in np.flatnonzero(keep)]
    out = [kms[0]]
    for k0, k1 in zip(kms[:-1], kms[1:]):
        n = int(math.ceil((k1 - k0) / paso))
        out += [k0 + (k1 - k0) * (i + 1) / n for i in range(n)]
    return out


kc = adelgaza(icar, 1.5, 0.05)
ks = adelgaza(isen, 0.5, 0.025)
TODOS = kc + [k for k in ks if k > kc[-1] + 1e-6]
RUTA = [[round(lon_en(k), 6), round(lat_en(k), 6), round(cota_en(k), 1), round(k, 3), 'carretera' if k <= TRAMO_KM + 1e-9 else 'senda'] for k in TODOS]
suma = sum(float(haversine(a[1], a[0], b[1], b[0])) for a, b in zip(RUTA[:-1], RUTA[1:])) / 1000
print(f'ruta: {len(RUTA)} puntos ({len(kc)} de carretera) · su suma {suma:.3f} km frente a {KM_TOT:.3f} ({(suma - KM_TOT) * 1000:+.0f} m)')
assert 500 <= len(RUTA) <= 1600

# ------------------------------------------------------------------ 5. las cifras (sobre la ruta PUBLICADA, para que cualquiera las rehaga igual)
rk = np.array([q[3] for q in RUTA]); rc = np.array([q[2] for q in RUTA])
fino = np.arange(0, rk[-1] + 1e-9, 0.005); hf = np.interp(fino, rk, rc)
enc = fino <= TRAMO_KM + 1e-9
c_ini, c_alto = float(hf[0]), float(np.interp(TRAMO_KM, rk, rc))
SUBE_C, BAJA_C = desnivel(hf[enc])
pend_media = (c_alto - c_ini) / (TRAMO_KM * 1000) * 100


def pend_max(ventana_km):
    n = int(round(ventana_km / 0.005)); h = hf[enc]
    return float(((h[n:] - h[:-n]) / (ventana_km * 1000) * 100).max()), float(fino[enc][int(((h[n:] - h[:-n])).argmax())])


pm1, pm1_km = pend_max(1.0)
pm200, pm200_km = pend_max(0.2)
# el perfil por kilómetros (lo que se pinta en las subidas de ciclismo)
por_km = []
k0 = 0.0
while k0 < TRAMO_KM - 0.05:
    k1 = min(k0 + 1, TRAMO_KM)
    h0, h1 = float(np.interp(k0, rk, rc)), float(np.interp(k1, rk, rc))
    por_km.append({'desde': round(k0, 2), 'hasta': round(k1, 2), 'cota': round(h1), 'pendiente': round((h1 - h0) / ((k1 - k0) * 1000) * 100, 1)})
    k0 = k1
print(f'carretera: {TRAMO_KM:.2f} km · {c_ini:.0f} → {c_alto:.0f} m · +{c_alto - c_ini:.0f} m (sube {SUBE_C:.0f}, baja {BAJA_C:.0f}) · media {pend_media:.1f} % · '
      f'máx. 1 km {pm1:.1f} % (desde km {pm1_km:.1f}) · máx. 200 m {pm200:.1f} % (km {pm200_km:.1f})')
print('  por km:', ' · '.join(f"{p['desde']:.0f}: {p['pendiente']:.1f}%" for p in por_km))
SUBE_S, BAJA_S = desnivel(hf[~enc])
km_s = KM_TOT - TRAMO_KM
t_h = km_s / 4 * 60; t_v = SUBE_S / 400 * 60 + BAJA_S / 600 * 60
MIN_S = max(t_h, t_v) + min(t_h, t_v) / 2
print(f'senda: {km_s:.2f} km · sube {SUBE_S:.0f} · baja {BAJA_S:.0f} · MIDE {MIN_S:.0f} min (solo ida)')


# ------------------------------------------------------------------ 6. hitos
def proyecta(lat, lon, solo=None):
    x, z = (lon - LO0) * KX, (LA0 - lat) * 110950
    a, b = XY[:-1], XY[1:]; ab = b - a
    t = np.clip(((x - a[:, 0]) * ab[:, 0] + (z - a[:, 1]) * ab[:, 1]) / np.maximum((ab ** 2).sum(1), 1e-9), 0, 1)
    d = np.hypot(a[:, 0] + ab[:, 0] * t - x, a[:, 1] + ab[:, 1] * t - z)
    if solo == 'carretera': d = np.where(KM[1:] <= TRAMO_KM + 1e-9, d, 1e9)
    if solo == 'senda': d = np.where(KM[:-1] >= TRAMO_KM - 1e-9, d, 1e9)
    i = int(d.argmin())
    return float(d[i]), float(KM[i] + (KM[i + 1] - KM[i]) * t[i])


def hito(nombre, km, tipo, **mas):
    return dict(nombre=nombre, km=round(km, 2), lat=round(lat_en(km), 6), lon=round(lon_en(km), 6), cota=round(cota_en(km)), tipo=tipo, **mas)


hitos = [hito('Lagos de Saliencia', 0, 'casa', detalle='La casa, en Saliencia', catastro=CASA['catastro'])]
hitos[0].update(lat=CASA['lat'], lon=CASA['lon'], cota=CASA['cota'])
hitos.append(hito('Alto de La Farrapona', TRAMO_KM, 'alto', osm=f"node/{PASO['id']}", nombreOsm=PASO['tags']['name'],
                  eleOsm=PASO['tags'].get('ele'), detalle='Fin de la carretera y arranque de la senda; límite con León'))
for n in NODES:
    t = n.get('tags', {})
    nm = t.get('name:es') or t.get('name')
    if not nm: continue
    if t.get('place') in ('locality', 'hamlet', 'village', 'isolated_dwelling'):
        d, km = proyecta(n['lat'], n['lon'])
        tope = 150 if t['place'] == 'locality' else 120
        if d <= tope and 0.3 < km < KM_TOT - 0.1 and abs(km - TRAMO_KM) > 0.2:
            hitos.append(hito(nm, km, 'paraje' if t['place'] == 'locality' else 'pueblo', osm=f"node/{n['id']}", nombreOsm=t['name'], aMetros=round(d),
                              fuenteNombre='IGN (vía OSM)' if 'Instituto Geogr' in t.get('source', '') else 'OpenStreetMap'))
    elif t.get('tourism') == 'viewpoint':
        d, km = proyecta(n['lat'], n['lon'], 'senda')
        if d <= 60:
            hitos.append(hito(nm.replace('Pena', 'Peña') if 'Pena la' in nm else nm, km, 'mirador', osm=f"node/{n['id']}", nombreOsm=t['name'], aMetros=round(d)))
    elif t.get('tourism') == 'information' and t.get('information') in (None, 'board') and 'Lagos de Saliencia' in nm:
        d, km = proyecta(n['lat'], n['lon'], 'senda')
        if d <= 60:
            hitos.append(hito(nm.replace('Mineria', 'Minería'), km, 'panel', osm=f"node/{n['id']}", nombreOsm=t['name'], aMetros=round(d)))
# aparcamiento del alto
for wid, w in WAYS.items():
    t = w.get('tags', {})
    if t.get('amenity') == 'parking' and 'Farrapona' in t.get('name', ''):
        pts = np.array([(g['lat'], g['lon']) for g in w['geometry']])
        d, km = proyecta(float(pts[:, 0].mean()), float(pts[:, 1].mean()))
        hitos.append(hito('Aparcamiento del Alto de La Farrapona', km, 'aparcamiento', osm=f'way/{wid}', nombreOsm=t['name'], aMetros=round(d)))
# los lagos
LAGOS = []
NOMBRE_CORTO = {176478705: 'Calabazosa o Lago Negro', 13794045: 'Cerveriz', 13794158: 'Almagrera o La Mina', 176478704: 'La Cueva'}
for wid in ORDEN:
    P = LAGO_POL[wid]
    lat_c, lon_c, area = C['centro_geo']([tuple(p) for p in P])
    rej = np.stack(np.meshgrid(np.linspace(P[:, 0].min(), P[:, 0].max(), 50), np.linspace(P[:, 1].min(), P[:, 1].max(), 50), indexing='ij'), -1).reshape(-1, 2)
    dentro = rej[C['dentro_poligono'](rej, P)]
    cota_agua = float(np.nanpercentile(altura_geo(dentro[:, 0], dentro[:, 1]), 10))
    # km en la senda: el punto de la senda más cercano a la orilla
    dd = [float(haversine(lat_en(k), lon_en(k), P[:, 0], P[:, 1]).min()) for k in np.arange(TRAMO_KM, KM_TOT + 1e-9, 0.005)]
    i = int(np.argmin(dd)); km_l = TRAMO_KM + i * 0.005
    nombre_osm = (LJ.get(wid) or WAYS[wid])['tags']['name']
    LAGOS.append({'nombre': nombre_osm, 'corto': NOMBRE_CORTO[wid], 'osm': f'way/{wid}', 'cota': round(cota_agua), 'area_ha': round(area / 10000, 2),
                  'km': round(km_l, 2), 'aMetros': round(dd[i]), 'centro': [round(lon_c, 6), round(lat_c, 6)],
                  'contorno': [[round(p[1], 6), round(p[0], 6)] for p in P]})
    hitos.append(hito(nombre_osm, km_l, 'lago', osm=f'way/{wid}', corto=NOMBRE_CORTO[wid], cotaAgua=round(cota_agua), aMetros=round(dd[i])))
    print(f"  lago {nombre_osm}: {area / 10000:.2f} ha · agua a {cota_agua:.0f} m · km {km_l:.2f} (la senda a {dd[i]:.0f} m)")
hitos.sort(key=lambda h: (h['km'], h['tipo'] != 'casa'))
# limpieza: un paraje a menos de 150 m de otro hito no es otro mojón; dos parajes a menos de 300 m, el primero
IMP = {'casa': 0, 'alto': 0, 'lago': 0, 'aparcamiento': 1, 'pueblo': 2, 'mirador': 3, 'panel': 4, 'paraje': 5}
limpio = []
for h in hitos:
    if h['tipo'] in ('paraje', 'panel', 'mirador') and any(g is not h and abs(g['km'] - h['km']) < 0.15 and IMP[g['tipo']] < IMP[h['tipo']] for g in hitos):
        cerca = min((g for g in hitos if g is not h and IMP[g['tipo']] < IMP[h['tipo']]), key=lambda g: abs(g['km'] - h['km']))
        if h['tipo'] in ('mirador', 'panel'):
            cerca['detalle'] = (cerca.get('detalle', '') + ' · ' if cerca.get('detalle') else '') + h['nombre']
        continue
    if h['tipo'] == 'paraje' and limpio and limpio[-1]['tipo'] == 'paraje' and h['km'] - limpio[-1]['km'] < 0.3: continue
    if h['tipo'] == 'aparcamiento' and any(g['tipo'] == 'alto' and abs(g['km'] - h['km']) < 0.25 for g in hitos):
        next(g for g in hitos if g['tipo'] == 'alto')['detalle'] += ' · aparcamiento'
        continue
    limpio.append(h)
hitos = limpio

ruta = {
    'casa': {'lat': CASA['lat'], 'lon': CASA['lon'], 'cota': CASA['cota'], 'catastro': CASA['catastro']},
    'ruta': RUTA,
    'tramos': [{'id': 'carretera', 'desde_km': 0, 'hasta_km': round(TRAMO_KM, 3)},
               {'id': 'senda', 'desde_km': round(TRAMO_KM, 3), 'hasta_km': round(KM_TOT, 3)}],
    'hitos': hitos,
    'lagos': LAGOS,
    'farrapona': {
        'km': round(TRAMO_KM, 1), 'cota': round(c_alto), 'desnivel': round(c_alto - c_ini),
        'pendiente_media': round(pend_media, 1), 'pendiente_max': round(pm1, 1),
        # campos de más
        'cotaSalida': round(c_ini), 'pendiente_max_km': round(pm1_km, 1), 'pendiente_max_200m': round(pm200, 1), 'pendiente_max_200m_km': round(pm200_km, 1),
        'subidaAcumulada': round(SUBE_C), 'bajadaAcumulada': round(BAJA_C), 'porKm': por_km,
        'minutosCoche': round(ruta_o['duration'] / 60), 'kmExactos': round(TRAMO_KM, 3), 'carretera': 'SD-2 «Saliencia - Límite Provincia de León»',
        'nota': 'pendiente_max = el kilómetro más duro (media en 1 km, como en los perfiles de ciclismo); pendiente_max_200m = el tramo de 200 m más duro',
        # La Vuelta: llegadas en lo alto, cada una con su fuente (web oficial o hemeroteca), consultadas el 2026-11-27
        'vuelta': [
            {'ano': 2011, 'etapa': 14, 'fecha': '2011-09-03', 'recorrido': 'Astorga – La Farrapona-Lagos de Somiedo', 'ganador': 'Rein Taaramäe',
             'fuente': 'Cycling Weekly, 3-sep-2011', 'url': 'https://cyclingweekly.com/news/taaramae-takes-stage-as-wiggins-puts-time-into-rivals-48946'},
            {'ano': 2014, 'etapa': 16, 'fecha': '2014-09-08', 'recorrido': 'San Martín del Rey Aurelio – La Farrapona. Lago de Somiedo', 'ganador': 'Alberto Contador',
             'fuente': 'Cyclingnews, 8-sep-2014', 'url': 'https://www.cyclingnews.com/races/vuelta-a-espana-2014/stage-16/results'},
            {'ano': 2020, 'etapa': 11, 'fecha': '2020-10-31', 'recorrido': 'Villaviciosa – La Farrapona. Lagos de Somiedo', 'ganador': 'David Gaudu',
             'fuente': 'lavuelta.es (oficial)', 'url': 'https://www.lavuelta.es/en/news/2020/gaudu-prince-of-asturias/24216'},
            {'ano': 2025, 'etapa': 14, 'fecha': '2025-09-06', 'recorrido': 'Avilés – La Farrapona. Lagos de Somiedo', 'ganador': 'Marc Soler',
             'fuente': 'lavuelta.es (oficial)', 'url': 'https://www.lavuelta.es/en/news/2025/solers-revenge-at-la-farrapona-pursues-uaes-streak/49602'},
        ],
        'vueltaNota': 'Llegadas en lo alto encontradas con fuente: 2011, 2014, 2020 y 2025 (no se afirma que sean todas). No se ha comprobado por qué vertiente subió cada etapa; '
                      'la subida por Somiedo (la de esta carretera, CIMA AS30 en OSM) pasa por Saliencia.',
    },
    'senda': {'km': round(km_s, 1), 'subida': round(SUBE_S), 'bajada': round(BAJA_S), 'minutos': int(5 * round(MIN_S / 5)), 'minutosExactos': round(MIN_S, 1),
              'cotaMax': round(float(hf[~enc].max())), 'cotaMin': round(float(hf[~enc].min())), 'kmPorElPR': round(en_pr, 2),
              'orden': [l['corto'] for l in LAGOS], 'idaYVuelta': 'solo ida: la vuelta es por el mismo camino'},
    'kmTotal': round(KM_TOT, 1),
    'fuente': {
        'carretera': 'OSRM (router.project-osrm.org, perfil de coche) sobre OpenStreetMap: de la casa al nodo «Alto de la Farrapona»; km sobre la geometría completa',
        'senda': 'OpenStreetMap: camino más corto en sus sendas y pistas, preferido el PR-AS 15 «Ruta de los Ḷḷagos» (relation 5373049); lago a lago en el orden en que se pasan',
        'cotas': 'MDT05 del IGN (CC BY 4.0) cada 5 m; suavizado ±25 m en carretera y ±10 m en la senda; desnivel con histéresis de 3 m; cifras medidas sobre la ruta publicada',
        'lagos': 'contornos de OpenStreetMap (ODbL), Overpass 2026-11-27; cota del agua: percentil 10 del MDT05 dentro del contorno',
        'minutos': 'senda: método MIDE (4 km/h en llano, 400 m/h de subida, 600 de bajada; mayor + mitad del menor), solo ida, redondeado a 5; coche: OSRM',
        'casa': 'data/lugar-casa.json (Catastro)', 'script': 'scripts/lugar-ruta.py', 'fecha': time.strftime('%Y-%m-%d'),
    },
}
(DATA / 'lugar-ruta.json').write_text(json.dumps(ruta, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
print('escrito data/lugar-ruta.json', (DATA / 'lugar-ruta.json').stat().st_size // 1024, 'KB ·', len(RUTA), 'puntos ·', len(hitos), 'hitos')
for h in hitos:
    print(f"  km {h['km']:6.2f} · {h['cota']:5d} m · {h['tipo']:12s} · {h['nombre']}" + (f"  (a {h['aMetros']} m)" if 'aMetros' in h else '') + (f"  [{h['detalle']}]" if h.get('detalle') else ''))
