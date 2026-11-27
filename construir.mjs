/* Lagos de Saliencia · genera las páginas a partir de sus fuentes *.src.html (utillaje de ../la-laguna-somiedo-web):
   1. <!--parte:partes/archivo--> → el contenido de ese archivo (si falta, un comentario y la web sigue).
   2. Una sola fuente de datos del negocio: data/saliencia.json (de ref/DATOS-SALIENCIA.md).
   3. El camino a los lagos: data/lugar-ruta.json (Lugar 3D). Mientras no exista, sus cifras salen «por confirmar». Si
      existe, el km de La Farrapona de «Desde la casa» es el suyo (las mismas cifras en toda la web).
   4. «Desde la casa» y «Cómo llegar»: data/distancias.json (OSRM + OSM: scripts/distancias-rutas.mjs).
   5. <img data-foto="nombre" ...> → <picture> WebP + JPG en los anchos de img/fotos/fotos.json. Cada <img> lleva su
      ancho real en --nat y el CSS no la deja pasar de ahí: NINGUNA foto se ve por encima de su tamaño.
   6. Los <link>/<script> propios que no existen se quitan con un aviso, SALVO los de Lugar 3D (css/lugar.css,
      js/lugar.js): se dejan siempre.
   7. Ejecuta versionar.mjs (?v=<huella> en CSS y JS).
   Se edita SIEMPRE el *.src.html (o la parte); el .html generado se sobrescribe. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const RAIZ = path.dirname(fileURLToPath(import.meta.url));
const existe = (f) => fs.existsSync(path.join(RAIZ, f));
const leer = (f) => fs.readFileSync(path.join(RAIZ, f), 'utf8');
const leerJson = (f) => JSON.parse(leer(f));
const leerSi = (f) => (existe(f) ? leerJson(f) : null);
const D = leerJson('data/saliencia.json');
const FOTOS = new Map(leerJson('img/fotos/fotos.json').map((f) => [f.nombre, f]));
const DIST = leerSi('data/distancias.json');
const RUTA = leerSi('data/lugar-ruta.json');
if (!RUTA) console.warn('  (aún no está data/lugar-ruta.json, de Lugar 3D: sus cifras salen «por confirmar»)');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const num = (n) => String(n).replace('.', ',');
const ico = (n, t = 24) => `<svg class="ico" width="${t}" height="${t}" aria-hidden="true"><use href="#i-${n}" width="${t}" height="${t}"/></svg>`;
export const kmTxt = (v) => (v < 30 ? num((Math.round(v * 10) / 10).toFixed(1)).replace(/,0$/, '') : String(Math.round(v)));
export const tiempoTxt = (m) => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ' ' + String(m % 60).padStart(2, '0') + ' min' : ''}` : `${m} min`);
const miles = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const PC = '<span class="pc">por confirmar</span>';
const C = D.contacto;
const TEL = `<a class="cifra" href="tel:${C.telefono.tel}">${C.telefono.texto}</a>`;
const CORREO = `<a href="mailto:${C.correo}">${C.correo}</a>`;
const varDe = (id) => (id === 'azul' ? 'azul-apto' : id);
const bookingDe = (a) => `${D.booking}#room_${a.room}`;
const BOOKING_NOTA = '<span class="vh"> (Booking, se abre en otra pestaña)</span>';

/* ---------- fotos ---------- */
function picture(atrs) {
  const nombre = /data-foto="([^"]+)"/.exec(atrs)[1];
  const f = FOTOS.get(nombre);
  if (!f) throw new Error('Foto desconocida: ' + nombre);
  const set = (ext) => f.anchos.map((w) => `img/fotos/${nombre}-${w}.${ext} ${w}w`).join(', ');
  const sizes = (/\bsizes="([^"]+)"/.exec(atrs) || [, `${f.ancho}px`])[1];
  let resto = atrs.replace(/\s*data-foto="[^"]+"/, '').replace(/\s*\bsizes="[^"]+"/, '');
  if (!/\balt=/.test(resto)) resto += ` alt="${esc(f.alt)}"`;
  if (!/\bloading=/.test(resto)) resto += ' loading="lazy"';
  if (!/\bdecoding=/.test(resto)) resto += ' decoding="async"';
  const estilo = `--nat:${f.ancho}px;--nat-alto:${f.alto}px;--ar:${(f.ancho / f.alto).toFixed(4)}`;
  resto = /\bstyle="/.test(resto) ? resto.replace(/\bstyle="/, `style="${estilo};`) : resto + ` style="${estilo}"`;
  return `<picture data-foto="${nombre}"><source type="image/webp" srcset="${set('webp')}" sizes="${sizes}"><img src="img/fotos/${nombre}-${f.anchos[0]}.jpg" srcset="${set('jpg')}" sizes="${sizes}" width="${f.ancho}" height="${f.alto}"${resto}></picture>`;
}
const fotosDe = (id) => [...FOTOS.values()].filter((f) => f.apto === id);
const ESTANCIAS = ['dormitorio', 'salon', 'cocina'];
const nombreEstancia = (e, a) => ({ dormitorio: 'Dormitorios', salon: a.abuhardillado ? 'Salón-cocina' : 'Salón', cocina: 'Cocina' }[e]);

