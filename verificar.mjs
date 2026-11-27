/* Verificación de la web de Lagos de Saliencia (Playwright, UN navegador, ventanas pequeñas, escala 1).
   Uso: node verificar.mjs            (puerto 8965, o el de la variable PUERTO; todo)
        node verificar.mjs 3 7        (solo esos bloques, para depurar)
   Sin capturas: lo que hay que mirar a ojo va en el README. El 3D NO se pinta: el navegador arranca con
   --disable-3d-apis, la página se abre con ?sin-webgl y js/lugar.js, js/lugar/, css/lugar.css y vendor/ se sirven VACÍOS
   (del 3D solo se comprueba que existe su contenedor y que el respaldo se ve). Google Maps se sirve falso y cualquier otra
   petición a terceros (Booking incluido) se corta y se apunta: no se hace ninguna petición de verdad fuera.
   Todo va con movimiento reducido salvo el bloque 12, una vez y al final. Mide comportamiento, no aspecto.
   Las comprobaciones de la lista de trampas (memoria feedback_checklist_web_desde_cero) llevan su número entre corchetes. */
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const require = createRequire('C:/Users/alvar/Desktop/WEBS NEGOCIOS/alvarotaiagu.github.io/');
const { chromium } = require('playwright');

const RAIZ = path.dirname(fileURLToPath(import.meta.url));
const PUERTO = +process.env.PUERTO || 8965;
const SOLO = process.argv.slice(2).map(Number).filter(Boolean);
const toca = (n) => !SOLO.length || SOLO.includes(n);
const TIPOS = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json',
  '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const VACIOS = new Set(['/js/lugar.js', '/css/lugar.css']);
