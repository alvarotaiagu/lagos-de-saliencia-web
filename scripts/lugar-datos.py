# «De casa a los lagos» · los datos de la escena 3D y del plano (plan B).
# Entrada: data/lugar-casa.json y data/lugar-ruta.json. Salida: data/lugar-escena.json e img/lugar/.
#
# Coordenadas locales en metros desde el centro de la casa: x al este, z al sur, y = cota del MDT.
# Alturas en PNG RGB: (R·256 + G) / 10 − 100 m (B = 0).
#
#   alturas   MDT05 del IGN remuestreado a 20 m (escritorio) y 40 m (móvil / ligera) en la caja (≈ 7,7 × 7,6 km);
#             a 4 m en el pueblo; MDT25 a 200 m en un anillo de 36 × 36 km (las sierras del fondo)
#   ortofoto  PNOA: base de la caja (≈ 3,8 m/px; 7,5 en ligera), bloques de 1 km junto a la ruta (≈ 1 m/px, solo
#             escritorio), el pueblo a ≈ 0,25 m/px y el anillo lejano
#   edificios Catastro INSPIRE (BU:BuildingPart) del pueblo: planta y plantas; color del tejado medido en la ortofoto.
#             La casa no va aquí: el módulo la modela aparte con data/lugar-casa.json
#   lagos     los cuatro contornos de lugar-ruta.json en metros, con la cota de su agua
#   plano     curvas de nivel (cada 25 m; maestras cada 100) y sombreado del relieve como máscaras alfa (la CSS pone el color)
#
# Uso: python -I -X utf8 scripts/lugar-datos.py
import json, math, pathlib, runpy
import numpy as np
from PIL import Image
from scipy import ndimage

C = runpy.run_path(str(pathlib.Path(__file__).with_name('lugar-comun.py')))
R, CACHE, DATA, altura_geo = C['R'], C['CACHE'], C['DATA'], C['altura_geo']
OUT = R / 'img' / 'lugar'; OUT.mkdir(parents=True, exist_ok=True)

casa = json.loads((DATA / 'lugar-casa.json').read_text(encoding='utf-8'))
ruta = json.loads((DATA / 'lugar-ruta.json').read_text(encoding='utf-8'))
LA0, LO0 = casa['lat'], casa['lon']
KX, KZ = 111320 * math.cos(math.radians(LA0)), 110950.0


def loc(lat, lon):
    return (np.asarray(lon) - LO0) * KX, (LA0 - np.asarray(lat)) * KZ


def geo(x, z):
    return LA0 - np.asarray(z) / KZ, LO0 + np.asarray(x) / KX


def caja_geo(x0, x1, z0, z1):
    (N, O), (S, E) = geo(x0, z0), geo(x1, z1)
    return float(S), float(N), float(O), float(E)


def rejilla(x0, x1, z0, z1, paso):
    xs = np.arange(x0, x1 + 1e-6, paso); zs = np.arange(z0, z1 + 1e-6, paso)
    Z, X = np.meshgrid(zs, xs, indexing='ij')
    la, lo = geo(X, Z)
    return xs, zs, altura_geo(la.ravel(), lo.ravel()).reshape(X.shape)


def png_alturas(h, nombre):
    v = np.clip(np.round((np.nan_to_num(h, nan=0) + 100) * 10), 0, 65535).astype(np.uint32)
    rgb = np.stack([(v >> 8).astype(np.uint8), (v & 255).astype(np.uint8), np.zeros(v.shape, np.uint8)], -1)
    Image.fromarray(rgb, 'RGB').save(OUT / nombre, optimize=True)
    return nombre


def webp(im, nombre, q=70):
    im.save(OUT / nombre, quality=q, method=6); return nombre


def orto(x0, x1, z0, z1, zoom, W, H, nombre):
    f = CACHE / (nombre + '.png')
    if f.exists():
        return Image.open(f).convert('RGB')
    S, N, O, E = caja_geo(x0, x1, z0, z1)
    im = C['orto_geo'](S, N, O, E, zoom, W, H); im.save(f); print('ortofoto', nombre, im.size); return im