/* ---------- datos de cada apartamento en cifras ---------- */
const cifras = (a) => [
  ['personas', 'Personas', a.personas],
  ['puerta', a.dormitorios === 1 ? 'Dormitorio' : 'Dormitorios', a.dormitorios],
  ['cama', a.nCamas === 1 ? 'Cama' : 'Camas', a.nCamas],
  ['euro', '€ la noche', a.precio],
];
const camasTxt = (a) => a.camas.map((c, i) => `<li><b>${a.camas.length > 1 ? `Dormitorio ${i + 1}` : 'Dormitorio'}</b><span>${esc(c)}</span></li>`).join('');

/* ---------- 1. las cinco bandas de la portada ----------
   Sin JS (y con movimiento reducido): cinco enlaces a cada apartamento. La ficha que se abre va en un <template> (inerte:
   ni se ve ni carga la foto hasta que js/portada.js la clona). */
function bandas() {
  const una = (a) => `          <li class="banda" data-apto="${a.id}" data-color="${varDe(a.id)}"${a.rayas ? ' data-rayas' : ''}${a.abuhardillado ? ' data-buhardilla' : ''}>
            <a class="banda__enlace" href="#apto-${a.id}">
              <span class="banda__eti"><b class="banda__nombre">${esc(a.nombre)}</b><span class="banda__dato cifra">${a.personas} personas · ${a.precio} €</span></span>
            </a>
            <template class="banda__plantilla">
              <div class="banda__ficha" id="ficha-${a.id}">
                <div class="banda__in">
                  <figure class="ventana"><img data-foto="${a.foto}" sizes="(max-width: 760px) 84vw, 420px" loading="eager"></figure>
                  <div class="banda__datos">
                    <p class="banda__tit">${esc(a.nombre)}${a.abuhardillado ? ' <span class="banda__tipo">abuhardillado</span>' : ''}</p>
                    <dl class="banda__cifras">${cifras(a).map(([, t, v]) => `<div><dt>${t}</dt><dd class="cifra">${v}</dd></div>`).join('')}</dl>
                    <p class="banda__acc"><a class="btn btn--apto" href="#apto-${a.id}">Ver el apartamento</a><a class="btn btn--linea-apto" href="#reservar" data-reservar="${a.id}">Ver fechas<span class="vh"> del ${esc(a.nombre)}</span></a></p>
                  </div>
                </div>
              </div>
            </template>
          </li>`;
  return `          <ol class="bandas" aria-label="Los cinco apartamentos">
${D.apartamentos.map(una).join('\n')}
          </ol>
          <p class="bandas__ayuda" id="bandas-ayuda" hidden>Pasa por encima o toca una banda para abrir su apartamento.</p>`;
}

/* ---------- 2. la casa ---------- */
function casa() {
  const mat = [['piedra', 'Piedra', 'la planta baja, de sillarejo gris'], ['madera', 'Madera', 'la galería acristalada del primer piso'], ['cobalto', 'Azul cobalto', 'el cuerpo de la izquierda, de arriba abajo'], ['teja', 'Teja', 'el tejado, con tres buhardillas']];
  return `      <div class="env casa__in">
        <div class="casa__fotos">
          <figure class="casa__verano"><img data-foto="fachada-verano" sizes="(max-width: 760px) 92vw, 560px"></figure>
          <figure class="casa__nieve"><img data-foto="fachada-nieve" sizes="(max-width: 760px) 70vw, 360px"><figcaption>En invierno.</figcaption></figure>
        </div>
        <div class="casa__texto">
          <h2 class="sec-tit" id="t-casa">Una casa de piedra con el cuerpo azul</h2>
          <p class="casa__frase">En la plaza de Saliencia, con la peña detrás: planta baja de piedra, una galería de madera acristalada encima, el cuerpo de la izquierda pintado de azul de arriba abajo y tres buhardillas. Al lado, el hórreo.</p>
          <dl class="casa__datos">
            <div><dt>Categoría</dt><dd><b class="cifra">${D.llaves}</b> llaves<small>la máxima de los apartamentos rurales de Asturias</small></dd></div>
            <div><dt>Abierta</dt><dd><b>Todo el año</b><small>verano verde, invierno con nieve</small></dd></div>
            <div><dt>Dónde</dt><dd><b>Parque Natural de Somiedo</b><small>Reserva de la Biosfera</small></dd></div>
          </dl>
          <ul class="casa__mat" aria-label="Los materiales de la casa">
${mat.map(([id, n, d]) => `            <li class="mat mat--${id}"><i aria-hidden="true"></i><b>${n}</b><span>${d}</span></li>`).join('\n')}
          </ul>
        </div>
      </div>`;
}

