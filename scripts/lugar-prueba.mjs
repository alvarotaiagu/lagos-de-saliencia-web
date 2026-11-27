/* Comprobación del módulo lugar de Lagos de Saliencia (agente Lugar 3D). NO pinta el 3D (reglas de WEBS NEGOCIOS).
   1. Node: las funciones puras de js/lugar.js (sol, luna, la ruta por km, la pendiente, la lectura, la sombra).
   2. Datos: data/lugar-casa.json y data/lugar-ruta.json (el contrato del ENCARGO) y su coherencia: km, tramos, cifras
      de la subida y de la senda rehechas desde la ruta publicada, los cuatro lagos, La Vuelta con fuente;
      data/lugar-escena.json, img/lugar/ (sin ficheros de más) y pesos.
   3. Plan B en Chromium SIN WebGL (--disable-3d-apis): sin JS se ve el respaldo; con JS monta el mapa (cifras, curvas,
      carretera, senda, lagos, hitos), el perfil por kilómetros, la regla, la lista y la sombra de ahora, sin pedir
      Three.js, sin scroll horizontal y sin errores; destruir() repone el respaldo. Escritorio (1280×800) y móvil (390×844).
   4. La escena 3D con Three.js de verdad y un WebGLRenderer FALSO que no pinta: monta sin NaN; la cámara empieza en la
      plaza delante de la fachada; el contador (km, cota, pendiente, hito) en cada hito; los lagos; el raíl nunca bajo el
      suelo; la sombra del relieve; «Saltar el recorrido»; fuera de pantalla no pinta; «Ver el mapa»; ?ligera; el móvil.
   5. Three.js real contra un contexto WebGL DE PEGA (sin GPU, no pinta): el WebGLRenderer auténtico recorre la escena
      sin errores ni avisos.
   Uso: node scripts/lugar-prueba.mjs                 (puerto 8966; un solo Chromium; 1280×800 y 390×844, escala 1)
        node scripts/lugar-prueba.mjs --sin-navegador (solo 1 y 2)
   Se niega a arrancar si hay otra prueba de Playwright en marcha (CLAUDE.md de WEBS NEGOCIOS), salvo --aunque-haya-otra. */
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUERTO = 8966;
let fallos = 0, bien = 0;
const ok = (c, txt) => { if (c) { bien++; console.log('  ok  ', txt); } else { fallos++; console.log('  MAL ', txt); } };
const lee = (f) => fs.readFileSync(path.join(RAIZ, f), 'utf8');
const json = (f) => JSON.parse(lee(f));
const coma = (v, d = 1) => v.toFixed(d).replace('.', ',');
const miles = (v) => { v = Math.round(v); return v >= 1000 ? Math.floor(v / 1000) + '.' + String(v % 1000).padStart(3, '0') : String(v); };
const hav = (a, b) => { const R = Math.PI / 180, p1 = a[1] * R, p2 = b[1] * R, x = Math.sin((p2 - p1) / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin((b[0] - a[0]) * R / 2) ** 2; return 2 * 6371008.8 * Math.asin(Math.sqrt(x)); };
const dentroPol = (x, z, pl) => { let d = false; for (let a = 0, b = pl.length - 1; a < pl.length; b = a++) if ((pl[a][1] > z) !== (pl[b][1] > z) && x < (pl[b][0] - pl[a][0]) * (z - pl[a][1]) / (pl[b][1] - pl[a][1]) + pl[a][0]) d = !d; return d; };

/* ---------- 1. funciones puras ---------- */
console.log('1. funciones puras de js/lugar.js');
const ctxVm = { window: {}, document: { currentScript: null }, location: { href: 'http://localhost/', search: '' }, URL, URLSearchParams, Intl, Date, Math, console, Promise, Float32Array, Float64Array, performance };
ctxVm.window = ctxVm; vm.createContext(ctxVm);
vm.runInContext(lee('js/lugar.js'), ctxVm);
const L = ctxVm.Saliencia.lugar, U = L._util;
const RUTA = json('data/lugar-ruta.json'), CASA = json('data/lugar-casa.json'), ESC = json('data/lugar-escena.json');
const LAT = CASA.lat, LON = CASA.lon;
ok(typeof L.montar === 'function' && typeof U.sol === 'function', 'Saliencia.lugar expone montar() (y las utilidades para las pruebas)');
{
  // mediodía solar del 21-jun en Saliencia: altura ≈ 90 − 43,088 + 23,44 = 70,35°
  const t0 = Date.UTC(2026, 5, 21, 12, 0) - (LON * 4 + 1.8) * 60000;
  let mejor = null; for (let m = -60; m <= 60; m++) { const s = U.sol(new Date(t0 + m * 60000), LAT, LON); if (!mejor || s.alturaGeometrica > mejor.alturaGeometrica) mejor = s; }
  ok(Math.abs(mejor.alturaGeometrica - 70.35) < 0.15 && Math.abs(mejor.azimut - 180) < 2, `sol el 21-jun a mediodía solar: ${mejor.alturaGeometrica.toFixed(2)}° al ${mejor.azimut.toFixed(1)}° (esperado 70,35° al sur)`);
  const inv = U.sol(new Date(Date.UTC(2026, 11, 21, 12, 25)), LAT, LON);
  ok(inv.altura > 22.5 && inv.altura < 24.5, `y el 21-dic: ${inv.altura.toFixed(2)}° (90 − 43,09 − 23,44 = 23,47)`);
  const f1 = U.fraseCielo(new Date(Date.UTC(2026, 10, 27, 14, 0)), LAT, LON), f2 = U.fraseCielo(new Date(Date.UTC(2026, 10, 27, 22, 0)), LAT, LON);
  ok(/sol está al (sur|suroeste)/.test(f1) && /de noche en Saliencia/.test(f2), `frase del cielo: «${f1}» / «${f2}»`);
  const ll = U.luna(new Date(Date.UTC(2026, 11, 24, 2, 0)), LAT, LON), ln = U.luna(new Date(Date.UTC(2026, 11, 9, 12, 0)), LAT, LON);
  ok(ll.luz > 0.97 && ln.luz < 0.04, `luna: llena el 24-dic (luz ${ll.luz.toFixed(2)}), nueva el 9-dic (luz ${ln.luz.toFixed(2)})`);
}
const S = U.recorrido(RUTA);
const KA = RUTA.tramos[0].hasta_km;
{
  const p0 = S.en(0), pf = S.en(99);
  ok(Math.abs(pf.km - RUTA.ruta.at(-1)[3]) < 1e-9 && p0.cota === RUTA.ruta[0][2] && p0.tramo === 'carretera' && S.en(KA + 0.1).tramo === 'senda', 'la ruta por km: empieza en el primer punto, no se pasa del último y sabe en qué tramo está');
  const pe = S.pendiente(4.3), ps = S.pendiente(KA + 1);
  ok(pe > 5 && pe < 13 && ps === null, `pendiente en el km 4,3: ${coma(pe)} % (en la senda no se da: ${ps})`);
  const l1 = U.lectura(S, 4.0), l2 = U.lectura(S, 10.5);
  ok(/^km 4,0 · 1\.\d{3} m · \d+,\d % · /.test(l1) && /^km 10,5 · 1\.\d{3} m · a pie · /.test(l2), `lectura: «${l1}» / «${l2}»`);
  const hA = S.hitoEn(KA);
  ok(hA.aqui && hA.aqui.tipo === 'alto', `hitoEn(${coma(KA, 2)}) = ${hA.aqui && hA.aqui.nombre}`);
}
{
  // la sombra del relieve con un relieve inventado: un muro de 300 m de alto entre x = 400 y 500
  const r = { x0: -1000, z0: -1000, paso: 100, nx: 21, nz: 21 }, muro = (x) => (x > 400 && x < 500 ? 300 : 0), o = new Float32Array(21 * 21);
  const en = (x, z) => o[Math.round((z + 1000) / 100) * 21 + Math.round((x + 1000) / 100)];
  U.sombraRelieve(r, muro, 90, 20, o, 0, 21, 330); const a = en(-200, 0), b = en(300, 0), c = en(700, 0);
  U.sombraRelieve(r, muro, 270, 20, o, 0, 21, 330); const e = en(300, 0), f = en(700, 0);
  U.sombraRelieve(r, muro, 90, -5, o, 0, 21, 330); const g = en(-200, 0);
  ok(a < 0.01 && b < 0.01 && c > 0.99 && e > 0.99 && f < 0.01 && g === 0, `sombra del relieve (muro de 300 m): sol bajo al este → sombra al oeste (${a}, ${b}), luz al este (${c}); al oeste, al revés (${e}, ${f}); de noche, oscuro (${g})`);
}

/* ---------- 2. datos ---------- */
console.log('2. datos');
ok(['lat', 'lon', 'cota'].every((k) => typeof CASA[k] === 'number') && /^C00301200QH37C$/.test(CASA.catastro) && /Catastro/.test(CASA.fuente),
  `lugar-casa.json cumple el contrato { lat, lon, cota, catastro, fuente }: ${CASA.lat}, ${CASA.lon} · ${CASA.cota} m · ${CASA.catastro}`);
{
  const dTA = hav([CASA.lon, CASA.lat], [CASA.gpsTurismoAsturias.lon, CASA.gpsTurismoAsturias.lat]);
  ok(dTA < 20 && CASA.catastroFicha.uso === 'Ocio y Hosteleria' && CASA.catastroFicha.plantas.some((p) => p.planta === '+1' && p.uso === 'HOTELERO'),
    `la casa: el GPS de Turismo Asturias cae a ${dTA.toFixed(1)} m (en la plaza, delante); Catastro: uso «${CASA.catastroFicha.uso}», ${CASA.catastroFicha.m2Construidos} m², bajo cubierta hotelero (los abuhardillados)`);
  ok(CASA.fachada.rumbo > 180 && CASA.fachada.rumbo < 250 && CASA.planta.length >= 5, `fachada de la galería al ${CASA.fachada.rumbo}° (suroeste, a la plaza); ${CASA.planta.length} partes de planta`);
}
const R_ = RUTA.ruta, H_ = RUTA.hitos;
ok(['casa', 'ruta', 'tramos', 'hitos', 'lagos', 'farrapona'].every((k) => k in RUTA) && ['lat', 'lon', 'cota'].every((k) => typeof RUTA.casa[k] === 'number'),
  'lugar-ruta.json lleva { casa, ruta, tramos, hitos, lagos, farrapona }');
ok(R_.every((p) => p.length === 5 && p.slice(0, 4).every(Number.isFinite) && (p[4] === 'carretera' || p[4] === 'senda')), `ruta: ${R_.length} puntos [lon, lat, cota, km, tramo]`);
ok(RUTA.tramos.length === 2 && RUTA.tramos[0].id === 'carretera' && RUTA.tramos[1].id === 'senda' && RUTA.tramos[0].desde_km === 0 && RUTA.tramos[1].desde_km === RUTA.tramos[0].hasta_km && Math.abs(RUTA.tramos[1].hasta_km - R_.at(-1)[3]) < 0.002,
  `tramos: carretera 0 → ${RUTA.tramos[0].hasta_km}, senda → ${RUTA.tramos[1].hasta_km}`);
ok(R_.every((p) => (p[3] <= KA + 1e-6) === (p[4] === 'carretera')), 'cada punto lleva el tramo que le toca por su km');
let suma = 0, crece = true, saltoMax = 0;
for (let i = 1; i < R_.length; i++) { const d = hav(R_[i - 1], R_[i]); suma += d; saltoMax = Math.max(saltoMax, d); if (R_[i][3] <= R_[i - 1][3]) crece = false; }
const kmEx = R_.at(-1)[3];
ok(crece && R_[0][3] === 0 && Math.abs(suma / 1000 - kmEx) / kmEx < 0.003 && saltoMax < 55, `km crecientes; la suma de la ruta da ${(suma / 1000).toFixed(3)} km frente a ${kmEx} (${((suma / 1000 - kmEx) / kmEx * 100).toFixed(2)} %); tramo más largo ${saltoMax.toFixed(1)} m`);
ok(hav(R_[0], [CASA.lon, CASA.lat]) < 30, `la ruta sale a ${hav(R_[0], [CASA.lon, CASA.lat]).toFixed(0)} m de la casa (la calle)`);
{
  // la subida, rehecha desde la ruta publicada (cada 5 m), con la misma regla
  const F = RUTA.farrapona, fino = []; for (let k = 0; k <= KA + 1e-9; k += 0.005) fino.push(S.en(Math.min(k, KA)).cota);
  const media = (fino.at(-1) - fino[0]) / (KA * 1000) * 100;
  let max1 = 0; const n = 200; for (let i = n; i < fino.length; i++) max1 = Math.max(max1, (fino[i] - fino[i - n]) / 10);
  ok(['km', 'cota', 'desnivel', 'pendiente_media', 'pendiente_max'].every((k) => Number.isFinite(F[k])), 'farrapona lleva { km, cota, desnivel, pendiente_media, pendiente_max }');
  ok(Math.abs(F.km - Math.round(KA * 10) / 10) < 1e-9 && Math.abs(F.desnivel - (fino.at(-1) - fino[0])) < 1.5 && Math.abs(F.pendiente_media - media) < 0.06 && Math.abs(F.pendiente_max - max1) < 0.06,
    `la subida rehecha desde la ruta: ${coma(KA, 2)} km, +${(fino.at(-1) - fino[0]).toFixed(0)} m, media ${coma(media, 2)} %, el km más duro ${coma(max1, 2)} % (JSON: ${F.km} km, +${F.desnivel} m, ${F.pendiente_media} %, ${F.pendiente_max} %)`);
  const alto = H_.find((h) => h.tipo === 'alto');
  ok(alto && Math.abs(alto.km - KA) < 0.01 && F.cota === alto.cota && Math.abs(F.cota - +alto.eleOsm) <= 3, `el alto: km ${alto.km}, ${alto.cota} m (OSM dice ${alto.eleOsm} m)`);
  ok(F.porKm.length === Math.ceil(KA) && F.porKm.every((b) => Number.isFinite(b.pendiente)), `perfil por kilómetros: ${F.porKm.map((b) => coma(b.pendiente)).join(' · ')} %`);
  ok(F.vuelta.length >= 1 && F.vuelta.every((v) => v.ano && v.ganador && /^https:\/\//.test(v.url) && v.fuente), `La Vuelta, cada llegada con su fuente: ${F.vuelta.map((v) => v.ano + ' ' + v.ganador).join(' · ')}`);
}
{
  // la senda: desnivel y minutos rehechos (histéresis 3 m; MIDE)
  const Sd = RUTA.senda, cotas = []; for (let k = KA; k <= kmEx + 1e-9; k += 0.005) cotas.push(S.en(k).cota);
  let sube = 0, baja = 0, ref = cotas[0]; for (const v of cotas) { if (v - ref >= 3) { sube += v - ref; ref = v; } else if (ref - v >= 3) { baja += ref - v; ref = v; } }
  const km = kmEx - KA, th = km / 4 * 60, tv = sube / 400 * 60 + baja / 600 * 60, mide = Math.max(th, tv) + Math.min(th, tv) / 2;
  ok(Math.abs(sube - Sd.subida) <= 6 && Math.abs(baja - Sd.bajada) <= 6 && Math.abs(5 * Math.round(mide / 5) - Sd.minutos) <= 5, `senda rehecha: ${coma(km, 2)} km, +${sube.toFixed(0)} / −${baja.toFixed(0)} m, MIDE ${mide.toFixed(0)} min (JSON: +${Sd.subida} / −${Sd.bajada}, ${Sd.minutos} min)`);
}
{
  const nombres = RUTA.lagos.map((l) => l.nombre);
  ok(RUTA.lagos.length === 4 && ['La Cueva', 'Almagrera', 'Cerveriz', 'Calabazosa'].every((n, i) => nombres[i].includes(n)), `los cuatro lagos, en el orden de la senda: ${nombres.join(' · ')}`);
  ok(RUTA.lagos.every((l) => /^way\/\d+$/.test(l.osm) && l.cota > 1500 && l.cota < 1800 && l.area_ha > 0.2 && l.contorno.length > 10 && l.contorno.every((p) => p.length === 2)),
    'cada lago con { nombre, osm, cota, area_ha, contorno }: ' + RUTA.lagos.map((l) => `${l.corto} ${l.cota} m, ${coma(l.area_ha, 2)} ha`).join(' · '));
  ok(RUTA.lagos.every((l, i) => !i || l.km > RUTA.lagos[i - 1].km) && RUTA.lagos.every((l) => l.km > KA && Math.min(...l.contorno.map((p) => hav(p, [S.en(l.km).lon, S.en(l.km).lat]))) < 80),
    'los lagos van en km creciente y la senda pasa a menos de 80 m de la orilla de cada uno: ' + RUTA.lagos.map((l) => `${l.corto} km ${l.km} (${l.aMetros} m)`).join(' · '));
}
ok(H_.length >= 8 && H_[0].tipo === 'casa' && H_[0].km === 0 && H_.every((h, i) => !i || h.km >= H_[i - 1].km) && H_.every((h) => h.nombre && h.tipo && [h.km, h.lat, h.lon, h.cota].every(Number.isFinite)),
  `${H_.length} hitos { nombre, km, lat, lon, cota, tipo } en orden: ` + H_.map((h) => `${h.nombre} ${coma(h.km, 2)}`).join(' · '));
ok(H_.filter((h) => h.tipo !== 'casa').every((h) => /^(node|way|relation)\/\d+$/.test(h.osm || '')), 'cada hito (menos la casa, que va por el Catastro) lleva su elemento de OpenStreetMap');
ok(H_.every((h) => h.tipo === 'casa' || Math.abs(S.en(h.km).cota - h.cota) < 1.5), 'la cota de cada hito es la del perfil en su km');
ok(H_.every((h) => h.tipo === 'casa' || hav([S.en(h.km).lon, S.en(h.km).lat], [h.lon, h.lat]) < 6), 'cada hito está sobre la ruta en su km (< 6 m)');
// la escena
const PB = ESC.alturas.pueblo;
ok(ESC.edificios.length > 100 && ESC.edificios.every((e) => e.planta.length >= 3 && Number.isFinite(e.suelo) && /^#[0-9a-f]{6}$/.test(e.tejado)) && !ESC.edificios.some((e) => e.id.startsWith(CASA.catastro)),
  `escena: ${ESC.edificios.length} partes de edificio del Catastro en el pueblo (la casa no: la modela el módulo)`);
ok(ESC.edificios.filter((e) => e.horreo).length === 1 && ESC.lagos.length === 4 && ESC.lagos.every((l) => /^#[0-9a-f]{6}$/.test(l.color) && l.contorno.length > 10),
  'el hórreo marcado; los cuatro lagos con su color medido en la ortofoto: ' + ESC.lagos.map((l) => `${l.corto} ${l.color}`).join(' · '));
{
  const en = (r, x, z) => x >= r.x0 && z >= r.z0 && x <= r.x0 + r.paso * (r.nx - 1) && z <= r.z0 + r.paso * (r.nz - 1);
  ok(CASA.planta.every((p) => p.anillo.every((q) => en(PB, q[0], q[1]))) && ESC.lagos.every((l) => l.contorno.every((p) => en(ESC.alturas.valle20, p[0], p[1]))), 'la casa cae en el parche del pueblo (4 m) y los lagos dentro de la caja del relieve');
}
{
  const citados = new Set();
  for (const a of Object.values(ESC.alturas)) citados.add(a.archivo);
  for (const k of ['base', 'pueblo']) { citados.add(ESC.orto[k].alta); citados.add(ESC.orto[k].baja); }
  citados.add(ESC.orto.lejos.archivo); for (const b of ESC.orto.bloques) citados.add(b.archivo);
  citados.add(ESC.plano.curvas); citados.add(ESC.plano.sombra);
  const hay = fs.readdirSync(path.join(RAIZ, 'img/lugar'));
  const faltan = [...citados].filter((f) => !hay.includes(f)), sobran = hay.filter((f) => !citados.has(f));
  ok(!faltan.length && !sobran.length, `img/lugar: ${hay.length} ficheros, todos citados por la escena` + (faltan.length ? ' · FALTAN ' + faltan : '') + (sobran.length ? ' · SOBRAN ' + sobran : ''));
  const kb = (f) => fs.statSync(path.join(RAIZ, 'img/lugar', f)).size / 1024, fkb = (f) => fs.statSync(path.join(RAIZ, f)).size / 1024;
  const datosKb = fkb('data/lugar-ruta.json') + fkb('data/lugar-escena.json') + fkb('data/lugar-casa.json');
  const planoKb = kb(ESC.plano.curvas) + kb(ESC.plano.sombra) + kb(ESC.alturas.valle40.archivo) + datosKb;
  const comunKb = fkb('vendor/three-0.160.0.module.min.js') + kb(ESC.alturas.pueblo.archivo) + kb(ESC.alturas.lejos.archivo) + kb(ESC.orto.lejos.archivo) + kb(ESC.alturas.valle40.archivo);
  const ligeraKb = comunKb + kb(ESC.orto.base.baja) + kb(ESC.orto.pueblo.baja);
  const altaKb = comunKb + kb(ESC.alturas.valle20.archivo) + kb(ESC.orto.base.alta) + kb(ESC.orto.pueblo.alta);
  const bloquesKb = ESC.orto.bloques.reduce((s, b) => s + kb(b.archivo), 0);
  console.log(`       pesos: lugar.js ${fkb('js/lugar.js').toFixed(0)} KB · plan B ${planoKb.toFixed(0)} KB · 3D ligera/móvil ${(ligeraKb / 1024).toFixed(2)} MB · escritorio al enseñarse ${(altaKb / 1024).toFixed(2)} MB, con los ${ESC.orto.bloques.length} bloques ${((altaKb + bloquesKb) / 1024).toFixed(2)} MB`);
  ok(planoKb < 500 && ligeraKb < 1800 && altaKb + bloquesKb < 6000, 'pesos dentro de lo que dice el botón (plan B < 500 KB, ligera < 1,8 MB, escritorio < 6 MB)');
}

if (process.argv.includes('--sin-navegador')) { console.log(`\n${bien} bien, ${fallos} mal`); process.exit(fallos ? 1 : 0); }

/* ---------- navegador: uno solo y que se cierra siempre ---------- */
if (!process.argv.includes('--aunque-haya-otra')) {
  let otras = '';
  try { otras = execSync('powershell -NoProfile -Command "(Get-CimInstance Win32_Process -Filter \\"Name=\'chrome-headless-shell.exe\'\\" | Measure-Object).Count"', { encoding: 'utf8' }).trim(); } catch (e) { otras = '0'; }
  if (+otras > 0) { console.log(`\nHay ${otras} procesos chrome-headless-shell de otra prueba en marcha: espero a que acabe (o --aunque-haya-otra).`); process.exit(2); }
}
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.jpg': 'image/jpeg' };
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(new URL(q.url, 'http://x').pathname), f = path.join(RAIZ, u);
  if (!f.startsWith(RAIZ) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'Content-Type': TIPOS[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(PUERTO);
const URLP = `http://localhost:${PUERTO}/scripts/lugar-prueba.html`;
const require = createRequire('C:/Users/alvar/Desktop/WEBS NEGOCIOS/alvarotaiagu.github.io/');
const { chromium } = require('playwright');
const browser = await chromium.launch({ args: ['--disable-3d-apis', '--disable-webgl', '--disable-gpu'] });
const errDe = (page, lista) => {
  page.on('pageerror', (e) => lista.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') lista.push(m.text()); });
  page.on('requestfailed', (q) => lista.push('falla ' + q.url()));
  page.on('response', (r) => { if (r.status() >= 400) lista.push(r.status() + ' ' + r.url()); });
};
try {
  /* ---------- 3. el respaldo y el plan B ---------- */
  console.log('3. respaldo y plan B (Chromium sin WebGL)');
  {
    const c0 = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, javaScriptEnabled: false });
    const p0 = await c0.newPage(); await p0.goto(URLP);
    ok(await p0.locator('[data-modulo="lugar"] .respaldo').isVisible(), 'sin JS se ve el respaldo de Web');
    await c0.close();
  }
  for (const [nombre, vp, movil] of [['escritorio', { width: 1280, height: 800 }, false], ['móvil', { width: 390, height: 844 }, true]]) {
    const ctxB = await browser.newContext({ viewport: vp, deviceScaleFactor: 1, reducedMotion: 'reduce', hasTouch: movil, isMobile: movil });
    const page = await ctxB.newPage(); const errores = []; errDe(page, errores);
    const pedidas = []; page.on('request', (q) => pedidas.push(q.url()));
    await page.goto(URLP + '?fecha=2026-12-21&hora=15:30');
    await page.locator('#lugar').scrollIntoViewIfNeeded();
    await page.waitForFunction(() => window.__lugar && document.querySelectorAll('.lugar__lista li').length > 5 && document.querySelector('.lugar__capa--ahora.es-dia'), null, { timeout: 30000 });
    const e = await page.evaluate(() => {
      const vis = (s) => { const x = document.querySelector(s); if (!x) return false; const r = x.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(x).visibility !== 'hidden'; };
      return {
        est: window.__lugar.estado(), marcas: document.querySelectorAll('.lugar__svg .lugar__marca').length, lista: document.querySelectorAll('.lugar__lista button').length,
        cifras: [...document.querySelectorAll('.lugar__cifras dd')].map((d) => d.textContent), lectura: document.querySelector('.lugar__lectura').textContent,
        mapa: vis('.lugar__mapa') && vis('.lugar__svg') && vis('.lugar__capa--curvas'), perfil: vis('.lugar__perfil svg'), creditos: (document.querySelector('.lugar__creditos') || {}).textContent || '',
        lagos: [...document.querySelectorAll('.lugar__lago')].map((l) => getComputedStyle(l).fill), bloques: document.querySelectorAll('.lugar__km-bloque').length, pend: [...document.querySelectorAll('.lugar__km-pend')].map((t) => t.textContent),
        vuelta: (document.querySelector('.lugar__vuelta') || {}).textContent || '', enlaces: document.querySelectorAll('.lugar__vuelta a').length,
        ahora: document.querySelector('.lugar__ahora-txt').textContent, lienzo: [document.querySelector('.lugar__capa--ahora').width, document.querySelector('.lugar__capa--ahora').height],
        boton: !!document.querySelector('.lugar__boton3d'), ancho: document.documentElement.scrollWidth, vw: innerWidth, respaldo: !!document.querySelector('[data-modulo="lugar"] .respaldo'),
        hMapa: document.querySelector('.lugar__mapa').getBoundingClientRect().height, wMapa: document.querySelector('.lugar__mapa').getBoundingClientRect().width,
        fuente: getComputedStyle(document.querySelector('.lugar__marca-txt')).fontSize,
      };
    });
    const F = RUTA.farrapona;
    ok(e.est.modo === 'plano' && e.mapa && e.perfil && !e.respaldo, `${nombre}: monta el mapa (motivo: ${e.est.motivo}); ${Math.round(e.wMapa)}×${Math.round(e.hMapa)} px con curvas, carretera, senda y perfil`);
    ok(e.marcas === H_.length && e.lista === H_.length && e.cifras.length === 6 && e.cifras[0].startsWith(coma(F.km)) && e.cifras[1] === '+' + F.desnivel + ' m' && e.cifras[3].startsWith(coma(F.pendiente_max)),
      `${nombre}: ${e.marcas} hitos en el mapa y en la lista; cifras: ${e.cifras.join(' · ')}`);
    ok(e.lagos.length === 4 && e.bloques === F.porKm.length && e.pend.length >= F.porKm.length - 1, `${nombre}: los 4 lagos con su color; el perfil con ${e.bloques} bloques por km (${e.pend.join(' ')})`);
    ok(F.vuelta.every((v) => e.vuelta.includes(String(v.ano)) && e.vuelta.includes(v.ganador)) && e.enlaces === F.vuelta.length, `${nombre}: «${e.vuelta}» (cada año enlaza su fuente)`);
    ok(e.lectura === U.lectura(S, 0), `${nombre}: la regla empieza en «${e.lectura}»`);
    const rot = await page.evaluate(() => {
      const ts = [...document.querySelectorAll('.lugar__mapa .lugar__marca-txt')].filter((t) => getComputedStyle(t).display !== 'none');
      const bs = ts.map((t) => t.getBoundingClientRect()), m = document.querySelector('.lugar__mapa').getBoundingClientRect(); let choques = 0, fuera = 0;
      for (let i = 0; i < bs.length; i++) { if (bs[i].left < m.left - 1 || bs[i].right > m.right + 1 || bs[i].top < m.top - 1 || bs[i].bottom > m.bottom + 1) fuera++; for (let j = i + 1; j < bs.length; j++) if (!(bs[i].right <= bs[j].left || bs[j].right <= bs[i].left || bs[i].bottom <= bs[j].top || bs[j].bottom <= bs[i].top)) choques++; }
      return { n: ts.length, choques, fuera, grandes: ts.filter((t) => t.closest('.lugar__marca--casa, .lugar__marca--alto, .lugar__marca--lago')).map((t) => t.textContent), alto: Math.round(Math.min(...bs.map((b) => b.height))) };
    });
    ok(rot.choques === 0 && rot.fuera === 0 && rot.grandes.length >= 4, `${nombre}: ${rot.n} rótulos en el mapa sin pisarse ni salirse (grandes: ${rot.grandes.join(', ')}); el más bajo mide ${rot.alto} px`);
    ok(/A las 15:30: el sol está al suroeste, a \d+°/.test(e.ahora) && e.lienzo[0] > 100, `${nombre}: la sombra de ahora (21-dic 15:30) pintada (${e.lienzo.join('×')} celdas): «${e.ahora.split('.')[0]}.»`);
    ok(/IGN/.test(e.creditos) && /OpenStreetMap/.test(e.creditos) && /Catastro/.test(e.creditos) && /OSRM/.test(e.creditos), `${nombre}: créditos a la vista (IGN, OpenStreetMap, OSRM, Catastro)`);
    ok(e.ancho <= e.vw, `${nombre}: sin scroll horizontal (${e.ancho} ≤ ${e.vw})`);
    ok(!pedidas.some((u) => /three-0\.160|orto-|alturas-20|alturas-pueblo|alturas-lejos/.test(u)), `${nombre}: el plan B no pide Three.js ni las imágenes de la escena (${pedidas.filter((u) => /img\/lugar/.test(u)).map((u) => u.split('/').pop().split('?')[0]).join(', ')})`);
    ok(!e.boton, `${nombre}: sin WebGL y con movimiento reducido no se ofrece el 3D`);
    const lagoH = H_.find((h) => h.tipo === 'lago');
    const r1 = await page.evaluate((k) => { const r = document.querySelector('.lugar__regla'); r.value = Math.round(k * 100); r.dispatchEvent(new Event('input')); return { t: document.querySelector('.lugar__lectura').textContent, cerca: [...document.querySelectorAll('.lugar__marca.es-cerca')].length, val: r.getAttribute('aria-valuetext') }; }, lagoH.km);
    ok(r1.t === U.lectura(S, lagoH.km) && r1.t.includes(lagoH.nombre) && r1.cerca >= 1 && r1.val === r1.t, `${nombre}: regla al km ${coma(lagoH.km, 2)} → «${r1.t}» y su marca resaltada`);
    const r2 = await page.evaluate(() => { document.querySelectorAll('.lugar__hito-btn')[2].click(); return document.querySelector('.lugar__lectura').textContent; });
    ok(r2 === U.lectura(S, H_[2].km), `${nombre}: el botón de la lista lleva a su hito («${r2}»)`);
    await page.focus('.lugar__regla'); await page.keyboard.press('Home'); await page.keyboard.press('ArrowRight');
    ok((await page.locator('.lugar__lectura').textContent()).startsWith('km 0,0'), `${nombre}: la regla se mueve con el teclado`);
    if (movil) ok(parseFloat(e.fuente) >= 200, `${nombre}: los rótulos del mapa se agrandan en pantalla estrecha (${e.fuente} en unidades del mapa)`);
    ok(errores.length === 0, `${nombre}: sin errores de carga ni de consola` + (errores.length ? ': ' + errores.slice(0, 4).join(' | ') : ''));
    const rep = await page.evaluate(() => { window.__lugar.destruir(); return { resp: !!document.querySelector('[data-modulo="lugar"] .respaldo'), mod: !!document.querySelector('.lugar-mod') }; });
    ok(rep.resp && !rep.mod, `${nombre}: destruir() repone el respaldo`);
    await ctxB.close();
  }
  {
    const ctxN = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
    const pn = await ctxN.newPage(); await pn.goto(URLP + '?fecha=2026-12-21&hora=23:00');
    await pn.locator('#lugar').scrollIntoViewIfNeeded();
    await pn.waitForFunction(() => document.querySelector('.lugar__capa--ahora.es-noche'), null, { timeout: 20000 });
    ok(/de noche/.test(await pn.locator('.lugar__ahora-txt').textContent()), 'de noche (21-dic 23:00) el mapa lleva el velo de la noche y lo dice');
    await ctxN.close();
  }

  /* ---------- 4. la escena 3D con un WebGLRenderer falso (no pinta) ---------- */
  console.log('4. escena 3D con renderizador falso (no pinta)');
  const ENVOLTORIO = `import * as T from '/vendor/three-0.160.0.module.min.js?real';
export * from '/vendor/three-0.160.0.module.min.js?real';
export class WebGLRenderer {
  constructor(o) { this.domElement = o.canvas; this.outputColorSpace = 'srgb'; this.capabilities = { getMaxAnisotropy: () => 8 }; this.info = { render: { triangles: 0, calls: 0 } };
    this._pr = 1; this._rt = null; window.__pintadas = 0; }
  setPixelRatio(v) { this._pr = v; } getPixelRatio() { return this._pr; } setSize() {} setClearColor() {} initTexture() {} compile() {} clear() {}
  setRenderTarget(t) { this._rt = t; } getRenderTarget() { return this._rt; }
  render(esc, cam) {
    window.__pintadas++; let tri = 0, calls = 0;
    esc.updateMatrixWorld();
    esc.traverse((o) => { if ((o.isMesh || o.isPoints || o.isSprite || o.isLine) && o.visible && o.geometry) { calls++; const g = o.geometry; let n = g.index ? g.index.count : g.attributes.position.count;
      if (g.drawRange && Number.isFinite(g.drawRange.count)) n = Math.min(n, g.drawRange.count); if (o.isMesh) tri += n / 3 * (o.isInstancedMesh ? o.count : 1);
      for (const k of ['position', 'normal', 'uv', 'color']) { const pa = g.attributes[k] && g.attributes[k].array; if (pa && !window.__nan) { for (let i = 0; i < pa.length; i += 37) if (!Number.isFinite(pa[i])) { window.__nan = (o.name || o.type) + ' ' + k + ' ' + i; break; } } }
      if (g.index && !window.__nan) { const ia = g.index.array, np = g.attributes.position.count; for (let i = 0; i < ia.length; i += 29) if (!(ia[i] < np)) { window.__nan = (o.name || o.type) + ' índice fuera ' + i; break; } }
      const e = o.matrixWorld.elements; if (!window.__nan && !e.every(Number.isFinite)) window.__nan = (o.name || o.type) + ' matriz'; } });
    this.info.render.triangles = tri; this.info.render.calls = calls;
    if (![cam.position.x, cam.position.y, cam.position.z, cam.quaternion.x, cam.quaternion.w].every(Number.isFinite)) throw new Error('cámara con NaN');
  }
  dispose() {}
}`;
  const fuerza3d = async (ctx) => {
    await ctx.route((u) => u.pathname.endsWith('/vendor/three-0.160.0.module.min.js') && !u.search.includes('real'), (q) => q.fulfill({ status: 200, contentType: 'text/javascript', body: ENVOLTORIO }));
  };
  const abrir3d = async (ctx, query) => {
    const page = await ctx.newPage(); const errores = []; errDe(page, errores);
    await page.goto(URLP + '?lugar=3d&' + query);
    await page.locator('#lugar').scrollIntoViewIfNeeded();
    await page.waitForFunction(() => window.__lugar && window.__lugar.estado().t3 && window.__pintadas > 0 && window.__lugar.estado().t3.luz, null, { timeout: 90000 }).catch((err) => { console.log('    errores:', errores.join(' | ')); throw err; });
    return { page, errores };
  };
  const irKm = async (page, km) => {
    await page.evaluate((km) => window.__lugar.irA(km), km);
    await page.waitForFunction((km) => { const t = window.__lugar.estado().t3; return t && Math.abs(t.km - km) < 0.004; }, km, { timeout: 20000 });
    await page.waitForTimeout(60);
  };
  const irP = async (page, pp) => {
    await page.evaluate((pp) => { const pista = document.querySelector('.lugar__pista'), e = document.querySelector('.lugar__escenario'); scrollTo(0, pista.getBoundingClientRect().top + scrollY - parseFloat(getComputedStyle(e).top) + pp * (pista.offsetHeight - e.offsetHeight) + 1); }, pp);
    await page.waitForFunction((pp) => { const t = window.__lugar.estado().t3; return t && Math.abs(t.p - pp) < 0.002; }, pp, { timeout: 20000 });
    await page.waitForTimeout(60);
  };
  const leer = (page) => page.evaluate(() => ({ km: document.querySelector('.lugar__km-n').textContent, cota: document.querySelector('.lugar__cota-n').textContent, pend: document.querySelector('.lugar__pend').textContent,
    donde: document.querySelector('.lugar__donde').textContent, rot: [...document.querySelectorAll('.lugar__hito.es-visible')].map((b) => b.textContent), t: window.__lugar.estado().t3, nan: window.__nan || null,
    barra: +document.querySelector('.lugar__barra-recorte').getAttribute('width') }));
  const ctx3 = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, reducedMotion: 'no-preference' });
  await fuerza3d(ctx3);
  const { page, errores } = await abrir3d(ctx3, 'fecha=2026-06-21&hora=13:30');
  const e0 = await page.evaluate(() => ({ est: window.__lugar.estado(), sticky: getComputedStyle(document.querySelector('.lugar__escenario')).position, pista: document.querySelector('.lugar__pista').offsetHeight / innerHeight,
    cielo: document.querySelector('.lugar__cielo').textContent, barra: document.querySelectorAll('.lugar__barra-hitos button').length }));
  const t0 = e0.est.t3;
  ok(e0.est.modo === '3d' && e0.sticky === 'sticky' && e0.pista > 5, `modo 3D montado; el escenario se pega en una pista de ${e0.pista.toFixed(1)} pantallas`);
  console.log(`       triángulos ${Math.round(t0.triangulos)} · llamadas ${t0.llamadas} · teselas ${t0.teselas} (${t0.conBloque} con ortofoto de detalle) · malla ${t0.malla} m · edificios ${t0.edificios} · piezas de la casa ${t0.piezasCasa} · calidad ${t0.calidad}`);
  ok(t0.triangulos > 150000 && t0.triangulos < 900000 && t0.llamadas < 260 && t0.malla === 20, 'triángulos y llamadas de dibujo en un rango razonable; relieve a 20 m');
  ok(!(await page.evaluate(() => window.__nan)), 'ninguna geometría, índice ni matriz con NaN o fuera de rango');
  ok(t0.casa && t0.piezasCasa > 30 && t0.lagos.length === 4 && t0.lagos.every((l, i) => Math.abs(l.y - ESC.lagos[i].nivel - 0.4) < 0.01), `la casa (${t0.piezasCasa} piezas) y los 4 lagos a la cota de su agua`);
  ok(/^A las 13:30: el sol está al (sur|sureste|suroeste), a 6\d°/.test(e0.cielo) && t0.sombraMedia > 0.8, `21-jun 13:30: ${e0.cielo} Relieve al sol: ${(t0.sombraMedia * 100).toFixed(0)} %`);
  ok(e0.barra === H_.filter((h) => ['casa', 'alto', 'lago'].includes(h.tipo)).length, `la barra lleva ${e0.barra} botones (casa, alto y lagos)`);
  ok(t0.railMin > 18 && t0.railMax < 700, `el raíl de la cámara va siempre entre ${t0.railMin.toFixed(0)} y ${t0.railMax.toFixed(0)} m sobre el suelo`);
  // el principio: en la plaza, delante de la galería, a la altura de los ojos, fuera de cualquier edificio
  await irP(page, 0);
  const q0 = await leer(page);
  {
    const [x, , z] = q0.t.cam, dentro = ESC.edificios.some((e) => dentroPol(x, z, e.planta)) || CASA.planta.some((p) => dentroPol(x, z, p.anillo));
    const dCasa = Math.hypot(x, z);
    ok(q0.km === '0,0' && q0.donde.startsWith('Lagos de Saliencia') && q0.rot.includes('Lagos de Saliencia') && q0.t.hCam > 1 && q0.t.hCam < 4 && !dentro && dCasa > 12 && dCasa < 35,
      `p = 0: «${q0.donde}»; la cámara en la plaza a ${dCasa.toFixed(0)} m del centro de la casa y a ${q0.t.hCam.toFixed(1)} m del suelo, fuera de los edificios; rótulos: ${q0.rot.join(' · ')}`);
  }
  // el contador hito a hito
  let hMin = 1e9, hMax = 0;
  for (const h of H_.slice(1)) {
    await irKm(page, h.km);
    const q = await leer(page);
    hMin = Math.min(hMin, q.t.hCam); hMax = Math.max(hMax, q.t.hCam);
    const pt = S.en(q.t.km), dMarca = Math.hypot(q.t.marca[0] - (pt.lon - ESC.origen.lon) * ESC.origen.kx, q.t.marca[2] - (ESC.origen.lat - pt.lat) * ESC.origen.kz);
    const pe = S.pendiente(q.t.km), pEsp = pe === null ? ' · a pie' : ' · ' + coma(Math.max(0, pe)) + ' %';
    const fallo = [q.km !== coma(q.t.km) && 'km', Math.abs(q.t.km - h.km) > 0.005 && 'lejos del hito', q.cota !== miles(pt.cota) && 'cota ' + miles(pt.cota), q.pend !== pEsp && 'pendiente ' + pEsp, !q.donde.includes(h.nombre) && 'hito',
      dMarca > 8 && 'marca a ' + dMarca.toFixed(1) + ' m', Math.abs(q.barra - q.t.km / S.total * 1000) > 2 && 'barra', h.tipo === 'lago' && !q.t.orillas.includes(h.nombre) && 'orilla'].filter(Boolean);
    ok(!fallo.length, `km ${q.km} · ${q.cota} m${q.pend} · «${q.donde}» · rótulos: ${q.rot.join(' · ') || '(ninguno)'} · cámara a ${q.t.hCam.toFixed(0)} m` + (fallo.length ? ' · FALLA: ' + fallo.join(', ') : ''));
  }
  const alto = await (async () => { await irKm(page, KA); return leer(page); })();
  ok(RUTA.farrapona.vuelta.every((v) => alto.donde.includes(String(v.ano))), `en el alto: «${alto.donde}»`);
  await irP(page, 1);
  const qf = await leer(page);
  ok(qf.km === coma(S.total) && /Calabazosa/.test(qf.donde + qf.rot.join(' ')) && qf.t.hCam > 8 && qf.t.hCam < 80, `p = 1: km ${qf.km}, «${qf.donde}»; la cámara a ${qf.t.hCam.toFixed(0)} m sobre la orilla del último lago`);
  ok(hMin > 15 && hMax < 700 && qf.t.bloques >= 6, `por el camino la cámara va entre ${hMin.toFixed(0)} y ${hMax.toFixed(0)} m sobre el suelo; ${qf.t.bloques} bloques de ortofoto de detalle cargados`);
  await irP(page, 0.4);
  const salto = await page.evaluate(() => { const b = document.querySelector('.lugar__saltar'); b.focus(); const foco = document.activeElement === b; b.click(); const r = document.querySelector('.lugar__pista').getBoundingClientRect(); return { foco, abajo: r.bottom, vh: innerHeight }; });
  ok(salto.foco && salto.abajo < salto.vh * 0.3, `«Saltar el recorrido» (con teclado) deja el final de la pista a ${Math.round(salto.abajo)} px del borde de arriba`);
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(400);
  const fuera = await page.evaluate(() => { const a = window.__pintadas; return new Promise((z) => setTimeout(() => z(window.__pintadas - a), 700)); });
  ok(fuera === 0, `fuera de pantalla no pinta (${fuera} fotogramas en 0,7 s)`);
  await page.evaluate(() => document.querySelector('.lugar__verplano').click());
  const pl = await page.evaluate(() => ({ modo: window.__lugar.estado().modo, boton: !!document.querySelector('.lugar__boton3d'), lienzo: !!document.querySelector('canvas.lugar__lienzo'), lista: document.querySelectorAll('.lugar__lista li').length }));
  ok(pl.modo === 'plano' && pl.boton && !pl.lienzo && pl.lista === H_.length, '«Ver el mapa» vuelve al plan B (sin lienzo) y ofrece volver al 3D');
  const rep = await page.evaluate(() => { window.__lugar.destruir(); return !!document.querySelector('[data-modulo="lugar"] .respaldo') && !document.querySelector('.lugar-mod'); });
  ok(rep, 'destruir() repone el respaldo');
  ok(errores.length === 0, 'sin errores en consola ni de carga' + (errores.length ? ': ' + errores.slice(0, 4).join(' | ') : ''));
  await page.close();
  {
    const { page: pd, errores: ed } = await abrir3d(ctx3, 'fecha=2026-12-21&hora=16:30');
    const t = await pd.evaluate(() => window.__lugar.estado().t3);
    ok(t.sombraMedia < t0.sombraMedia - 0.2 && t.sol.altura > 2 && t.sol.altura < 12, `21-dic 16:30: sol a ${t.sol.altura.toFixed(1)}° al ${t.sol.azimut.toFixed(0)}°; al sol queda el ${(t.sombraMedia * 100).toFixed(0)} % del relieve (21-jun 13:30: ${(t0.sombraMedia * 100).toFixed(0)} %)`);
    const tn = await (async () => { const { page: pn, errores: en } = await abrir3d(ctx3, 'fecha=2026-12-24&hora=02:00'); const x = await pn.evaluate(() => ({ t: window.__lugar.estado().t3, cielo: document.querySelector('.lugar__cielo').textContent })); await pn.close(); return { ...x, en }; })();
    ok(tn.t.sol.altura < -40 && /de noche/.test(tn.cielo) && tn.en.length === 0, `de noche (24-dic 02:00, luna llena): «${tn.cielo}»`);
    ok(ed.length === 0, 'sin errores' + (ed.length ? ': ' + ed.join(' | ') : ''));
    await pd.close();
  }
  {
    const pedidas = [];
    const pg = await ctx3.newPage(); const eg = []; errDe(pg, eg); pg.on('request', (q) => { if (/img\/lugar\//.test(q.url())) pedidas.push(q.url().split('/').pop().split('?')[0]); });
    await pg.goto(URLP + '?lugar=3d&ligera'); await pg.locator('#lugar').scrollIntoViewIfNeeded();
    await pg.waitForFunction(() => window.__lugar && window.__lugar.estado().t3 && window.__lugar.estado().t3.luz, null, { timeout: 90000 });
    await irP(pg, 0.6);
    const t = await pg.evaluate(() => window.__lugar.estado().t3);
    ok(t.malla === 40 && t.calidad === 1 && t.bloques === 0 && !pedidas.some((a) => /-2048|orto-b\d|alturas-20/.test(a)) && t.triangulos < t0.triangulos * 0.6 && eg.length === 0,
      `?ligera: relieve a ${t.malla} m, calidad ${t.calidad}, ${Math.round(t.triangulos)} triángulos, sin bloques ni ortofotos grandes (${[...new Set(pedidas)].length} ficheros)`);
    await pg.close();
  }
  await ctx3.close();
  {
    const ctxM = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, reducedMotion: 'no-preference' });
    await fuerza3d(ctxM);
    let pidioThree = false; const pedidas = [];
    const pm = await ctxM.newPage(); const erroresM = []; errDe(pm, erroresM);
    pm.on('request', (q) => { if (/three-0\.160/.test(q.url())) pidioThree = true; if (/img\/lugar\//.test(q.url())) pedidas.push(q.url().split('/').pop().split('?')[0]); });
    await pm.goto(URLP + '?lugar=3d');
    await pm.locator('#lugar').scrollIntoViewIfNeeded();
    await pm.waitForFunction(() => window.__lugar && document.querySelectorAll('.lugar__lista li').length > 5);
    const m0 = await pm.evaluate(() => ({ modo: window.__lugar.estado().modo, boton: (document.querySelector('.lugar__boton3d') || {}).textContent, ancho: document.documentElement.scrollWidth, alto: document.querySelector('.lugar__boton3d').getBoundingClientRect().height }));
    ok(m0.modo === 'plano' && /Ver el recorrido en 3D/.test(m0.boton || '') && m0.alto >= 44 && !pidioThree && !pedidas.some((a) => /orto-|alturas-(20|pueblo|lejos)/.test(a)) && m0.ancho <= 390,
      `móvil: mapa con el botón «${m0.boton}» (${Math.round(m0.alto)} px de alto), sin pedir Three.js ni la escena; sin scroll horizontal`);
    await pm.evaluate(() => document.querySelector('.lugar__boton3d').click());
    await pm.waitForFunction(() => window.__lugar.estado().t3 && window.__pintadas > 0 && window.__lugar.estado().t3.luz, null, { timeout: 90000 });
    const m1 = await pm.evaluate(() => ({ est: window.__lugar.estado(), ancho: document.documentElement.scrollWidth, nan: window.__nan || null }));
    ok(m1.est.modo === '3d' && m1.ancho <= 390 && !m1.nan && m1.est.t3.malla === 40, `al pulsar monta el 3D ligero (relieve a ${m1.est.t3.malla} m, ${Math.round(m1.est.t3.triangulos)} triángulos), sin scroll horizontal`);
    ok(!pedidas.some((a) => /-2048|orto-b\d|alturas-20/.test(a)), 'el móvil pide solo las ortofotos pequeñas: ' + [...new Set(pedidas)].join(', '));
    ok(erroresM.length === 0, 'móvil sin errores' + (erroresM.length ? ': ' + erroresM.join(' | ') : ''));
    await ctxM.close();
  }

  /* ---------- 5. Three.js de verdad contra un contexto WebGL DE PEGA ---------- */
  console.log('5. Three.js real contra un contexto WebGL de pega (sin GPU, no pinta)');
  const ENVOLTORIO2 = `import * as T from '/vendor/three-0.160.0.module.min.js?real';
export * from '/vendor/three-0.160.0.module.min.js?real';
function pega(canvas) {
  if (typeof window.WebGL2RenderingContext === 'undefined') window.WebGL2RenderingContext = class WebGL2RenderingContext {};
  const C = window.WebGL2RenderingContext.prototype;
  window.__fuentes = []; window.__gl = { dibujos: 0, programas: 0, texturas: 0 };
  const num = { 34930: 16, 35660: 16, 35661: 32, 3379: 8192, 34076: 8192, 34921: 16, 36347: 4096, 36348: 30, 36349: 1024, 36183: 4, 34024: 8192, 32883: 2048, 35071: 2048, 34852: 8, 36063: 8 };
  const f = {
    getContextAttributes: () => ({ alpha: false, depth: true, stencil: false, antialias: true, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: 'default', failIfMajorPerformanceCaveat: false }),
    getParameter: (p) => p === 7938 ? 'WebGL 2.0 (de pega)' : p === 35724 ? 'WebGL GLSL ES 3.00 (de pega)' : (p === 3088 || p === 2978) ? new Int32Array([0, 0, 300, 150]) : p === 3386 ? new Int32Array([8192, 8192]) : (num[p] || 0),
    getExtension: () => null, getSupportedExtensions: () => [], getShaderPrecisionFormat: () => ({ precision: 23, rangeMin: 127, rangeMax: 127 }),
    createShader: (t) => ({ tipo: t }), shaderSource: (sh, src) => { sh.src = src; window.__fuentes.push({ tipo: sh.tipo === 35633 ? 'vert' : 'frag', src }); },
    createProgram: () => { window.__gl.programas++; return {}; }, createTexture: () => { window.__gl.texturas++; return {}; },
    getShaderParameter: () => true, getProgramParameter: (pr, p) => (p === 35714 || p === 35715 ? true : 0), getShaderInfoLog: () => '', getProgramInfoLog: () => '',
    getUniformLocation: () => null, getAttribLocation: () => -1, getActiveUniform: () => null, getActiveAttrib: () => null,
    checkFramebufferStatus: () => 36053, getError: () => 0, isContextLost: () => false,
    drawArrays: () => { window.__gl.dibujos++; }, drawElements: () => { window.__gl.dibujos++; }, drawArraysInstanced: () => { window.__gl.dibujos++; }, drawElementsInstanced: () => { window.__gl.dibujos++; },
  };
  const propios = { constructor: { name: 'WebGL2RenderingContext' }, canvas, drawingBufferWidth: 300, drawingBufferHeight: 150, drawingBufferColorSpace: 'srgb', unpackColorSpace: 'srgb' };
  return new Proxy(propios, {
    get(t, k) { if (Object.hasOwn(t, k)) return t[k]; if (Object.hasOwn(f, k)) return f[k]; if (typeof k === 'string' && typeof C[k] === 'number') return C[k];
      if (typeof k !== 'string') return undefined; return /^create/.test(k) ? () => ({}) : () => undefined; },
    set(t, k, v) { t[k] = v; return true; },
  });
}
export class WebGLRenderer extends T.WebGLRenderer {
  constructor(o) { super(Object.assign({}, o, { context: pega(o.canvas) })); window.__pintadas = 0; const r = this.render.bind(this); this.render = (e, c) => { window.__pintadas++; return r(e, c); }; }
}`;
  const ctx5 = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, reducedMotion: 'no-preference' });
  await ctx5.route((u) => u.pathname.endsWith('/vendor/three-0.160.0.module.min.js') && !u.search.includes('real'), (q) => q.fulfill({ status: 200, contentType: 'text/javascript', body: ENVOLTORIO2 }));
  const p5 = await ctx5.newPage();
  const err5 = []; errDe(p5, err5);
  const avisos5 = []; p5.on('console', (m) => { if (/THREE\./.test(m.text())) avisos5.push(m.text().slice(0, 300)); });
  await p5.goto(URLP + '?lugar=3d&fecha=2026-11-27&hora=11:00');
  await p5.locator('#lugar').scrollIntoViewIfNeeded();
  await p5.waitForFunction(() => window.__lugar && window.__lugar.estado().t3 && window.__pintadas > 1 && window.__lugar.estado().t3.luz, null, { timeout: 90000 });
  await irP(p5, 0.03); await irP(p5, 0.5); await irP(p5, 0.995);
  const g5 = await p5.evaluate(() => ({ gl: window.__gl, n: window.__fuentes.length }));
  ok(g5.gl.programas >= 4 && g5.gl.dibujos > 50, `el WebGLRenderer de verdad recorre la escena sin errores: ${g5.gl.programas} programas, ${g5.n} shaders, ${g5.gl.dibujos} llamadas de dibujo (a la nada); ningún ShaderMaterial propio`);
  ok(avisos5.length === 0 && err5.length === 0, 'Three.js no avisa de nada (texturas, materiales, uniformes)' + (avisos5.length + err5.length ? ': ' + avisos5.concat(err5).slice(0, 4).join(' | ') : ''));
  await p5.evaluate(() => window.__lugar.destruir());
  await ctx5.close();
} finally {
  await browser.close();
  srv.close();
}
console.log(`\n${bien} bien, ${fallos} mal`);
process.exit(fallos ? 1 : 0);