# ------------------------------------------------------------------ las cajas
RLON = np.array([p[0] for p in ruta['ruta']]); RLAT = np.array([p[1] for p in ruta['ruta']])
RX, RZ = loc(RLAT, RLON)
print(f'ruta en metros: x {RX.min():.0f}…{RX.max():.0f} · z {RZ.min():.0f}…{RZ.max():.0f}')
CAJA = dict(x0=-1600.0, x1=6100.0, z0=-1500.0, z1=6100.0)        # la casa, la subida, los lagos y las cumbres que los cierran
PUEBLO = dict(x0=-220.0, x1=260.0, z0=-200.0, z1=240.0)            # Saliencia alrededor de la casa
LEJOS = dict(x0=-15800.0, x1=20200.0, z0=-15600.0, z1=20400.0)     # 36 × 36 km: Somiedo, Babia y la cordillera
c = CAJA
S, N, O, E = caja_geo(c['x0'], c['x1'], c['z0'], c['z1'])
assert C['CAJA']['S'] <= S and N <= C['CAJA']['N'] and C['CAJA']['O'] <= O and E <= C['CAJA']['E'], ('la caja se sale del MDT05', S, N, O, E)
assert RX.min() > c['x0'] + 800 and RX.max() < c['x1'] - 800 and RZ.min() > c['z0'] + 800 and RZ.max() < c['z1'] - 800, 'la ruta se acerca al borde'

escena = {'origen': {'lat': LA0, 'lon': LO0, 'kx': round(KX, 4), 'kz': KZ}, 'alturas': {}, 'orto': {}}

# ------------------------------------------------------------------ alturas
for paso, nombre in ((20, 'alturas-20.png'), (40, 'alturas-40.png')):
    xs, zs, h = rejilla(c['x0'], c['x1'], c['z0'], c['z1'], paso)
    assert not np.isnan(h).any()
    escena['alturas']['valle' + str(paso)] = {'x0': c['x0'], 'z0': c['z0'], 'paso': paso, 'nx': len(xs), 'nz': len(zs), 'archivo': png_alturas(h, nombre),
                                               'min': round(float(h.min()), 1), 'max': round(float(h.max()), 1)}
    print('alturas', paso, 'm:', h.shape, f'{h.min():.0f}–{h.max():.0f} m')
p = PUEBLO
xs, zs, hp = rejilla(p['x0'], p['x1'], p['z0'], p['z1'], 4)
assert not np.isnan(hp).any()
escena['alturas']['pueblo'] = {'x0': p['x0'], 'z0': p['z0'], 'paso': 4, 'nx': len(xs), 'nz': len(zs), 'archivo': png_alturas(hp, 'alturas-pueblo.png')}
L = LEJOS
xs, zs, hl = rejilla(L['x0'], L['x1'], L['z0'], L['z1'], 200)
hl = ndimage.gaussian_filter(np.nan_to_num(hl, nan=float(np.nanmin(hl))), 0.6)
escena['alturas']['lejos'] = {'x0': L['x0'], 'z0': L['z0'], 'paso': 200, 'nx': len(xs), 'nz': len(zs), 'archivo': png_alturas(hl, 'alturas-lejos.png')}
print('pueblo', hp.shape, '· lejos', hl.shape)