/* ---------- 3. los cinco apartamentos ---------- */
function galeria(a) {
  const fs_ = fotosDe(a.id).filter((f) => f.nombre !== a.foto);
  const grupos = ESTANCIAS.map((e) => [e, fs_.filter((f) => f.estancia === e)]).filter(([, l]) => l.length);
  const indice = grupos.map(([e, l]) => `<button type="button" class="galeria__ir" data-ir="${a.id}-${e}">${nombreEstancia(e, a)} <span class="cifra">${l.length}</span></button>`).join('');
  const fotos = grupos.map(([e, l]) => l.map((f, i) => `<li class="galeria__foto"${i === 0 ? ` id="g-${a.id}-${e}"` : ''} data-estancia="${a.id}-${e}"><button type="button" data-visor="${f.nombre}" data-apto="${a.id}"><img data-foto="${f.nombre}" sizes="${Math.round(280 * f.ancho / f.alto)}px"><span class="vh">Ver más grande</span></button></li>`).join('')).join('');
  return `          <div class="galeria">
            <div class="galeria__indice" role="group" aria-label="Fotos del ${esc(a.nombre)} por estancias">${indice}</div>
            <ol class="galeria__tira" aria-label="Fotos del ${esc(a.nombre)}">${fotos}</ol>
          </div>`;
}
function apto(a, i) {
  const lead = FOTOS.get(a.foto);
  const grande = lead.ancho > 760;
  const forma = a.abuhardillado ? 'buhardilla' : grande ? (i % 2 ? 'derecha' : 'izquierda') : 'izquierda';
  return `        <article class="apto apto--${forma}" id="apto-${a.id}" data-apto="${a.id}" data-color="${varDe(a.id)}"${a.rayas ? ' data-rayas' : ''} aria-labelledby="t-${a.id}">
          <div class="apto__pared" aria-hidden="true"></div>
          <div class="apto__in env">
            <header class="apto__cab">
              <h3 class="apto__nombre" id="t-${a.id}">${esc(a.nombre)}</h3>
              ${a.abuhardillado ? `<p class="apto__tipo">${ico('buhardilla', 20)}Abuhardillado: bajo la pendiente del tejado</p>` : ''}
              <p class="apto__texto">${esc(a.texto)}</p>
            </header>
            <figure class="apto__foto"><button type="button" data-visor="${a.foto}" data-apto="${a.id}"><img data-foto="${a.foto}" sizes="(max-width: 760px) 92vw, ${Math.min(lead.ancho, 760)}px"><span class="vh">Ver las fotos del ${esc(a.nombre)}</span></button></figure>
            <dl class="apto__cifras">${cifras(a).map(([ic, t, v]) => `<div><dt>${ico(ic, 20)}${t}</dt><dd class="cifra">${v}</dd></div>`).join('')}</dl>
            <div class="apto__camas">
              <ul class="apto__lista">${camasTxt(a)}<li><b>Además</b><span>${esc(a.estancias)}, baño con ducha y chimenea</span></li></ul>
              <p class="apto__precio">Precio por noche de su web: el definitivo, en Booking.</p>
              <p class="apto__acc"><a class="btn btn--apto" href="${bookingDe(a)}" target="_blank" rel="noopener">Reservar este en Booking${BOOKING_NOTA}</a><a class="btn btn--linea-apto" href="#reservar" data-reservar="${a.id}">Ver fechas<span class="vh"> del ${esc(a.nombre)}</span></a></p>
            </div>
${galeria(a)}
          </div>
        </article>`;
}
function apartamentos() {
  const indice = D.apartamentos.map((a) => `<li><a class="indice__chip" href="#apto-${a.id}" data-ir-apto="${a.id}" data-color="${varDe(a.id)}"${a.rayas ? ' data-rayas' : ''}${a.abuhardillado ? ' data-buhardilla' : ''}><i aria-hidden="true"></i><span>${esc(a.nombre)}</span></a></li>`).join('');
  const si = (b) => (b ? 'Sí' : 'No');
  const filas = D.apartamentos.map((a) => `              <tr data-color="${varDe(a.id)}"><th scope="row"><i aria-hidden="true"></i>${esc(a.nombre)}</th><td class="cifra">${a.personas}</td><td class="cifra">${a.dormitorios}</td><td>${esc(a.camas.join(' + '))}</td><td>${si(a.abuhardillado)}</td><td class="cifra">${a.precio} €</td></tr>`).join('\n');
  return `      <div class="env aptos__cab">
        <h2 class="sec-tit" id="t-aptos">Cinco apartamentos, cada uno de su color</h2>
        <p class="sec-sub">Dos para dos personas y tres para cuatro, todos con chimenea y cocina. Pasa la vista por los colores o elige uno.</p>
      </div>
      <nav class="indice" aria-label="Ir a un apartamento"><ol>${indice}</ol></nav>
${D.apartamentos.map(apto).join('\n')}
      <div class="env vistazo">
        <h3 class="sub-tit">Los cinco, de un vistazo</h3>
        <div class="tabla-caja" role="group" aria-label="Tabla comparativa de los cinco apartamentos">
          <table class="tabla">
            <caption class="vh">Los cinco apartamentos comparados</caption>
            <thead><tr><th scope="col">Apartamento</th><th scope="col">Personas</th><th scope="col">Dormitorios</th><th scope="col">Camas</th><th scope="col">Abuhardillado</th><th scope="col">Noche</th></tr></thead>
            <tbody>
${filas}
            </tbody>
          </table>
        </div>
        <p class="fino">Precio por noche que da su web. El definitivo y las fechas libres, en Booking.</p>
      </div>`;
}