const servidor = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p === '/') p = '/index.html';
  if (VACIOS.has(p) || p.startsWith('/vendor/') || p.startsWith('/js/lugar/')) { res.writeHead(200, { 'Content-Type': TIPOS[path.extname(p)] || 'text/plain' }); res.end(''); return; }
  const f = path.join(RAIZ, p);
  if (!f.startsWith(RAIZ) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('no'); return; }
  res.writeHead(200, { 'Content-Type': TIPOS[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
servidor.on('error', (e) => { console.error(`El puerto ${PUERTO} está ocupado (¿otra sesión?): ${e.message}`); process.exit(2); });
await new Promise((r) => servidor.listen(PUERTO, r));
const BASE = `http://localhost:${PUERTO}/`;
const PAG = BASE + 'index.html?sin-webgl';

const fallos = [];
let nOk = 0;
const comprobar = (cond, m, detalle) => { if (cond) { nOk++; console.log('  ok     ' + m); } else { fallos.push(m); console.log('  FALLO  ' + m + (detalle !== undefined ? ' → ' + JSON.stringify(detalle).slice(0, 700) : '')); } };
const nota = (m) => console.log('  ·      ' + m);
const LLAVE = 'saliencia-cookies';
const sinCookies = `try { localStorage.setItem('${LLAVE}', 'si'); } catch (e) {}`;
const existe = (f) => fs.existsSync(path.join(RAIZ, f));
const leer = (f) => fs.readFileSync(path.join(RAIZ, f), 'utf8');
const json = (f) => JSON.parse(leer(f));
const textoDe = (h) => h.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<template[\s\S]*?<\/template>/g, ' ').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/<svg[\s\S]*?<\/svg>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
const D = json('data/saliencia.json');
const DIST = json('data/distancias.json');
const FOT = json('img/fotos/fotos.json');
const RUTA = existe('data/lugar-ruta.json') ? json('data/lugar-ruta.json') : null;
const kmTxt = (v) => (v < 30 ? (Math.round(v * 10) / 10).toFixed(1).replace('.', ',').replace(/,0$/, '') : String(Math.round(v)));
const tiempoTxt = (m) => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ' ' + String(m % 60).padStart(2, '0') + ' min' : ''}` : `${m} min`);
const IDS = D.apartamentos.map((a) => a.id);

/* ================= 1. archivos (sin navegador) ================= */
if (toca(1)) {
  console.log('\n1. Archivos, textos, fotos y contrato');
  const htmls = fs.readdirSync(RAIZ).filter((f) => f.endsWith('.html') && !f.endsWith('.src.html'));
  comprobar(['index.html', '404.html', 'aviso-legal.html', 'privacidad.html', 'cookies.html', 'accesibilidad.html'].every((f) => htmls.includes(f)), 'están la página, el 404 y las cuatro legales');
  for (const f of htmls) {
    const s = leer(f);
    comprobar(/^<!DOCTYPE html>\s*<html lang="es">\s*<head>\s*<meta charset="utf-8">\s*<meta name="robots" content="noindex, nofollow">/.test(s), `${f}: charset lo primero, noindex, nofollow detrás y lang="es"`);
    const sinPlant = s.replace(/<template[\s\S]*?<\/template>/g, '');
    const ids = [...sinPlant.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
    const rep = ids.filter((x, i) => ids.indexOf(x) !== i);
    comprobar(rep.length === 0 && !/<!--parte:/.test(s) && !/<!--[a-z-]+-->/.test(s), `${f}: sin ids repetidos y con todas las partes puestas`, [...new Set(rep)]);
  }
  comprobar(['.nojekyll', 'manifest.json', 'img/og.jpg', 'marca/favicon.svg', 'marca/favicon-32.png', 'marca/apple-touch-icon.png', 'marca/icono-512.png', 'marca/logo.png', 'css/fuentes.css'].every(existe), 'están .nojekyll, manifest, og, favicons, logo y la letra');
  const html = leer('index.html');
  const rutas = new Set();
  for (const m of html.matchAll(/(src|srcset|href)="([^"]+)"/g)) for (const parte of (/srcset/.test(m[1]) ? m[2].split(',') : [m[2]])) {
    const r = parte.trim().split(/\s+/)[0].split('?')[0];
    if (r && r !== './' && !/^(https?:|mailto:|tel:|#|data:)/.test(r)) rutas.add(r);
  }
  const faltan = [...rutas].filter((r) => !existe(r) && !/^(css\/lugar\.css|js\/lugar\.js)$/.test(r));
  comprobar(faltan.length === 0, `index.html: existen los ${rutas.size} archivos que enlaza`, faltan);
  const fuentesCss = leer('css/fuentes.css');
  comprobar([...fuentesCss.matchAll(/url\(\.\.\/(fuentes\/[^)]+)\)/g)].every((m) => existe(m[1])) && !/fonts\.(googleapis|gstatic)\.com/.test(html + fuentesCss), 'la letra va autoalojada (Mona Sans): ninguna llamada a Google Fonts');
  // FOTOS: la regla dura del encargo
  comprobar(FOT.every((f) => !/cycling|trekking/.test(f.origen)), 'fotos: ni home__cycling ni home__trekking (banco de imágenes, no son de Somiedo)');
  const faltanF = []; for (const f of FOT) for (const w of f.anchos) for (const e of ['webp', 'jpg']) if (!existe(`img/fotos/${f.nombre}-${w}.${e}`)) faltanF.push(`${f.nombre}-${w}.${e}`);
  const anchosReales = FOT.filter((f) => !f.anchos.every((w) => w <= f.ancho) || f.anchos[f.anchos.length - 1] !== f.ancho);
  comprobar(faltanF.length === 0 && anchosReales.length === 0, `las ${FOT.length} fotos existen en WebP y JPG a su ancho real (y a 800 las grandes): ninguna ampliada en el fichero`, { faltanF: faltanF.slice(0, 4), anchosReales: anchosReales.map((f) => f.nombre) });
  const imgs = [...html.replace(/<template[\s\S]*?<\/template>/g, '').matchAll(/<img\b[^>]*>/g)].map((m) => m[0]).filter((t) => /img\/fotos\//.test(t));
  comprobar(imgs.length > 20 && imgs.every((t) => /--nat:\d+px/.test(t) && /\bwidth="\d+"/.test(t) && /\bheight="\d+"/.test(t)), `cada foto (${imgs.length}) lleva su ancho real en --nat y width/height: el CSS no la deja crecer`);
  comprobar(IDS.every((id) => FOT.filter((f) => f.apto === id).length >= 5 && new Set(FOT.filter((f) => f.apto === id).map((f) => f.estancia)).size >= 2), 'cada apartamento tiene su galería por estancias (5 fotos o más, 2 estancias o más)');
  comprobar(FOT.filter((f) => f.apto !== 'casa').every((f) => { const dir = /web\/apartamentos__(amarillo|naranja-2|naranja|azul|rojo)__/.exec(f.origen); const mapa = { 'naranja-2': 'naranja-buhardilla' }; return dir ? (mapa[dir[1]] || dir[1]) === f.apto : /apartamento-2-/.test(f.origen) ? f.apto === 'amarillo' : /apartamento-3-/.test(f.origen) ? f.apto === 'naranja' : /apartamento-4-|_2\.jpg/.test(f.origen) ? f.apto === 'azul' : /_3\.jpg|_4\.jpg/.test(f.origen) ? f.apto === 'amarillo' : false; }), 'cada foto va con el apartamento que dice su web (su carpeta) o DATOS (las grandes y las de Turismo Asturias)');
  // TEXTOS
  const texto = textoDe(html);
  const alts = [...html.matchAll(/(?:alt|aria-label|title)="([^"]*)"/g)].map((m) => m[1]).join(' ');
  const cadenas = ['js/portada.js', 'js/distancias.js', 'js/reserva.js', 'js/main.js'].map((f) => leer(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')).join('');
  comprobar(!/[—–]/.test(texto + alts + html.match(/<template[\s\S]*?<\/template>/g).join('')) && !/[—–]/.test(cadenas), 'ni una raya (— ni –) en el texto, los alt, las fichas de la portada ni los textos de los módulos');
  comprobar(!/TODO|\[PENDIENTE\]/.test(texto) && !/lorem ipsum/i.test(texto), 'sin TODO ni texto de relleno');
  comprobar(/660 615 002/.test(texto) && /lagosdesaliencia@gmail\.com/.test(texto) && /La Torre s\/n/.test(texto) && /33840/.test(texto) && /AR0517/.test(texto), 'contacto, dirección y registro AR0517 de DATOS');
  comprobar(/\[titular por confirmar\]/.test(texto) && /\[titular por confirmar\]/.test(leer('aviso-legal.html')) && /\[titular por confirmar\]/.test(leer('privacidad.html')), 'el titular sale «[titular por confirmar]» en el pie, el aviso legal y la privacidad');
  comprobar(!/reseñ|opinion|estrellas|★|aggregateRating/i.test(texto + html.replace(/<template[\s\S]*?<\/template>/g, '')), '[res] sin nota, sin recuento y sin reseñas (no se han podido leer)');
  comprobar(!/wa\.me|whatsapp/i.test(html), 'sin WhatsApp (por confirmar si lo tienen)');
  comprobar((html.match(/<article class="apto /g) || []).length === 5 && IDS.every((id) => html.includes(`id="apto-${id}"`)), 'las cinco fichas, una por apartamento');
  const fichaDe = (id) => html.slice(html.indexOf(`id="apto-${id}"`), html.indexOf('</article>', html.indexOf(`id="apto-${id}"`)));
  comprobar(D.apartamentos.every((a) => { const f = fichaDe(a.id); return f.includes(`#room_${a.room}"`) && /Reservar este en Booking/.test(f) && f.includes(`data-reservar="${a.id}"`) && new RegExp(`<dd class="cifra">${a.precio}</dd>`).test(f) && new RegExp(`<dd class="cifra">${a.personas}</dd>`).test(f); }), 'cada ficha: su precio (100 o 140 €), sus personas, «Reservar este en Booking» con SU #room_ y «Ver fechas»');
  comprobar(D.apartamentos.every((a) => /Abuhardillado/.test(fichaDe(a.id)) === a.abuhardillado) && D.apartamentos.filter((a) => a.abuhardillado).map((a) => a.id).join() === 'rojo,naranja-buhardilla', 'solo el Rojo y el Naranja abuhardillado dicen «abuhardillado»');
  comprobar(D.apartamentos.every((a) => (a.precio === 100) === (a.personas === 2)), 'precios de su web: 100 € los de dos personas y 140 € los de cuatro');
  const bandasHtml = html.slice(html.indexOf('<ol class="bandas"'), html.indexOf('</ol>', html.indexOf('<ol class="bandas"')));
  comprobar(D.apartamentos.every((a) => new RegExp(`data-apto="${a.id}" data-color="[a-z-]+"${a.rayas ? ' data-rayas' : ''}${a.abuhardillado ? ' data-buhardilla' : ''}>`).test(bandasHtml)) && (bandasHtml.match(/class="banda__enlace" href="#apto-/g) || []).length === 5, 'portada: cinco bandas, enlaces a su apartamento (respaldo), con rayas donde la pared es a rayas y la pendiente en las dos abuhardilladas');
  comprobar(/Somiedo · 3 llaves · cinco apartamentos, cada uno de su color\./.test(texto) && /<h1 class="portada__tit"[^>]*><span>Lagos de<\/span> <span>Saliencia<\/span><\/h1>/.test(html), 'portada: «Lagos de Saliencia» y debajo «Somiedo · 3 llaves · cinco apartamentos, cada uno de su color»');
  comprobar(/<b>Demostración:<\/b> así funcionaría su propio motor de reservas\. Los días ocupados son de ejemplo; la disponibilidad real, en Booking\./.test(html), 'el simulador va marcado como demostración, con la frase del encargo');
  comprobar(/2011, 2014, 2020<\/span> y <span class="cifra">2025/.test(html) && existe('ref/raw/vuelta-fuente.txt') && /lavuelta\.es/.test(leer('ref/raw/vuelta-fuente.txt')), 'La Vuelta: los años (2011, 2014, 2020 y 2025) con su fuente guardada (lavuelta.es)');
  comprobar(!/home__cycling|home__trekking/.test(html), 'la página no enlaza las fotos de banco');
  comprobar(!/<iframe/.test(html), 'ningún iframe en el HTML (el mapa se crea al pedirlo)');
  // CONTRATO con Lugar 3D
  const scripts = [...html.matchAll(/<script src="(js\/[a-z]+\.js)[^"]*" defer><\/script>/g)].map((m) => m[1]);
  comprobar(scripts[0] === 'js/ahora.js' && scripts.includes('js/lugar.js') && scripts[scripts.length - 1] === 'js/main.js' && /<link rel="stylesheet" href="css\/lugar\.css/.test(html), 'contrato: ahora.js antes que los demás, lugar.js con defer, lugar.css en el head y main.js el último', scripts);
  comprobar(!/three(\.module)?(\.min)?\.js/.test(html), 'la Web no carga Three.js (lo carga Lugar)');
  comprobar(/<section class="lugar" id="lugar"[\s\S]*?<div data-modulo="lugar">\s*<div class="lugar__respaldo/.test(html), 'el hueco del 3D: <section id="lugar"> con <div data-modulo="lugar"> y el respaldo de la Web dentro');
  const base = leer('css/base.css');
  comprobar(['--fondo', '--superficie', '--texto', '--texto-suave', '--marca', '--acento', '--linea', '--letra-titular', '--letra-texto', '--letra-cifras', '--amarillo', '--naranja', '--azul-apto', '--rojo', '--naranja-buhardilla'].every((v) => base.includes(v + ':')) && /#lugar, \.noche \{[^}]*--fondo:[^}]*--texto:[^}]*--texto-suave:/.test(base), 'variables comunes y los cinco colores en base.css; redefinidas para fondo oscuro dentro de #lugar');
  comprobar(/C\.ahora = function/.test(leer('js/ahora.js')) && /get\('fecha'\)/.test(leer('js/ahora.js')) && /w\.Saliencia = w\.Saliencia/.test(leer('js/ahora.js')), 'js/ahora.js: Saliencia.ahora() con ?fecha= y ?hora=');
  // DESDE LA CASA: solo OSRM, desde la casa de Lugar
  comprobar(/lugar-casa\.json/.test(DIST.casa.fuente) && Object.values(DIST.sitios).every((s) => s.osm && s.coche && !s.error), `«Desde la casa»: ${Object.keys(DIST.sitios).length} sitios, cada uno con su id de OSM y su ruta de OSRM, desde la casa de data/lugar-casa.json`);
  comprobar(['farrapona', 'pola', 'centro', 'valle', 'vildas', 'veigas', 'puerto', 'prehistoria', 'casaoso', 'belmonte', 'villablino', 'oviedo', 'aeropuerto', 'leon'].every((id) => DIST.sitios[id]), 'están los sitios del encargo (Farrapona, Pola y el Centro del Parque, Valle de Lago, Villar de Vildas, Veigas, Puerto, Teverga, Proaza, Belmonte, Villablino, Oviedo, aeropuerto y León)');
  const tabla = html.match(/<table class="tabla dist__tabla">[\s\S]*?<\/table>/)[0];
  comprobar(DIST.orden.every((id) => { const s = DIST.sitios[id]; const km = id === 'farrapona' && RUTA ? kmTxt(RUTA.farrapona.km) : kmTxt(s.coche.km); return tabla.includes(`data-sitio="${id}"`) && tabla.includes(`${tiempoTxt(s.coche.minutos)}</td><td class="cifra">${km} km`); }), 'sin JS, la tabla de «Desde la casa» con los minutos y km de OSRM');
  if (RUTA) {
    const F = RUTA.farrapona;
    comprobar(html.includes(`<span class="cifra">${kmTxt(F.km)} km</span> hasta <span class="cifra">${String(Math.round(F.cota)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')} m</span>`), `La Farrapona: los mismos km y cota que el 3D (${kmTxt(F.km)} km, ${F.cota} m, de data/lugar-ruta.json)`);
  } else nota('aún no está data/lugar-ruta.json (Lugar 3D): las cifras de La Farrapona salen «por confirmar»');
  comprobar(/por el puerto de Somiedo/.test(texto) && DIST.llegar && DIST.llegar.madrid && html.includes(tiempoTxt(DIST.llegar.madrid.minutos)), 'Cómo llegar desde Madrid: por SU camino (puerto de Somiedo), con el tiempo de OSRM con ese paso');
  // la receta de borrado del mando (README), comprobada sobre copias en memoria
  const quitar = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i); return i < 0 || j < 0 ? null : s.slice(0, i) + s.slice(j + b.length); };
  const cab = quitar(leer('partes/cabeza.html'), '// MANDO DE MAQUETA', '// fin del MANDO DE MAQUETA');
  const pie = quitar(leer('partes/pie.html'), '<!-- MANDO DE MAQUETA', '<!-- fin del MANDO DE MAQUETA -->');
  const mj = quitar(leer('js/main.js'), '/* ============ 11. MANDO DE MAQUETA', '/* fin del MANDO DE MAQUETA */');
  const css = quitar(leer('css/estilos.css'), '/* ============ MANDO DE MAQUETA', '/* fin del MANDO DE MAQUETA */');
  const restos = [cab, pie, mj, css].map((s, i) => (s === null ? 'falta un bloque en ' + i : /revision|#mando|data-densidad|q\.get\('densidad'\)/.test(s) ? 'queda rastro en ' + i : '')).filter(Boolean);
  comprobar(restos.length === 0 && existe('README.md') && /Receta de borrado/.test(leer('README.md')), 'receta de borrado del mando (README): tras quitar los cuatro bloques no queda rastro', restos);
  let pal = 0; try { execFileSync(process.execPath, [path.join(RAIZ, 'scripts/paleta.mjs')], { stdio: 'pipe' }); } catch (e) { pal = e.status; }
  comprobar(pal === 0, 'scripts/paleta.mjs: todas las parejas de color llegan (WCAG) y el texto sobre cada color es el de mayor |Lc| (APCA)');
}

/* ================= navegador ================= */
const necesitaNav = !SOLO.length || SOLO.some((n) => n > 1);
let browser = null;
const externas = [];
async function nueva(op = {}) {
  const ctxN = await browser.newContext({ viewport: op.viewport || { width: 1280, height: 800 }, deviceScaleFactor: 1, reducedMotion: op.movimiento ? 'no-preference' : 'reduce', hasTouch: !!op.touch, isMobile: !!op.movil, locale: 'es-ES', timezoneId: 'Europe/Madrid', javaScriptEnabled: op.sinJs ? false : true });
  if (!op.cookies) await ctxN.addInitScript(sinCookies);
  await ctxN.route('**/*', (route) => {
    const u = new URL(route.request().url());
    if (u.hostname === 'localhost') return route.continue();
    if (u.hostname === 'www.google.com') return route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>google falso</title><p>google falso</p>' });
    externas.push(u.href);
    return route.abort();
  });
  const page = await ctxN.newPage();
  const errores = [];
  page.on('pageerror', (e) => errores.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/ERR_FAILED|Failed to load resource/.test(m.text())) errores.push(m.text()); });
  page.on('response', (r) => { if (r.status() >= 400 && new URL(r.url()).hostname === 'localhost') errores.push('404 ' + r.url()); });
  page.errores = errores;
  return { ctx: ctxN, page };
}
const ir = async (page, url) => { await page.goto(url, { waitUntil: 'load' }); await page.waitForFunction(() => window.Saliencia && window.Saliencia.web); };
const montar = async (page, sec, mod) => { await page.evaluate((s) => document.querySelector(s).scrollIntoView({ block: 'start' }), sec); await page.waitForFunction((m) => document.querySelector(`[data-modulo="${m}"][data-montado]`), mod, { timeout: 8000 }); await page.waitForTimeout(150); };
const sinDesborde = (page) => page.evaluate(() => { const w = document.documentElement.clientWidth; const anchos = [...document.querySelectorAll('main *, footer *, header *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.right > w + 1 || r.left < -1) && !e.closest('svg, .menu-movil, .galeria__tira, .tabla-caja, .indice, [data-modulo="lugar"]') && getComputedStyle(e).position !== 'fixed' && !e.classList.contains('vh'); }).slice(0, 4).map((e) => e.tagName + '.' + e.className); return { sw: document.documentElement.scrollWidth, w, anchos }; });
// la regla dura: ninguna foto se ve por encima de su tamaño real (px CSS ≤ px de la foto)
const fotosGrandes = (page) => page.evaluate(() => [...document.querySelectorAll('img')].filter((i) => /img\/fotos\//.test(i.currentSrc || i.src) && i.getBoundingClientRect().width > 0).map((i) => ({ n: (i.currentSrc || i.src).split('/').pop(), w: Math.round(i.getBoundingClientRect().width), h: Math.round(i.getBoundingClientRect().height), nat: +getComputedStyle(i).getPropertyValue('--nat').replace('px', '') || i.width })).filter((x) => x.w > x.nat + 1));

if (necesitaNav) {
  browser = await chromium.launch({ args: ['--disable-3d-apis', '--disable-gpu', '--disable-webgl'] });
  try {

/* ================= 2. portada quieta (movimiento reducido): cinco enlaces legibles ================= */
if (toca(2)) {
  console.log('\n2. Portada con movimiento reducido, a cuatro tamaños');
  for (const [w, h] of [[1280, 800], [1440, 900], [390, 844], [360, 640]]) {
    const { ctx, page } = await nueva({ viewport: { width: w, height: h }, movil: w < 500, touch: w < 500 });
    await ir(page, PAG);
    const r = await page.evaluate(() => {
      const bs = [...document.querySelectorAll('.bandas .banda')];
      const t = document.querySelector('.portada__tit').getBoundingClientRect();
      const cta = document.querySelector('.portada__acc .btn').getBoundingClientRect();
      return {
        n: bs.length, enlaces: document.querySelectorAll('.bandas a.banda__enlace').length, botones: document.querySelectorAll('.bandas button').length,
        cajas: bs.map((b) => { const r = b.getBoundingClientRect(); const e = b.querySelector('.banda__eti').getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), eti: Math.round(e.width) + 'x' + Math.round(e.height), dentro: e.left >= r.left - 1 && e.right <= r.right + 1 && e.bottom <= r.bottom + 1 }; }),
        capa: !!document.querySelector('.muestra'), tit: [Math.round(t.top), Math.round(t.bottom)], cta: Math.round(cta.bottom), vh: innerHeight,
        rayas: getComputedStyle(document.querySelector('.banda[data-rayas]')).backgroundImage.includes('repeating-linear-gradient'),
        pend: getComputedStyle(document.querySelector('.banda[data-buhardilla]')).clipPath,
        fondo: getComputedStyle(document.querySelector('.portada')).backgroundColor,
        nombre: getComputedStyle(document.querySelector('.banda__nombre')).fontSize,
      };
    });
    comprobar(r.n === 5 && r.enlaces === 5 && r.botones === 0 && !r.capa, `${w}×${h}: con movimiento reducido, las cinco bandas son cinco enlaces quietos (sin gesto ni muestrario)`, r);
    comprobar(r.cajas.every((c) => c.w >= 24 && c.h >= 24 && c.dentro) && parseFloat(r.nombre) >= 16, `${w}×${h}: las cinco se pueden tocar (≥ 24 px) y su nombre se lee dentro (${r.cajas.map((c) => c.w + '×' + c.h).join(', ')}; letra ${r.nombre})`, r.cajas);
    comprobar(r.fondo === 'rgb(51, 66, 180)' && r.rayas && /polygon/.test(r.pend), `${w}×${h}: fondo azul cobalto #3342B4, rayas en las de pared a rayas y la pendiente en las abuhardilladas`, r);
    comprobar(r.cta <= r.vh, `${w}×${h}: el titular y «Ver fechas» caben en la primera pantalla`, r);
    const des = await sinDesborde(page);
    comprobar(des.sw <= des.w && des.anchos.length === 0, `${w}×${h}: sin desborde horizontal`, des);
    comprobar(page.errores.length === 0, `${w}×${h}: sin errores en la consola ni 404`, page.errores);
    await ctx.close();
  }
}

/* ================= 3. la casa y los apartamentos ================= */
if (toca(3)) {
  console.log('\n3. La casa, los cinco apartamentos, la galería y el visor');
  const { ctx, page } = await nueva();
  await ir(page, PAG);
  const casa = await page.evaluate(() => { const i = document.querySelector('.casa__verano img'); return { src: i.currentSrc.split('/').pop(), w: Math.round(i.getBoundingClientRect().width), fondo: getComputedStyle(document.querySelector('.casa')).backgroundColor, llaves: document.querySelector('.casa__datos b.cifra').textContent }; });
  comprobar(/fachada-verano-720/.test(casa.src) && casa.w <= 720 && casa.fondo === 'rgb(51, 66, 180)' && casa.llaves === '3', '«La casa» sobre el azul: la fachada de verano a su tamaño (≤ 720 px) y las 3 llaves', casa);
  const ap = await page.evaluate(() => [...document.querySelectorAll('.apto')].map((a) => ({ id: a.dataset.apto, fondo: getComputedStyle(a).backgroundColor, texto: getComputedStyle(a.querySelector('.apto__nombre')).color, cifras: [...a.querySelectorAll('.apto__cifras dd')].map((d) => d.textContent).join(','), est: [...a.querySelectorAll('.galeria__ir')].map((b) => b.textContent.trim()), forma: a.className.replace('apto apto--', '') })));
  const fondos = new Set(ap.map((a) => a.fondo));
  comprobar(ap.length === 5 && fondos.size === 5 && new Set(ap.map((a) => a.forma)).size >= 3, `cinco fichas, cada una con su color de fondo y al menos tres composiciones distintas (${ap.map((a) => a.forma).join(', ')}): nunca cinco tarjetas iguales`, ap);
  comprobar(ap.find((a) => a.id === 'amarillo').cifras === '2,1,2,100' && ap.find((a) => a.id === 'naranja').cifras === '4,2,3,140' && ap.find((a) => a.id === 'azul').cifras === '4,2,2,140' && ap.find((a) => a.id === 'rojo').cifras === '2,1,1,100', 'cifras grandes de DATOS: personas, dormitorios, camas y € la noche', ap.map((a) => a.id + ':' + a.cifras));
  comprobar(ap.every((a) => a.est.length >= 2), 'galería por estancias en las cinco (índice con su número de fotos)', ap.map((a) => a.est.join('/')));
  // la galería: el índice lleva a su estancia y marca la que se ve
  const g = await page.evaluate(async () => { const a = document.querySelector('#apto-azul'); a.scrollIntoView(); const bs = [...a.querySelectorAll('.galeria__ir')]; bs[bs.length - 1].click(); await new Promise((r) => setTimeout(r, 300)); return { marcado: a.querySelector('.galeria__ir[aria-current="true"]').dataset.ir, ultimo: bs[bs.length - 1].dataset.ir, sl: a.querySelector('.galeria__tira').scrollLeft }; });
  comprobar(g.marcado === g.ultimo && g.sl > 0, 'el índice de estancias lleva la tira a esa estancia y la marca', g);
  // [11] el visor abre por NOMBRE cada miniatura, y nunca amplía
  const botones = await page.evaluate(() => [...document.querySelectorAll('.apto [data-visor]')].map((b, i) => ({ i, n: b.dataset.visor })));
  const malos = [], grandes = [];
  for (const b of botones) {
    await page.evaluate((i) => { const x = document.querySelectorAll('.apto [data-visor]')[i]; x.scrollIntoView({ block: 'center' }); x.click(); }, b.i);
    await page.waitForFunction(() => document.querySelector('#visor').open);
    const v = await page.evaluate(() => { const i = document.querySelector('#visor-img'); return { n: i.dataset.nombre, w: Math.round(i.getBoundingClientRect().width), nat: parseFloat(i.style.getPropertyValue('--nat')) }; });
    if (v.n !== b.n) malos.push([b.n, v.n]);
    if (v.w > v.nat + 1) grandes.push([b.n, v.w, v.nat]);
    await page.keyboard.press('Escape');
  }
  comprobar(malos.length === 0 && botones.length >= 28, `[11] el visor abre por NOMBRE: cada una de las ${botones.length} fotos de las fichas abre su misma foto`, malos.slice(0, 3));
  comprobar(grandes.length === 0, 'el visor enseña cada foto a su tamaño o menor, nunca ampliada', grandes.slice(0, 3));
  comprobar(await page.evaluate(() => /visor/.test(document.activeElement.dataset.visor !== undefined ? 'visor' : '')), 'al cerrar el visor el foco vuelve a la foto que lo abrió');
  const gr = await fotosGrandes(page);
  comprobar(gr.length === 0, '1280×800: ninguna foto de la página se ve por encima de su tamaño real', gr.slice(0, 4));
  comprobar(page.errores.length === 0, 'sin errores en la consola', page.errores);
  await ctx.close();
  const m = await nueva({ viewport: { width: 390, height: 844 }, movil: true, touch: true });
  await ir(m.page, PAG);
  await m.page.evaluate(async () => { for (let y = 0; y < document.documentElement.scrollHeight; y += 700) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 30)); } });
  const grM = await fotosGrandes(m.page);
  comprobar(grM.length === 0, '390×844: ninguna foto se ve por encima de su tamaño real', grM.slice(0, 4));
  const idx = await m.page.evaluate(async () => { document.querySelector('#apto-rojo').scrollIntoView(); await new Promise((r) => setTimeout(r, 200)); const c = document.querySelector('.indice__chip[aria-current]'); const r = document.querySelector('.indice').getBoundingClientRect(); return { actual: c && c.dataset.irApto, top: Math.round(r.top) }; });
  comprobar(idx.actual === 'rojo' && idx.top <= 70, 'el índice de los cinco se queda arriba y marca el apartamento que se ve (también con movimiento reducido)', idx);
  const des = await sinDesborde(m.page);
  comprobar(des.sw <= des.w && des.anchos.length === 0, '390×844: sin desborde horizontal en toda la página', des);
  comprobar(m.page.errores.length === 0, 'sin errores en la consola en el móvil', m.page.errores);
  await m.ctx.close();
}

/* ================= 4. el mapa y las cookies ================= */
if (toca(4)) {
  console.log('\n4. Mapa y aviso de cookies');
  const { ctx, page } = await nueva({ cookies: true });
  await ir(page, PAG);
  const ck0 = await page.evaluate(() => ({ vis: getComputedStyle(document.querySelector('#cookies')).display, iframes: document.querySelectorAll('iframe').length }));
  comprobar(ck0.vis === 'flex' && ck0.iframes === 0, 'en la primera visita sale el aviso de cookies y no hay ningún iframe', ck0);
  await page.click('#ck-si');
  const ck1 = await page.evaluate((k) => ({ vis: getComputedStyle(document.querySelector('#cookies')).display, v: localStorage.getItem(k) }), LLAVE);
  comprobar(ck1.vis === 'none' && ck1.v === 'si', '[4] «Entendido» lo cierra de verdad (display en :not([hidden])) y guarda la marca', ck1);
  await page.reload(); await page.waitForFunction(() => window.Saliencia && window.Saliencia.web);
  comprobar(await page.evaluate(() => getComputedStyle(document.querySelector('#cookies')).display) === 'none', 'al recargar ya no sale');
  await page.click('#abrir-cookies');
  comprobar(await page.evaluate(() => getComputedStyle(document.querySelector('#cookies')).display) === 'flex', '«Preferencias de cookies» vuelve a enseñarlo');
  await page.click('#ck-no');
  await page.evaluate(() => document.querySelector('#mapa').scrollIntoView());
  await page.click('#mapa-btn');
  const mp = await page.evaluate(() => { const f = document.querySelector('#mapa iframe'); return f && f.src; });
  comprobar(/google\.com\/maps\?q=Lagos%20de%20Saliencia.*output=embed/.test(mp || ''), 'el mapa de Google (sin clave) solo existe tras pulsar «Ver el mapa»', mp);
  comprobar(page.errores.length === 0, 'sin errores en la consola', page.errores);
  await ctx.close();
}

/* ================= 5. el hueco del 3D ================= */
if (toca(5)) {
  console.log('\n5. El hueco del 3D (sin pintar WebGL)');
  const { ctx, page } = await nueva();
  await ir(page, PAG);
  await page.evaluate(() => document.querySelector('#lugar').scrollIntoView());
  await page.waitForTimeout(400);
  const l = await page.evaluate(() => { const m = document.querySelector('#lugar [data-modulo="lugar"]'); const r = m.getBoundingClientRect(); return { alto: Math.round(r.height), respaldo: !!m.querySelector('.lugar__respaldo'), canvas: m.querySelectorAll('canvas').length, fondo: getComputedStyle(document.querySelector('#lugar')).backgroundColor, lagos: document.querySelectorAll('.lugar__lagos li').length, texto: getComputedStyle(document.querySelector('#lugar .lugar__frase')).color }; });
  comprobar(l.alto > 60 && l.respaldo && l.canvas === 0, '#lugar: el contenedor existe y se ve el respaldo de la Web (no se pinta WebGL)', l);
  comprobar(l.fondo === 'rgb(12, 18, 48)' && l.lagos === 4, '#lugar es una sección oscura con los cuatro lagos nombrados', l);
  comprobar(page.errores.length === 0, 'sin errores en la consola', page.errores);
  await ctx.close();
}

/* ================= 6. desde la casa ================= */
if (toca(6)) {
  console.log('\n6. Desde la casa: el tiempo como bandas');
  const { ctx, page } = await nueva();
  await ir(page, PAG);
  await montar(page, '#cerca', 'distancias');
  const S = Object.values(DIST.sitios).filter((s) => s.grupo !== 'llegar');
  const cuenta = (m) => S.filter((s) => s.coche.minutos <= m).length;
  const r0 = await page.evaluate(() => ({ filas: document.querySelectorAll('.tiempo__fila').length, dentro: document.querySelectorAll('.tiempo__fila:not(.fuera)').length, resumen: document.querySelector('#tiempo-resumen').textContent, tabla: !!document.querySelector('.tiempo table') }));
  comprobar(r0.filas === S.length && !r0.tabla && r0.dentro === cuenta(60) && /Con 1 hora de coche llegas a/.test(r0.resumen), `de entrada, «1 hora»: ${cuenta(60)} de los ${S.length} sitios en azul`, r0);
  for (const [b, m] of [[0, 30], [1, 60], [2, 90]]) {
    await page.click(`.tiempo__atajos button:nth-child(${b + 1})`);
    const n = await page.evaluate(() => document.querySelectorAll('.tiempo__fila:not(.fuera)').length);
    comprobar(n === cuenta(m), `«${['Tengo 30 min', 'Tengo 1 hora', 'Tengo medio día'][b]}» deja en azul los ${cuenta(m)} sitios que caben (OSRM ≤ ${m} min)`, n);
  }
  await page.fill('#tiempo-min', '45'); await page.dispatchEvent('#tiempo-min', 'input');
  comprobar(await page.evaluate(() => document.querySelectorAll('.tiempo__fila:not(.fuera)').length) === cuenta(45), 'el deslizador también (45 min)');
  const malos = [];
  for (const s of Object.keys(DIST.sitios).filter((id) => DIST.sitios[id].grupo !== 'llegar')) {
    await page.click(`.tiempo__fila[data-sitio="${s}"]`);
    const f = await page.evaluate(() => ({ t: document.querySelector('#tiempo-ficha').textContent, href: document.querySelector('#tiempo-ficha a').href }));
    const x = DIST.sitios[s], km = s === 'farrapona' && RUTA ? kmTxt(RUTA.farrapona.km) : kmTxt(x.coche.km);
    if (!f.t.includes(tiempoTxt(x.coche.minutos)) || !f.t.includes(km + ' km') || !/google\.com\/maps\/dir\/\?api=1&origin=43\.08/.test(f.href)) malos.push([s, f.t.slice(0, 80)]);
  }
  comprobar(malos.length === 0, 'cada sitio: su ficha con minutos y km de OSRM y la ruta en Google Maps desde la casa', malos.slice(0, 2));
  comprobar(page.errores.length === 0, 'sin errores en la consola', page.errores);
  await ctx.close();
}

/* ================= 7. reservar: el simulador ================= */
if (toca(7)) {
  console.log('\n7. Ver fechas: el simulador marcado y el salto a Booking');
  const { ctx, page } = await nueva({ viewport: { width: 1280, height: 800 } });
  await ir(page, PAG + '&fecha=2026-12-01');
  await page.evaluate(() => document.querySelector('#apto-naranja-buhardilla').scrollIntoView());
  await page.click('#apto-naranja-buhardilla [data-reservar]');
  await page.waitForFunction(() => document.querySelector('[data-modulo="reserva"][data-montado]'));
  await page.waitForTimeout(500);
  const inst = () => page.evaluate(() => window.Saliencia.web.instDe('reserva').estado());
  const e0 = await inst();
  comprobar(e0.apto === 'naranja-buhardilla' && await page.evaluate(() => document.querySelector('[data-modulo="reserva"]').dataset.color) === 'naranja-buhardilla', '«Ver fechas» de una ficha abre el simulador con ESE apartamento elegido (y su color)', e0);
  // un hueco libre de 3 noches en diciembre de 2026 (los ocupados son de ejemplo y fijos)
  const oc = new Set(e0.ocupados);
  const dia = (n) => `2026-12-${String(n).padStart(2, '0')}`;
  let ini = 0; for (let n = 2; n < 25; n++) if (![0, 1, 2].some((k) => oc.has(dia(n + k)))) { ini = n; break; }
  const e1 = await page.evaluate(([a, b]) => window.Saliencia.web.instDe('reserva').elegir(a, b), [dia(ini), dia(ini + 3)]);
  await page.evaluate(() => window.Saliencia.web.instDe('reserva').personas(3));
  const res = await page.evaluate(() => ({ total: document.querySelector('.resumen__total b').textContent, href: document.querySelector('#sim-booking').href, mail: document.querySelector('#sim-correo').href }));
  comprobar(e1.entrada === dia(ini) && e1.salida === dia(ini + 3) && res.total === '420 €', `tres noches en el Naranja abuhardillado: 3 × 140 € = 420 € (${dia(ini)} a ${dia(ini + 3)})`, { e1, res });
  comprobar(res.href === `${D.booking}?checkin=${dia(ini)}&checkout=${dia(ini + 3)}&group_adults=3&no_rooms=1&group_children=0#room_242608002`, '«Seguir en Booking» lleva fechas, personas y SU habitación (#room_242608002)', res.href);
  comprobar(/^mailto:lagosdesaliencia@gmail\.com\?subject=/.test(res.mail) && decodeURIComponent(res.mail).includes('3 personas'), 'y «Pedirlo por correo» abre un correo con las fechas y las personas escritas', res.mail);
  const corta = await page.evaluate(([a, b]) => { window.Saliencia.web.instDe('reserva').elegir(a, b); return document.querySelector('.sim__aviso').textContent; }, [dia(ini), dia(ini + 1)]);
  comprobar(/estancia mínima es de 2 noches \(supuesto/.test(corta), 'una noche sola: avisa de la estancia mínima, marcada como supuesto', corta);
  await page.click('.sim__apto input[value="amarillo"]', { force: true });
  await page.evaluate(() => window.Saliencia.web.instDe('reserva').personas(2));
  const mas = await page.evaluate(() => document.querySelector('[data-personas="1"]').disabled);
  comprobar(mas, 'en el Amarillo (2 personas) no se pueden pedir más de 2');
  const dis = await page.evaluate(() => { const o = document.querySelector('.dia.es-ocupado'); return o && o.getAttribute('aria-disabled'); });
  comprobar(dis === 'true', 'los días ocupados (de ejemplo) no se pueden elegir y lo dicen en su etiqueta');
  comprobar(page.errores.length === 0, 'sin errores en la consola', page.errores);
  await ctx.close();
}

/* ================= 8. móvil: menú, barra del navegador ================= */
if (toca(8)) {
  console.log('\n8. Móvil: menú y la barra del navegador [3] [10]');
  const { ctx, page } = await nueva({ viewport: { width: 390, height: 844 }, movil: true, touch: true });
  await ir(page, PAG);
  await page.evaluate(() => scrollTo(0, 1600)); await page.waitForTimeout(100);
  await page.click('#menu-btn');
  const m1 = await page.evaluate(() => ({ vis: getComputedStyle(document.querySelector('.menu-movil')).visibility, exp: document.querySelector('#menu-btn').getAttribute('aria-expanded'), h: Math.round(document.querySelector('.menu-movil').getBoundingClientRect().height) }));
  comprobar(m1.vis === 'visible' && m1.exp === 'true' && m1.h >= 800, '[3] el menú se abre a toda altura, con aria-expanded', m1);
  await page.click('#menu-btn');
  comprobar(await page.evaluate(() => document.querySelector('#menu-btn').getAttribute('aria-expanded')) === 'false', 'y el mismo botón lo cierra (queda por encima de la cortina del menú)');
  await page.click('#menu-btn'); await page.click('.menu-movil a[href="#cerca"]'); await page.waitForTimeout(500);
  comprobar(await page.evaluate(() => !document.body.classList.contains('menu') && Math.abs(document.querySelector('#cerca').getBoundingClientRect().top - 64) < 40), 'un enlace del menú lo cierra y lleva a su sección');
  await page.evaluate(() => { window.__res = 0; document.addEventListener('saliencia:resize', () => window.__res++); });
  for (let i = 0; i < 6; i++) { await page.setViewportSize({ width: 390, height: i % 2 ? 844 : 788 }); await page.waitForTimeout(260); }
  comprobar(await page.evaluate(() => window.__res) === 0, '[10] la barra del navegador (cambia solo el alto) no rehace nada: 0 avisos de resize');
  await page.setViewportSize({ width: 844, height: 390 }); await page.waitForTimeout(400);
  comprobar(await page.evaluate(() => window.__res) > 0, 'girar el móvil sí avisa (resize de verdad)');
  comprobar(page.errores.length === 0, 'sin errores en la consola', page.errores);
  await ctx.close();
}

/* ================= 9. sin JS, legales y 404 ================= */
if (toca(9)) {
  console.log('\n9. Sin JS, legales y 404');
  const { ctx, page } = await nueva({ sinJs: true });
  await page.goto(PAG, { waitUntil: 'load' });
  const r = await page.evaluate(() => ({ enlaces: [...document.querySelectorAll('.bandas a')].map((a) => a.getAttribute('href')), tabla: document.querySelectorAll('.dist__tabla tbody tr').length, sim: document.querySelectorAll('.sim__enlaces a').length, fondos: new Set([...document.querySelectorAll('.apto')].map((a) => getComputedStyle(a).backgroundColor)).size, cab: getComputedStyle(document.querySelector('.cab')).backgroundColor }));
  comprobar(r.enlaces.join() === '#apto-amarillo,#apto-naranja,#apto-azul,#apto-rojo,#apto-naranja-buhardilla' && r.tabla >= 14 && r.sim === 5 && r.fondos === 5 && r.cab === 'rgb(51, 66, 180)', 'sin JS: las bandas son enlaces, «Desde la casa» es una tabla, reservar son cinco enlaces a Booking y cada ficha conserva su color', r);
  await ctx.close();
  const { ctx: c2, page: p2 } = await nueva();
  for (const f of ['aviso-legal', 'privacidad', 'cookies', 'accesibilidad', '404']) {
    await p2.goto(BASE + f + '.html', { waitUntil: 'load' });
    const t = await p2.evaluate(() => ({ h1: document.querySelector('h1').textContent, sw: document.documentElement.scrollWidth, w: innerWidth }));
    comprobar(t.h1.length > 4 && t.sw <= t.w, `${f}.html: carga, con su título («${t.h1}») y sin desborde`);
  }
  comprobar(/saliencia-cookies/.test(leer('cookies.html')) && /saliencia-cookies/.test(leer('privacidad.html')), 'cookies y privacidad dicen lo único que se guarda (saliencia-cookies)');
  comprobar(p2.errores.length === 0, 'sin errores en las legales y el 404', p2.errores);
  await c2.close();
}

/* ================= 10. foco, mando de maqueta y densidades ================= */
if (toca(10)) {
  console.log('\n10. Foco del teclado y el mando de maqueta (dos densidades)');
  const { ctx, page } = await nueva();
  await ir(page, PAG);
  await page.keyboard.press('Tab'); await page.keyboard.press('Tab');
  const f = await page.evaluate(() => { const e = document.activeElement; const cs = getComputedStyle(e); return { el: e.className || e.tagName, outline: cs.outlineStyle, ancho: cs.outlineWidth, sombra: cs.boxShadow }; });
  comprobar(f.outline === 'solid' && parseFloat(f.ancho) >= 2 && /-10px 0px 0px -4px/.test(f.sombra), 'el foco tiene la forma del motivo: recto, con la banda gruesa a la izquierda (como una muestra de pintura)', f);
  comprobar(await page.evaluate(() => getComputedStyle(document.querySelector('#mando')).display === 'none'), 'sin ?revision el mando no existe para el cliente');
  await ctx.close();
  const rev = await nueva({ cookies: true });
  await ir(rev.page, PAG + '&revision');
  comprobar(await rev.page.evaluate(() => document.querySelector('#mando').hidden), 'con ?revision, el mando se aparta mientras está el aviso de cookies');
  await rev.page.click('#ck-si');
  comprobar(await rev.page.evaluate(() => !document.querySelector('#mando').hidden && getComputedStyle(document.querySelector('#mando')).display === 'flex'), 'y aparece al cerrarlo');
  await rev.page.click('#mando button[data-densidad="sobria"]'); await rev.page.waitForTimeout(300);
  const so = await rev.page.evaluate(() => ({ cl: document.documentElement.classList.contains('densidad-sobria'), url: location.search, vistazo: document.querySelector('.vistazo').getBoundingClientRect().height, filas: document.querySelectorAll('.vistazo tbody tr').length, fondo: getComputedStyle(document.querySelector('.apto')).backgroundColor, sw: document.documentElement.scrollWidth, w: innerWidth }));
  comprobar(so.cl && /densidad=sobria/.test(so.url) && so.vistazo > 150 && so.filas === 5 && so.fondo === 'rgb(244, 244, 241)' && so.sw <= so.w, 'Sobria: las fichas sobre piedra (su color solo en la pared) y a cambio una tabla que la otra no tiene («Los cinco, de un vistazo»)', so);
  await rev.page.click('#mando button[data-densidad="color"]'); await rev.page.waitForTimeout(300);
  comprobar(await rev.page.evaluate(() => !document.documentElement.classList.contains('densidad-sobria') && getComputedStyle(document.querySelector('.vistazo')).display === 'none'), 'y se puede volver a «Color»');
  comprobar(rev.page.errores.length === 0, 'sin errores en la consola', rev.page.errores);
  await rev.ctx.close();
}

/* ================= 11. rendimiento: móvil de gama media ================= */
if (toca(11)) {
  console.log('\n11. Rendimiento (412×915, CPU ×4, 4G lenta, con movimiento)');
  const pf = await nueva({ viewport: { width: 412, height: 915 }, movil: true, touch: true, movimiento: true });
  const cdp = await pf.ctx.newCDPSession(pf.page);
  await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await pf.page.addInitScript(() => { window.__lcp = 0; window.__lt = []; new PerformanceObserver((l) => { for (const e of l.getEntries()) { window.__lcp = e.startTime; window.__lcpEl = (e.element && (e.element.tagName + '.' + e.element.className)) || ''; } }).observe({ type: 'largest-contentful-paint', buffered: true }); new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lt.push(Math.round(e.duration)); }).observe({ type: 'longtask', buffered: true }); });
  await pf.page.goto(PAG, { waitUntil: 'load' });
  await pf.page.waitForFunction(() => window.Saliencia && window.Saliencia.web);
  await pf.page.waitForTimeout(2000);
  const r = await pf.page.evaluate(() => ({ lcp: Math.round(window.__lcp), el: window.__lcpEl, lt: window.__lt, cls: +performance.getEntriesByType('layout-shift').reduce((s2, e) => s2 + (e.hadRecentInput ? 0 : e.value), 0).toFixed(3) }));
  comprobar(r.lcp > 0 && r.lcp < 2500 && r.cls < 0.1, `LCP ${(r.lcp / 1000).toFixed(2)} s en móvil estrangulado (${r.el}); tareas largas: ${r.lt.join(', ') || 'ninguna'} ms; CLS ${r.cls}`, r);
  // coste del muestrario por fotograma de scroll, con la CPU ×4
  const ms = await pf.page.evaluate(async () => { const t = []; for (let y = 0; y < 900; y += 30) { const a = performance.now(); scrollTo(0, y); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); t.push(performance.now() - a); } t.sort((a, b) => a - b); return { mediana: +t[t.length >> 1].toFixed(1), p90: +t[Math.floor(t.length * 0.9)].toFixed(1) }; });
  nota(`muestrario con la CPU ×4: mediana ${ms.mediana} ms y p90 ${ms.p90} ms por paso de scroll (dos fotogramas)`);
  comprobar(pf.page.errores.length === 0, 'sin errores con la red y la CPU estranguladas', pf.page.errores);
  await pf.ctx.close();
}

/* ================= 12. con movimiento (una vez, al final): el gesto y el muestrario ================= */
if (toca(12)) {
  console.log('\n12. Con movimiento: las bandas con ratón, teclado y dedo; el muestrario al bajar; la recarga [12]');
  const { ctx: c, page } = await nueva({ movimiento: true });
  await ir(page, PAG);
  await page.waitForFunction(() => document.querySelector('[data-modulo="portada"][data-montado]'));
  const est = () => page.evaluate(() => window.Saliencia.web.instDe('portada').estado());
  const caja = (i) => page.evaluate((k) => { const r = document.querySelectorAll('.banda')[k].getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width }; }, i);
  const b2 = await caja(2);
  comprobar(await page.evaluate(() => document.querySelectorAll('.bandas button.banda__boton[aria-expanded="false"]').length === 5 && !!document.querySelector('.muestra')), 'con movimiento: cinco botones (aria-expanded) y la capa del muestrario');
  await page.mouse.move(b2.x, b2.y, { steps: 3 }); await page.waitForTimeout(800);
  const a = await page.evaluate(() => { const b = document.querySelectorAll('.banda'); const ab = document.querySelector('.banda.esta-abierta'); const f = ab && ab.querySelector('.banda__ficha'); const img = f && f.querySelector('img'); return { id: ab && ab.dataset.apto, anchos: [...b].map((x) => Math.round(x.getBoundingClientRect().width)), vis: f && getComputedStyle(f).visibility, inert: f && f.inert, foto: img && { w: Math.round(img.getBoundingClientRect().width), nat: img.width, ok: img.complete && img.naturalWidth > 0 }, exp: document.querySelector('.banda.esta-abierta .banda__boton').getAttribute('aria-expanded'), datos: f && f.querySelector('.banda__cifras').textContent }; });
  comprobar(a.id === 'azul' && a.anchos[2] > 3 * Math.max(a.anchos[0], a.anchos[4]) && a.vis === 'visible' && !a.inert && a.exp === 'true', `ratón: la banda que tienes debajo se abre y las otras ceden sitio (${a.anchos.join(', ')} px)`, a);
  comprobar(a.foto && a.foto.ok && a.foto.w <= a.foto.nat && /Personas4/.test(a.datos) && /€ la noche140/.test(a.datos), `su ficha: cifras y una foto suya en su ventana, a su tamaño o menor (${a.foto && a.foto.w} ≤ ${a.foto && a.foto.nat} px)`, a);
  const b4 = await caja(4);
  await page.mouse.move(b4.x, b4.y, { steps: 6 }); await page.waitForTimeout(700);
  comprobar((await est()).abierta === 4, 'al pasar a otra banda se abre esa');
  await page.mouse.move(b2.x, 20); await page.waitForTimeout(700);
  comprobar((await est()).abierta === -1 && await page.evaluate(() => !document.querySelector('.bandas.hay-abierta')), 'al salir, vuelven a su reposo');
  // teclado
  await page.evaluate(() => document.querySelector('.banda__boton').focus());
  await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight');
  comprobar(await page.evaluate(() => document.activeElement.closest('.banda').dataset.apto) === 'azul', 'teclado: las flechas se mueven entre las cinco');
  await page.keyboard.press('Enter'); await page.waitForTimeout(700);
  comprobar((await est()).abierta === 2, 'Intro abre la del foco');
  await page.keyboard.press('Tab');
  comprobar(await page.evaluate(() => document.activeElement.textContent.trim()) === 'Ver el apartamento', 'Tab entra en su ficha: «Ver el apartamento»');
  await page.keyboard.press('Tab');
  comprobar(await page.evaluate(() => document.activeElement.dataset.reservar) === 'azul', 'y luego «Ver fechas» de ese apartamento');
  await page.keyboard.press('Enter'); await page.waitForTimeout(1900);
  comprobar(await page.evaluate(() => { const r = window.Saliencia.web.instDe('reserva'); return r && r.estado().apto === 'azul' && document.querySelector('#reservar').getBoundingClientRect().top < 200; }), '«Ver fechas» de la portada baja al simulador con el Azul elegido');
  // el muestrario: al bajar las bandas se quedan de índice a la derecha y marcan el apartamento que se ve
  await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(400);
  for (let i = 0; i < 6; i++) { await page.mouse.wheel(0, 180); await page.waitForTimeout(80); }
  await page.evaluate(() => document.querySelector('#apto-naranja').scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(500);
  const mu = await page.evaluate(() => { const ch = [...document.querySelectorAll('.chip')]; const r = ch.map((c) => c.getBoundingClientRect()); return { e: window.Saliencia.web.instDe('portada').estado(), xs: r.map((x) => Math.round(x.left)), ws: r.map((x) => Math.round(x.width)), hs: r.map((x) => Math.round(x.height)), actual: (document.querySelector('.chip.es-actual') || {}).dataset, nombre: document.querySelector('.muestra__nombre').textContent, vis: getComputedStyle(document.querySelector('.muestra')).visibility, oculta: getComputedStyle(document.querySelector('.bandas')).visibility, vw: document.documentElement.clientWidth, foc: ch.every((c) => c.tabIndex === 0), indice: getComputedStyle(document.querySelector('.indice')).display }; });
  comprobar(mu.e.indice && mu.vis === 'visible' && mu.oculta === 'hidden' && mu.xs.every((x) => x > mu.vw - 120) && mu.hs.every((h) => h >= 36) && mu.foc && mu.indice === 'none', `al bajar, las cinco bandas se quedan como muestrario a la derecha (${mu.ws.join('/')} × ${mu.hs.join('/')} px), enfocables`, mu);
  comprobar(mu.actual && mu.actual.apto === 'naranja' && mu.nombre === 'Naranja', 'el muestrario marca el apartamento que se ve (Naranja) y dice su nombre', mu);
  await page.click('.chip[data-apto="rojo"]'); await page.waitForTimeout(1900);
  comprobar(await page.evaluate(() => Math.abs(document.querySelector('#apto-rojo').getBoundingClientRect().top - 64) < 30), 'un color del muestrario lleva a su apartamento');
  await page.evaluate(() => document.querySelector('#comparten').scrollIntoView({ block: 'center' })); await page.waitForTimeout(300);
  comprobar(await page.evaluate(() => document.querySelector('.muestra').getBoundingClientRect().bottom < 0), 'pasados los apartamentos, el muestrario se va con ellos');
  const alto = await page.evaluate(() => document.documentElement.scrollHeight);
  await page.evaluate(() => scrollTo(0, 0));
  for (let y = 0; y < alto; y += 900) { await page.mouse.wheel(0, 900); await page.waitForTimeout(70); }
  comprobar(await page.evaluate(() => document.querySelectorAll('[data-modulo][data-montado]').length >= 3), 'bajando con la rueda, los módulos se van montando al acercarse');
  comprobar(page.errores.length === 0, 'sin errores en la consola con movimiento', page.errores);
  await page.reload({ waitUntil: 'load' }); await page.waitForFunction(() => window.Saliencia && window.Saliencia.web); await page.waitForTimeout(300);
  comprobar(await page.evaluate(() => scrollY) === 0, '[12] recargar a media página entra arriba (scrollY 0)');
  await c.close();
  // dedo de verdad (CDP) en el móvil: tocar abre, arrastrar en horizontal recorre, en vertical baja la página
  const mv = await nueva({ viewport: { width: 390, height: 844 }, movil: true, touch: true, movimiento: true });
  await ir(mv.page, PAG);
  await mv.page.waitForFunction(() => document.querySelector('[data-modulo="portada"][data-montado]'));
  await mv.page.evaluate(() => document.querySelector('.bandas').scrollIntoView({ block: 'end' })); await mv.page.waitForTimeout(200);
  const cdp = await mv.ctx.newCDPSession(mv.page);
  const toque = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  const estM = () => mv.page.evaluate(() => window.Saliencia.web.instDe('portada').estado());
  const cajaM = (i) => mv.page.evaluate((k) => { const r = document.querySelectorAll('.banda')[k].getBoundingClientRect(); return { x: r.left + r.width * 0.8, y: r.top + r.height / 2, h: r.height }; }, i);
  const t1 = await cajaM(1);
  await toque('touchStart', t1.x, t1.y); await mv.page.waitForTimeout(40); await toque('touchEnd'); await mv.page.waitForTimeout(800);
  const m1 = await mv.page.evaluate(() => { const ab = document.querySelector('.banda.esta-abierta'); const f = ab && ab.querySelector('.banda__datos'); const img = ab && ab.querySelector('.ventana img'); return { id: ab && ab.dataset.apto, alto: ab && Math.round(ab.getBoundingClientRect().height), otros: [...document.querySelectorAll('.banda:not(.esta-abierta)')].map((b) => Math.round(b.getBoundingClientRect().height)), letra: f && parseFloat(getComputedStyle(f.querySelector('.banda__cifras dt')).fontSize), dentro: f && f.getBoundingClientRect().bottom <= ab.getBoundingClientRect().bottom + 1, foto: img && Math.round(img.getBoundingClientRect().width) <= img.width }; });
  comprobar(m1.id === 'naranja' && m1.otros.every((h) => h >= 24) && m1.letra >= 12 && m1.dentro && m1.foto, `dedo: tocar una banda la abre; su ficha cabe y se lee sin zoom (${m1.alto} px), las otras siguen tocables (${m1.otros.join(', ')} px)`, m1);
  const t2 = await cajaM(1);
  await toque('touchStart', t2.x, t2.y);
  for (let i = 1; i <= 8; i++) { await toque('touchMove', t2.x - i * 22, t2.y + 2); await mv.page.waitForTimeout(16); }
  await toque('touchEnd'); await mv.page.waitForTimeout(800);
  comprobar((await estM()).abierta === 2, 'arrastrar en horizontal pasa a la siguiente (del Naranja al Azul)');
  const y0 = await mv.page.evaluate(() => scrollY);
  const t3 = await cajaM(3);
  await toque('touchStart', t3.x, t3.y);
  for (let i = 1; i <= 10; i++) { await toque('touchMove', t3.x, t3.y - i * 26); await mv.page.waitForTimeout(16); }
  await toque('touchEnd'); await mv.page.waitForTimeout(600);
  const y1 = await mv.page.evaluate(() => scrollY);
  comprobar(y1 > y0 + 80, `y arrastrar en vertical sobre las bandas sigue bajando la página (${Math.round(y1 - y0)} px): touch-action pan-y`, [y0, y1]);
  await mv.page.evaluate(() => document.querySelector('#apto-azul').scrollIntoView({ block: 'center' })); await mv.page.waitForTimeout(500);
  const mm = await mv.page.evaluate(() => { const r = [...document.querySelectorAll('.chip')].map((c) => c.getBoundingClientRect()); return { ys: r.map((x) => Math.round(x.bottom)), ws: r.map((x) => Math.round(x.width)), vh: innerHeight, actual: (document.querySelector('.chip.es-actual') || {}).dataset }; });
  comprobar(mm.ys.every((y) => y > mm.vh - 80 && y <= mm.vh) && mm.ws.every((w) => w >= 44) && mm.actual && mm.actual.apto === 'azul', `en el móvil el muestrario se queda abajo, en fila (${mm.ws.join('/')} px de ancho), y marca el Azul`, mm);
  // el pie cierra lo que abrió la portada: las cinco bandas en reposo
  await mv.page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); await mv.page.waitForTimeout(300);
  const pie = await mv.page.evaluate(() => { const b = [...document.querySelectorAll('.pie__banda')]; return { n: b.length, anchos: b.map((x) => Math.round(x.getBoundingClientRect().width)), rayas: b.filter((x) => getComputedStyle(x).backgroundImage.includes('repeating')).length, pend: b.filter((x) => /polygon/.test(getComputedStyle(x).clipPath)).length, fondo: getComputedStyle(document.querySelector('.pie')).backgroundColor }; });
  comprobar(pie.n === 5 && Math.max(...pie.anchos) - Math.min(...pie.anchos) <= 1 && pie.rayas === 4 && pie.pend === 2 && pie.fondo === 'rgb(51, 66, 180)', 'el pie cierra lo que abrió la portada: las cinco bandas juntas, en reposo, sobre el azul', pie);
  comprobar(mv.page.errores.length === 0, 'sin errores en la consola en el móvil con movimiento', mv.page.errores);
  await mv.ctx.close();
}

  } finally { await browser.close(); }
}
servidor.close();
const terceros = [...new Set(externas.map((u) => new URL(u).hostname))];
if (necesitaNav) comprobar(terceros.length === 0, 'la página no pide nada a terceros por su cuenta (letra, iconos y datos van con la web)', terceros);
console.log(`\n${nOk} bien, ${fallos.length} mal`);
if (fallos.length) { console.log('\nFALLAN:'); fallos.forEach((f) => console.log('  - ' + f)); }
process.exitCode = fallos.length ? 1 : 0;