# ------------------------------------------------------------------ ortofotos
base = orto(c['x0'], c['x1'], c['z0'], c['z1'], 15, 2048, int(round(2048 * (c['z1'] - c['z0']) / (c['x1'] - c['x0']))), 'pnoa-base')
escena['orto']['base'] = {**{k: c[k] for k in ('x0', 'x1', 'z0', 'z1')}, 'alta': webp(base, 'orto-base-2048.webp', 66),
                          'baja': webp(base.resize((1024, base.height // 2), Image.LANCZOS), 'orto-base-1024.webp', 70)}
pu = orto(p['x0'], p['x1'], p['z0'], p['z1'], 19, 2048, int(round(2048 * (p['z1'] - p['z0']) / (p['x1'] - p['x0']))), 'pnoa-pueblo')
escena['orto']['pueblo'] = {**{k: p[k] for k in ('x0', 'x1', 'z0', 'z1')}, 'alta': webp(pu, 'orto-pueblo-2048.webp', 70),
                            'baja': webp(pu.resize((1024, pu.height // 2), Image.LANCZOS), 'orto-pueblo-1024.webp', 72)}
lej = orto(L['x0'], L['x1'], L['z0'], L['z1'], 11, 640, 640, 'pnoa-lejos')
la_ = np.asarray(lej, np.float32); ba_ = np.asarray(base, np.float32)
la_ = (la_ - la_.reshape(-1, 3).mean(0)) / (la_.reshape(-1, 3).std(0) + 1e-3) * ba_.reshape(-1, 3).std(0) + ba_.reshape(-1, 3).mean(0)
g_ = la_.mean(-1, keepdims=True); la_ = g_ + (la_ - g_) * 0.75
escena['orto']['lejos'] = {**{k: L[k] for k in ('x0', 'x1', 'z0', 'z1')}, 'archivo': webp(Image.fromarray(np.clip(la_, 0, 255).astype(np.uint8)), 'orto-lejos.webp', 62)}
# bloques de 1 km junto a la ruta (a menos de 500 m), z17 (≈ 0,9 m/px) → 1024 px
bloques = []
kms = np.array([q[3] for q in ruta['ruta']])
dens = np.linspace(0, kms[-1], 3000)
dx = np.interp(dens, kms, RX); dz = np.interp(dens, kms, RZ)
for j in range(int((c['z1'] - c['z0']) // 1000) + 1):
    for i in range(int((c['x1'] - c['x0']) // 1000) + 1):
        bx0, bz0 = c['x0'] + i * 1000, c['z0'] + j * 1000
        bx1, bz1 = min(bx0 + 1000, c['x1']), min(bz0 + 1000, c['z1'])
        if bx1 - bx0 < 10 or bz1 - bz0 < 10: continue
        d = np.hypot(np.clip(dx, bx0, bx1) - dx, np.clip(dz, bz0, bz1) - dz)
        k = int(d.argmin())
        if d[k] > 500: continue
        W_ = int(round(1024 * (bx1 - bx0) / 1000)); H_ = int(round(1024 * (bz1 - bz0) / 1000))
        im = orto(bx0, bx1, bz0, bz1, 17, W_, H_, f'pnoa-b{i}-{j}')
        bloques.append({'x0': bx0, 'x1': bx1, 'z0': bz0, 'z1': bz1, 'km': round(float(dens[k]), 2), 'archivo': webp(im, f'orto-b{i}-{j}.webp', 68)})
escena['orto']['bloques'] = bloques
print('bloques junto a la ruta:', len(bloques))

# ------------------------------------------------------------------ edificios del pueblo (Catastro, BU:BuildingPart)
S2, N2, O2, E2 = caja_geo(p['x0'], p['x1'], p['z0'], p['z1'])
partes = C['poligonos'](C['wfs_bu']('BU:BuildingPart', S2, O2, N2, E2, 'bp-pueblo-caja.xml'))
puA = np.asarray(pu, np.float32)
hp_m = lambda x, z: float(ndimage.map_coordinates(hp, [[(z - p['z0']) / 4], [(x - p['x0']) / 4]], order=1, mode='nearest')[0])
edificios = []
for q in partes:
    if q['id'].startswith(casa['catastro']): continue                      # la casa la modela el módulo
    an = q['anillos'][0]
    xs_, zs_ = loc([a[0] for a in an], [a[1] for a in an])
    pts = [[round(float(x), 2), round(float(z), 2)] for x, z in zip(xs_, zs_)][:-1]
    if len(pts) < 3: continue
    cx, cz = float(np.mean(xs_[:-1])), float(np.mean(zs_[:-1]))
    if not (p['x0'] + 5 < cx < p['x1'] - 5 and p['z0'] + 5 < cz < p['z1'] - 5): continue
    suelo = min(hp_m(x, z) for x, z in pts)
    W_, H_ = pu.size
    u = (np.array([a[0] for a in pts]) - p['x0']) / (p['x1'] - p['x0']) * W_; v = (np.array([a[1] for a in pts]) - p['z0']) / (p['z1'] - p['z0']) * H_
    uu, vv = np.meshgrid(np.arange(int(u.min()), int(u.max()) + 1), np.arange(int(v.min()), int(v.max()) + 1))
    P_ = np.stack([uu.ravel(), vv.ravel()], 1)
    m = C['dentro_poligono'](P_ + 0.5, np.stack([np.append(u, u[0]), np.append(v, v[0])], 1))
    P_ = P_[m]
    P_ = P_[(P_[:, 0] >= 0) & (P_[:, 0] < W_) & (P_[:, 1] >= 0) & (P_[:, 1] < H_)]
    col = np.median(puA[P_[:, 1], P_[:, 0]], 0) if len(P_) else np.array([150, 90, 70])
    e = {'id': q['id'], 'pisos': q['pisos'] or 1, 'suelo': round(suelo, 2), 'planta': pts, 'tejado': '#%02x%02x%02x' % tuple(int(v) for v in col)}
    if q['id'].startswith(casa['horreo']['catastro']) if casa.get('horreo') else False: e['horreo'] = True
    edificios.append(e)
escena['edificios'] = edificios
print('edificios del pueblo:', len(edificios))

# la casa: su suelo (la cota más baja del MDT a 4 m en su planta: se apoya en la plaza)
cpts = [pt for prt in casa['planta'] for pt in prt['anillo']]
escena['casa'] = {'suelo': round(min(hp_m(x, z) for x, z in cpts), 2), 'cotaCentro': round(hp_m(0, 0), 2)}

# ------------------------------------------------------------------ los lagos (sin reflejo: superficie de su color)
escena['lagos'] = []
for l in ruta['lagos']:
    lx, lz = loc([q[1] for q in l['contorno']], [q[0] for q in l['contorno']])
    # su color: la mediana de la ortofoto base dentro del contorno, sin la orilla (3 px hacia dentro)
    W_, H_ = base.size
    u = (np.asarray(lx) - c['x0']) / (c['x1'] - c['x0']) * W_; v = (np.asarray(lz) - c['z0']) / (c['z1'] - c['z0']) * H_
    uu, vv = np.meshgrid(np.arange(int(u.min()), int(u.max()) + 1), np.arange(int(v.min()), int(v.max()) + 1))
    P_ = np.stack([uu.ravel(), vv.ravel()], 1)
    m = C['dentro_poligono'](P_ + 0.5, np.stack([u, v], 1)).reshape(uu.shape)
    m = ndimage.binary_erosion(m, iterations=3) if m.sum() > 60 else m
    bA = np.asarray(base, np.float32)
    col = np.median(bA[vv[m], uu[m]], 0)
    escena['lagos'].append({'nombre': l['nombre'], 'corto': l['corto'], 'nivel': l['cota'], 'km': l['km'], 'color': '#%02x%02x%02x' % tuple(int(x) for x in col),
                            'contorno': [[round(float(x), 1), round(float(z), 1)] for x, z in zip(lx, lz)]})
    print('  lago', l['corto'], 'color medido en la ortofoto', escena['lagos'][-1]['color'], '·', int(m.sum()), 'px')

# ------------------------------------------------------------------ el plano (plan B): curvas y sombreado como máscaras
PL = dict(x0=-900.0, x1=5600.0, z0=-900.0, z1=5600.0)            # la ruta con aire alrededor (6,5 × 6,5 km)
paso = 6.5                                                         # m por píxel → 1000 × 1000
xs, zs, h = rejilla(PL['x0'], PL['x1'], PL['z0'], PL['z1'], paso)
h = ndimage.gaussian_filter(h, 1.2)
gz, gx = np.gradient(h, paso)


def curvas(h, eq, ancho):
    f = h / eq
    gzf, gxf = np.gradient(f)
    g = np.hypot(gxf, gzf) + 1e-6
    d = np.abs(f - np.round(f)) / g
    return np.clip(ancho / 2 + 0.5 - d, 0, 1)


fina = curvas(h, 25, 0.9)
maestra = curvas(h, 100, 1.9)
a = np.maximum(fina * 0.55, maestra)
ZZ, XX = np.meshgrid(np.arange(h.shape[0]), np.arange(h.shape[1]), indexing='ij')
P_pl = np.stack([XX.ravel(), ZZ.ravel()], 1).astype(float)
agua = np.zeros(h.shape, bool)
for l in escena['lagos']:
    o = np.array(l['contorno']); o = (o - [PL['x0'], PL['z0']]) / paso
    agua |= C['dentro_poligono'](P_pl, o).reshape(h.shape)
a[ndimage.binary_dilation(agua, iterations=2)] = 0


def mascara(alfa, nombre, **kw):
    A = Image.fromarray((np.clip(alfa, 0, 1) * 255).astype(np.uint8), 'L')
    im = Image.new('RGBA', A.size, (0, 0, 0, 0)); im.putalpha(A); im.save(OUT / nombre, method=6, **kw)


mascara(a, 'plano-curvas.webp', quality=50, alpha_quality=55)
az, alt = math.radians(315), math.radians(45)
lx_, lz_, ly_ = math.sin(az) * math.cos(alt), -math.cos(az) * math.cos(alt), math.sin(alt)
nrm = np.sqrt(gx ** 2 + gz ** 2 + 1)
luz = (-gx * lx_ - gz * lz_ + ly_) / nrm
sombra = np.clip((ly_ - luz) / ly_, 0, 1) ** 1.2
sombra[agua] = 0
sombra_p = np.asarray(Image.fromarray((sombra * 255).astype(np.uint8), 'L').resize((500, int(500 * h.shape[0] / h.shape[1])), Image.LANCZOS), np.float32) / 255
mascara(sombra_p, 'plano-sombra.webp', quality=80, alpha_quality=70)
escena['plano'] = {**PL, 'curvas': 'plano-curvas.webp', 'sombra': 'plano-sombra.webp', 'ancho': h.shape[1], 'alto': h.shape[0], 'equidistancia': 25, 'maestras': 100}
print('plano:', h.shape, 'curvas cada 25 m')

escena['creditos'] = ('Relieve (MDT05 y MDT25) y ortofoto (PNOA): © Instituto Geográfico Nacional, IGN (CC BY 4.0) · Carretera, senda, lagos y nombres: '
                      '© colaboradores de OpenStreetMap (ODbL) · Ruta en coche: OSRM · Edificios: Dirección General del Catastro')
(DATA / 'lugar-escena.json').write_text(json.dumps(escena, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
print('escrito data/lugar-escena.json', (DATA / 'lugar-escena.json').stat().st_size // 1024, 'KB')
usados = {v for k in ('alturas',) for x in escena[k].values() for v in [x['archivo']]}
usados |= {escena['orto']['base']['alta'], escena['orto']['base']['baja'], escena['orto']['pueblo']['alta'], escena['orto']['pueblo']['baja'],
           escena['orto']['lejos']['archivo'], 'plano-curvas.webp', 'plano-sombra.webp'} | {b['archivo'] for b in bloques}
for f in OUT.iterdir():
    if f.name not in usados: print('  sobra (se borra):', f.name); f.unlink()
tot = sum(f.stat().st_size for f in OUT.iterdir())
print('img/lugar:', len(list(OUT.iterdir())), 'ficheros,', tot // 1024, 'KB')