/* ---------- 4. lo que comparten ---------- */
function comparten() {
  const grande = (s, i) => `        <div class="comparte comparte--${s.id}">
          ${ico(s.icono, 56)}
          <h3 class="comparte__nombre">${esc(s.nombre)}</h3>
          <p>${esc(s.detalle)}</p>
        </div>`;
  return `    <div class="env">
      <h2 class="sec-tit" id="t-comparten">Lo que comparten los cinco</h2>
      <p class="sec-sub">La sauna, el gimnasio y la terraza son de toda la casa. Y en cada apartamento, lo mismo para todos.</p>
      <div class="comparten__rejilla">
${D.comun.map(grande).join('\n')}
        <div class="comparte comparte--cada">
          <h3 class="sub-tit">En cada apartamento</h3>
          <ul class="cada">
${D.enCada.map((s) => `            <li>${ico(s.icono, 28)}<span><b>${esc(s.nombre)}</b><small>${esc(s.detalle)}</small></span></li>`).join('\n')}
          </ul>
        </div>
      </div>
    </div>`;
}

/* ---------- 5. de casa a los lagos: texto y respaldo del 3D ---------- */
const VUELTA = RUTA && RUTA.farrapona.vuelta ? RUTA.farrapona.vuelta.map((v) => v.ano) : [2011, 2014, 2020, 2025];
const SENDA = RUTA && RUTA.senda;
function farrapona() {
  const F = RUTA && RUTA.farrapona;
  return F ? { km: kmTxt(F.km), cota: miles(F.cota), desnivel: miles(F.desnivel), media: num(F.pendiente_media.toFixed(1)), max: num(F.pendiente_max.toFixed(1)) } : null;
}
function lugarTexto() {
  const F = farrapona();
  const lagos = RUTA ? RUTA.lagos : [{ nombre: 'Calabazosa o Lago Negro' }, { nombre: 'Cerveriz' }, { nombre: 'Almagrera o La Mina' }, { nombre: 'La Cueva' }];
  return `    <div class="env lugar__cab">
      <h2 class="sec-tit" id="t-lugar">De casa a los lagos</h2>
      <p class="lugar__frase">De la puerta sale la carretera que sube al Alto de La Farrapona: ${F ? `<span class="cifra">${F.km} km</span> hasta <span class="cifra">${F.cota} m</span>, con <span class="cifra">${F.desnivel} m</span> de subida al <span class="cifra">${F.media} %</span> de media` : `los kilómetros y la subida, ${PC}`}. Fue meta de La Vuelta a España en <span class="cifra">${VUELTA.slice(0, -1).join(', ')}</span> y <span class="cifra">${VUELTA[VUELTA.length - 1]}</span>. Arriba se deja el coche y se sigue a pie por los cuatro lagos glaciares de Saliencia${SENDA ? `: <span class="cifra">${num(SENDA.km.toFixed(1))} km</span> y <span class="cifra">${tiempoTxt(SENDA.minutos)}</span> de ida a paso de montaña (se vuelve por el mismo camino)` : ''}.</p>
      <ol class="lugar__lagos">
${lagos.map((l, i) => `        <li><span class="cifra">${i + 1}</span><b>${esc(l.nombre)}</b>${l.cota ? `<small class="cifra">${miles(l.cota)} m</small>` : ''}</li>`).join('\n')}
      </ol>
    </div>`;
}
function lugarRespaldo() {
  if (!RUTA || !RUTA.ruta || !RUTA.ruta.length) {
    return `      <div class="lugar__respaldo env">
        <p class="lugar__espera">El perfil del camino, de la casa al último lago, con sus kilómetros y sus cotas: ${PC}.</p>
      </div>`;
  }
  const R = RUTA.ruta, W = 1200, H = 380, mi = 70, md = 40, ar = 90, ab = 310;
  const kmT = R[R.length - 1][3];
  const cotas = R.map((p) => p[2]), cmin = Math.floor(Math.min(...cotas) / 100) * 100, cmax = Math.ceil(Math.max(...cotas) / 100) * 100;
  const X = (km) => mi + (km / kmT) * (W - mi - md), Y = (c) => ab - ((c - cmin) / (cmax - cmin)) * (ab - ar);
  const paso = Math.max(1, Math.floor(R.length / 300));
  const pts = R.filter((_, i) => i % paso === 0 || i === R.length - 1);
  const linea = (f) => 'M' + pts.filter(f).map((p) => `${X(p[3]).toFixed(1)} ${Y(p[2]).toFixed(1)}`).join('L');
  const tram = (RUTA.tramos || []).map((t) => `<path class="perfil__tramo perfil__tramo--${t.id}" d="${linea((p) => p[3] >= t.desde_km - 1e-6 && p[3] <= t.hasta_km + 1e-6)}"/>`).join('');
  let ultimo = -1e9;
  const H_ = RUTA.hitos || [];
  const marcas = H_.map((h, i) => {
    const x = X(h.km), y = Y(h.cota);
    const rot = i === 0 || i === H_.length - 1 || x - ultimo > 120;
    if (rot) ultimo = x;
    const ancla = i === 0 ? 'start' : i === H_.length - 1 ? 'end' : 'middle';
    return `<g class="perfil__hito"><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4"/>${rot ? `<text x="${x.toFixed(1)}" y="${(y - 34).toFixed(1)}" text-anchor="${ancla}" class="perfil__km">km ${kmTxt(h.km)}</text><text x="${x.toFixed(1)}" y="${(y - 16).toFixed(1)}" text-anchor="${ancla}">${esc(h.nombre)}</text>` : ''}</g>`;
  }).join('');
  const ejes = [cmin, (cmin + cmax) / 2, cmax].map((c) => `<path class="perfil__reja" d="M${mi} ${Y(c).toFixed(1)}H${W - md}"/><text class="perfil__cota" x="${mi - 10}" y="${(Y(c) + 4).toFixed(1)}" text-anchor="end">${miles(c)} m</text>`).join('');
  const lista = H_.map((h) => `          <li><span class="cifra">km ${kmTxt(h.km)}</span><b>${esc(h.nombre)}</b><small class="cifra">${miles(h.cota)} m</small></li>`).join('\n');
  return `      <div class="lugar__respaldo env">
        <figure class="perfil">
          <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Perfil del camino de la casa a los lagos: de ${miles(R[0][2])} a ${miles(Math.max(...cotas))} metros en ${kmTxt(kmT)} kilómetros">
            ${ejes}${tram}${marcas}
          </svg>
          <figcaption>En coche hasta La Farrapona y a pie por la senda de los lagos. Relieve: MDT del IGN.</figcaption>
        </figure>
        <ol class="lugar__hitos">
${lista}
        </ol>
      </div>`;
}
const lugarPie = () => `    <p class="env fino lugar__fuente">La Vuelta: lavuelta.es. Cotas y relieve: MDT y PNOA del IGN (CC BY 4.0). Lagos, carreteras y sendas: OpenStreetMap (ODbL). Para la montaña, calzado y previsión: arriba el tiempo cambia deprisa.</p>`;

/* ---------- 6 y 7. desde la casa y a pie y en bici ---------- */
function cerca() {
  if (!DIST) return '    <p class="env fino">Las distancias están por confirmar.</p>';
  const F = farrapona();
  const filas = DIST.orden.map((id) => {
    const s = DIST.sitios[id];
    if (!s.coche) return '';
    const km = id === 'farrapona' && F ? F.km : kmTxt(s.coche.km);
    return `              <tr data-sitio="${id}"><th scope="row">${esc(s.nombre)}<small>${esc(s.tipo)}</small></th><td class="cifra">${tiempoTxt(s.coche.minutos)}</td><td class="cifra">${km} km</td></tr>`;
  }).join('\n');
  const fecha = new Date(DIST.fecha).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });
  return `    <div class="env">
      <h2 class="sec-tit" id="t-cerca">Desde la casa</h2>
      <p class="sec-sub">¿Cuánto tiempo tienes? Cada banda es lo que se tarda en coche desde la puerta.</p>
      <div class="tiempo" data-modulo="distancias">
        <div class="tabla-caja" role="group" aria-label="Tabla: cuánto se tarda en coche desde la casa">
          <table class="tabla dist__tabla">
            <caption class="vh">Minutos y kilómetros en coche desde Lagos de Saliencia</caption>
            <thead><tr><th scope="col">Sitio</th><th scope="col">En coche</th><th scope="col">Distancia</th></tr></thead>
            <tbody>
${filas}
            </tbody>
          </table>
        </div>
      </div>
      <p class="fino">Rutas en coche de OSRM sobre OpenStreetMap, calculadas el ${fecha} desde la puerta de la casa: sin tráfico ni paradas, orientativas.${F ? ' La Farrapona, con los kilómetros del camino de «De casa a los lagos».' : ''}</p>
      <div class="pie-bici" id="a-pie">
        <h3 class="sub-tit">A pie y en bici</h3>
        <ul class="pie-bici__lista">
          <li>${ico('pie', 32)}<div><b>Los lagos de Saliencia</b><p>Desde el aparcamiento del Alto de La Farrapona, a pie por los cuatro lagos: el camino está en «De casa a los lagos».</p></div></li>
          <li>${ico('lago', 32)}<div><b>El Lago del Valle</b><p>Sale de Valle de Lago (${DIST.sitios.valle && DIST.sitios.valle.coche ? `<span class="cifra">${tiempoTxt(DIST.sitios.valle.coche.minutos)}</span> en coche` : 'en coche'}).</p></div></li>
          <li>${ico('camino', 32)}<div><b>El Real Camín de la Mesa</b><p>El viejo camino entre León y Asturias por la sierra de la Mesa, hoy sendero de gran recorrido (GR 101).</p></div></li>
          <li>${ico('parque', 32)}<div><b>Las brañas</b><p>Como La Pornacal, a la que se sube a pie desde Villar de Vildas${DIST.sitios.vildas && DIST.sitios.vildas.coche ? ` (<span class="cifra">${tiempoTxt(DIST.sitios.vildas.coche.minutos)}</span> en coche)` : ''}.</p></div></li>
          <li>${ico('bici', 32)}<div><b>En bici, La Farrapona</b><p>La subida por Somiedo empieza en la puerta${F ? `: <span class="cifra">${F.km} km</span> y <span class="cifra">${F.desnivel} m</span> hasta el alto, al <span class="cifra">${F.media} %</span> de media y al <span class="cifra">${F.max} %</span> el kilómetro más duro` : ''}.</p></div></li>
        </ul>
        <p class="fino">Osos, lobos, urogallos, rebecos y ciervos viven en el parque. Se miran de lejos y en silencio, sin salirse de los caminos.</p>
      </div>
    </div>`;
}

/* ---------- 8. reservar ---------- */
function reservar() {
  return `    <div class="env">
      <h2 class="sec-tit" id="t-reservar">Ver fechas</h2>
      <p class="demo" role="note">${ico('info', 22)}<span><b>Demostración:</b> así funcionaría su propio motor de reservas. Los días ocupados son de ejemplo; la disponibilidad real, en Booking.</span></p>
      <div class="reservar__in">
        <div class="sim" data-modulo="reserva">
          <div class="sim__respaldo">
            <p>Las fechas libres y el precio se ven en Booking, apartamento por apartamento:</p>
            <ul class="sim__enlaces">
${D.apartamentos.map((a) => `              <li data-color="${varDe(a.id)}"><i aria-hidden="true"></i><a href="${bookingDe(a)}" target="_blank" rel="noopener">${esc(a.nombre)}${BOOKING_NOTA}</a><span class="cifra">${a.personas} personas · ${a.precio} €</span></li>`).join('\n')}
            </ul>
          </div>
        </div>
        <aside class="directo" aria-labelledby="t-directo">
          <h3 class="sub-tit" id="t-directo">O pedirlo directo</h3>
          <p>Por teléfono o por correo, sin comisión de por medio.</p>
          <ul class="directo__medios">
            <li>${ico('tel', 24)}${TEL}<small>Teléfono</small></li>
            <li>${ico('correo', 24)}${CORREO}<small>Correo</small></li>
          </ul>
          <p class="fino">Abierto todo el año. Esta página no guarda ni envía nada.</p>
        </aside>
      </div>
    </div>`;
}

/* ---------- 9. contacto y cómo llegar ---------- */
function contacto() {
  const S = DIST ? DIST.sitios : {};
  const t = (id) => (S[id] && S[id].coche ? `<span class="cifra">${tiempoTxt(S[id].coche.minutos)}</span> · <span class="cifra">${kmTxt(S[id].coche.km)} km</span>` : PC);
  const M = DIST && DIST.llegar && DIST.llegar.madrid;
  const q = `${D.nombre}, ${D.lugar.calle}, ${D.lugar.cp} ${D.lugar.pueblo}, ${D.lugar.municipio}, ${D.lugar.provincia}`;
  return `    <div class="env contacto__in">
      <div class="contacto__texto">
        <h2 class="sec-tit" id="t-contacto">Cómo llegar</h2>
        <p class="contacto__dir">${esc(D.lugar.calle)}<br><span class="cifra">${D.lugar.cp}</span> ${esc(D.lugar.pueblo)}, ${esc(D.lugar.municipio)} (${esc(D.lugar.provincia)})</p>
        <div class="rutas">
          <div class="ruta">
            <h3>Desde Asturias <span>${t('oviedo')} desde Oviedo</span></h3>
            <p>Por la N-634 hacia A Coruña y, cerca de Cornellana, la AS-15 hasta Puente San Martín. Allí, la AS-227 sube por el río Pigüeña y Belmonte de Miranda hasta Aguasmestas. Otra entrada: desde Teverga por la AS-265 y el puerto de San Lorenzo.</p>
          </div>
          <div class="ruta">
            <h3>Desde Madrid <span>${M ? `<span class="cifra">${tiempoTxt(M.minutos)}</span> · <span class="cifra">${kmTxt(M.km)} km</span>` : PC}</span></h3>
            <p>Por la A-6 y la A-66 hasta la salida de Villablino; la CL-626 hasta Piedrafita de Babia, donde empieza el puerto de Somiedo, y bajada a Pola de Somiedo.</p>
          </div>
          <div class="ruta">
            <h3>Desde Pola de Somiedo <span>${t('pola')}</span></h3>
            <p>Un kilómetro después de Pola, a la derecha según la señal, y carretera arriba hasta Saliencia.</p>
          </div>
        </div>
        <p class="fino">Tiempos y kilómetros de OSRM (OpenStreetMap), sin tráfico. Desde Madrid, por el puerto de Somiedo, como indica la casa.</p>
        <ul class="contacto__medios">
          <li>${ico('tel', 24)}${TEL}<small>Teléfono</small></li>
          <li>${ico('correo', 24)}${CORREO}<small>Correo</small></li>
          <li>${ico('facebook', 24)}<a href="${C.facebook}" target="_blank" rel="noopener">lagosdesaliencia<span class="vh"> (Facebook, se abre en otra pestaña)</span></a><small>Facebook</small></li>
        </ul>
      </div>
      <div class="mapa" id="mapa" data-q="${esc(q)}">
        <button class="mapa__btn" type="button" id="mapa-btn">${ico('mapa', 34)}<b>Ver el mapa</b><small>Se carga Google Maps, que puede poner sus cookies.</small></button>
      </div>
    </div>`;
}

function creditos() {
  return `    <div class="pie__creditos">
      <h2 class="pie__h">Fotos y datos</h2>
      <p>Fotos: las de la casa en su web, en Turismo Asturias y en su Facebook. Logotipo: el suyo. Relieve, cotas y ortofoto: © Instituto Geográfico Nacional (MDT y PNOA, CC BY 4.0). Carreteras, sendas, lagos y sitios: © colaboradores de OpenStreetMap (ODbL), rutas con OSRM. Parcela de la casa: Dirección General del Catastro. Finales de La Vuelta: lavuelta.es. Letra: Mona Sans (SIL OFL). Iconos: Phosphor (MIT).</p>
    </div>`;
}

/* ---------- los datos que leen los módulos ---------- */
function datos() {
  const json = (id, o) => `<script type="application/json" id="${id}">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;
  const fotos = {};
  for (const a of D.apartamentos) {
    const lista = [FOTOS.get(a.foto), ...fotosDe(a.id).filter((f) => f.nombre !== a.foto)];
    fotos[a.id] = { nombre: a.nombre, fotos: lista.map((f) => ({ n: f.nombre, alt: f.alt, e: nombreEstancia(f.estancia, a).replace(/s$/, ''), anchos: f.anchos, ancho: f.ancho, alto: f.alto })) };
  }
  const res = {
    booking: D.booking, contacto: { tel: C.telefono.tel, telTxt: C.telefono.texto, correo: C.correo }, minimoNoches: D.minimoNochesSupuesto,
    apartamentos: D.apartamentos.map((a) => ({ id: a.id, nombre: a.nombre, color: varDe(a.id), precio: a.precio, personas: a.personas, room: a.room, rayas: a.rayas, abuhardillado: a.abuhardillado })),
  };
  const F = farrapona();
  const dist = DIST ? {
    fecha: DIST.fecha, casa: DIST.casa,
    sitios: DIST.orden.filter((id) => DIST.sitios[id].coche).map((id) => { const s = DIST.sitios[id]; return { id, nombre: s.nombre, tipo: s.tipo, icono: s.icono, lat: s.lat, lon: s.lon, km: id === 'farrapona' && RUTA ? RUTA.farrapona.km : s.coche.km, min: s.coche.minutos, carreteras: s.coche.carreteras }; }),
  } : null;
  return [json('datos-fotos', fotos), json('datos-reserva', res), dist ? json('datos-distancias', dist) : ''].join('\n');
}

/* ---------- partes y ausentes ---------- */
const partes = (html, prof = 0) => html.replace(/<!--parte:([^\s>]+)\s*-->/g, (m, ruta) => {
  const f = path.join(RAIZ, ruta);
  if (!fs.existsSync(f)) { console.warn('  (falta ' + ruta + ')'); return `<!-- sin ${ruta} -->`; }
  if (prof > 3) throw new Error('Partes anidadas de más: ' + ruta);
  return partes(fs.readFileSync(f, 'utf8').trim(), prof + 1);
});
const DE_LUGAR = new Set(['css/lugar.css', 'js/lugar.js']);
const quitarAusentes = (html) => html
  .replace(/[ \t]*<link rel="stylesheet" href="(css\/[^"?]+)"[^>]*>\r?\n?/g, (m, r) => (DE_LUGAR.has(r) || existe(r) ? m : (console.warn('  (sin ' + r + ': se quita su <link>)'), '')))
  .replace(/[ \t]*<script src="(js\/[^"?]+)"[^>]*><\/script>\r?\n?/g, (m, r) => (DE_LUGAR.has(r) || existe(r) ? m : (console.warn('  (sin ' + r + ': se quita su <script>)'), '')));
for (const r of DE_LUGAR) if (!existe(r)) console.warn(`  (aún no está ${r}, de Lugar 3D: la etiqueta se queda y la página usa el respaldo)`);

const pieBandas = () => D.apartamentos.map((a) => `      <li class="pie__banda" data-color="${varDe(a.id)}"${a.rayas ? ' data-rayas' : ''}${a.abuhardillado ? ' data-buhardilla' : ''}><a href="#apto-${a.id}"><span>${esc(a.nombre)}</span></a></li>`).join('\n');
const fuentes = fs.readdirSync(RAIZ).filter((f) => f.endsWith('.src.html'));
for (const src of fuentes) {
  let html = quitarAusentes(partes(fs.readFileSync(path.join(RAIZ, src), 'utf8')));
  const rep = (marca, fn) => { if (html.includes(marca)) html = html.split(marca).join(fn()); };
  rep('<!--llaves-->', () => String(D.llaves));
  rep('<!--bandas-->', bandas);
  rep('<!--casa-->', casa);
  rep('<!--apartamentos-->', apartamentos);
  rep('<!--comparten-->', comparten);
  rep('<!--lugar-texto-->', lugarTexto);
  rep('<!--lugar-respaldo-->', lugarRespaldo);
  rep('<!--lugar-pie-->', lugarPie);
  rep('<!--cerca-->', cerca);
  rep('<!--reservar-->', reservar);
  rep('<!--contacto-->', contacto);
  rep('<!--creditos-->', creditos);
  rep('<!--pie-bandas-->', pieBandas);
  rep('<!--menu-contacto-->', () => `${TEL}${CORREO}`);
  rep('<!--pie-donde-->', () => `${esc(D.lugar.calle)}<br><span class="cifra">${D.lugar.cp}</span> ${esc(D.lugar.pueblo)}, ${esc(D.lugar.municipio)}<br>${esc(D.lugar.provincia)}`);
  rep('<!--pie-contacto-->', () => `${TEL}<br>${CORREO}<br><a href="${D.booking}" target="_blank" rel="noopener">Booking${BOOKING_NOTA}</a>`);
  rep('<!--pie-registro-->', () => `Apartamentos rurales de <span class="cifra">${D.llaves}</span> llaves<br>Registro de turismo <span class="cifra">${D.registro}</span>`);
  rep('<!--pie-titular-->', () => `© <span id="anno">${new Date().getFullYear()}</span> ${esc(D.titular)} · ${esc(D.nombre)} · Registro <span class="cifra">${D.registro}</span>`);
  rep('<!--datos-->', datos);
  html = html.replace(/<img\b([^>]*\bdata-foto="[^"]+"[^>]*)>/g, (m, a) => picture(a.replace(/\s*\/$/, '')));
  const destino = src.replace('.src.html', '.html');
  fs.writeFileSync(path.join(RAIZ, destino), html);
  console.log(`${src} → ${destino} (${(html.length / 1024).toFixed(0)} KB)`);
}
execFileSync(process.execPath, [path.join(RAIZ, 'versionar.mjs')], { stdio: 'inherit' });
