// «Desde la casa» y «Cómo llegar»: kilómetros y minutos REALES por carretera desde la casa. Nada a ojo.
//   node scripts/distancias-rutas.mjs   → data/distancias.json (y la respuesta completa en ref/raw/rutas.json)
// - En coche: OSRM (router.project-osrm.org, perfil coche), User-Agent genérico. Datos © colaboradores de OpenStreetMap.
// - Los sitios se buscaron en OSM por nombre (scripts/distancias-buscar.mjs y consultas a mano, 2026-11-27) y se fijan
//   aquí por su id; el script vuelve a pedir sus coordenadas y su nombre a Overpass (con espejos).
// - El Ecomuseo de Somiedo NO está en OSM: se mide hasta Veigas, el pueblo donde está, y así se dice.
// - La casa: data/lugar-casa.json (Lugar 3D, comprobada sobre el Catastro) si ya existe; si no, el GPS de Turismo
//   Asturias (sin comprobar). Al cambiar la casa, se vuelve a pasar este script y node construir.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { overpass, ruta, dormir, hav } from './distancias-util.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const D = JSON.parse(fs.readFileSync(path.join(RAIZ, 'data/saliencia.json'), 'utf8'));
let CASA = { lat: D.gpsTurismo.lat, lon: D.gpsTurismo.lon, fuente: D.gpsTurismo.fuente };
try {
  const L = JSON.parse(fs.readFileSync(path.join(RAIZ, 'data/lugar-casa.json'), 'utf8'));
  if (Number.isFinite(L.lat) && Number.isFinite(L.lon)) CASA = { lat: L.lat, lon: L.lon, fuente: 'data/lugar-casa.json (Lugar 3D: ' + (L.fuente || 'Catastro') + ')' };
} catch (e) { /* aún no está el de Lugar */ }

// grupo: parque (Somiedo), valle (de camino, al norte), fuera (llegar y salir)
const SITIOS = [
  { id: 'farrapona', nombre: 'Alto de La Farrapona', tipo: 'El aparcamiento del puerto: desde aquí, a pie a los lagos', grupo: 'parque', icono: 'montana', osm: 'way/360922081' },
  { id: 'pola', nombre: 'Pola de Somiedo', tipo: 'La capital del concejo: tiendas, farmacia y centro de salud', grupo: 'parque', icono: 'ciudad', osm: 'node/128529689' },
  { id: 'centro', nombre: 'Centro de Interpretación del Parque', tipo: 'Información del Parque Natural, en Pola de Somiedo', grupo: 'parque', icono: 'info', osm: 'way/431476435' },
  { id: 'valle', nombre: 'Valle de Lago', tipo: 'De aquí sale la senda al Lago del Valle', grupo: 'parque', icono: 'lago', osm: 'node/1019268840' },
  { id: 'vildas', nombre: 'Villar de Vildas', tipo: 'De aquí se sube a pie a la braña de La Pornacal', grupo: 'parque', icono: 'pie', osm: 'node/1025222988' },
  { id: 'veigas', nombre: 'Veigas', tipo: 'El Ecomuseo de Somiedo está en este pueblo (no figura en el mapa: se mide hasta el pueblo)', grupo: 'parque', icono: 'museo', osm: 'node/1019327872' },
  { id: 'puerto', nombre: 'Puerto de Somiedo', tipo: 'El alto hacia León, a 1.485 m', grupo: 'parque', icono: 'montana', osm: 'node/1514399648' },
  { id: 'prehistoria', nombre: 'Parque de la Prehistoria', tipo: 'Museo de arte rupestre, en Teverga', grupo: 'valle', icono: 'museo', osm: 'way/218722112' },
  { id: 'casaoso', nombre: 'Casa del Oso', tipo: 'Centro de la Fundación Oso Pardo, en Proaza', grupo: 'valle', icono: 'parque', osm: 'node/1077046436' },
  { id: 'belmonte', nombre: 'Belmonte de Miranda', tipo: 'La villa del valle del Pigüeña, de camino a Oviedo', grupo: 'valle', icono: 'ciudad', osm: 'node/2377539449' },
  { id: 'villablino', nombre: 'Villablino', tipo: 'Laciana, al otro lado del puerto (León)', grupo: 'fuera', icono: 'ciudad', osm: 'node/255433504' },
  { id: 'oviedo', nombre: 'Oviedo', tipo: 'Ciudad', grupo: 'fuera', icono: 'ciudad', osm: 'node/493395619' },
  { id: 'aeropuerto', nombre: 'Aeropuerto de Asturias', tipo: 'Aeropuerto', grupo: 'fuera', icono: 'avion', osm: 'way/35951935' },
  { id: 'leon', nombre: 'León', tipo: 'Ciudad', grupo: 'fuera', icono: 'ciudad', osm: 'node/31432063' },
];

const ids = { node: new Set(), way: new Set(), relation: new Set() };
for (const s of SITIOS) { const [t, i] = s.osm.split('/'); ids[t].add(i); }
const q = '[out:json][timeout:90];(' + Object.entries(ids).filter(([, v]) => v.size).map(([t, v]) => `${t}(id:${[...v].join(',')});`).join('') + 'node["name"="Madrid"]["place"="city"](40.3,-3.8,40.5,-3.6);' + ');out center tags;';
const J = await overpass(q);
const porId = new Map(J.elements.map((e) => [`${e.type}/${e.id}`, e]));
const madrid = J.elements.find((e) => e.tags && e.tags.name === 'Madrid' && e.tags.place === 'city');
if (madrid) SITIOS.push({ id: 'madrid', nombre: 'Madrid', tipo: 'Ciudad', grupo: 'llegar', icono: 'ciudad', osm: `node/${madrid.id}` }), porId.set(`node/${madrid.id}`, madrid);
const punto = (e) => (Number.isFinite(e.lat) ? { lat: e.lat, lon: e.lon } : { lat: e.center.lat, lon: e.center.lon });
const nombreOsm = (e) => e.tags && (e.tags['name:es'] || e.tags.name);
const r5 = (v) => Math.round(v * 1e5) / 1e5;

function resumen(j) {
  const r = j.routes[0];
  const carreteras = [];
  for (const leg of r.legs) for (const s of leg.steps) { const ref = (s.ref || '').split(';')[0].trim(); if (ref && s.distance > 400 && !carreteras.includes(ref)) carreteras.push(ref); }
  return { km: +(r.distance / 1000).toFixed(2), minutos: Math.max(1, Math.round(r.duration / 60)), carreteras, snap_origen_m: Math.round(j.waypoints[0].distance), snap_destino_m: Math.round(j.waypoints[1].distance) };
}

const salida = {
  fuente: 'OSRM (router.project-osrm.org, coche) sobre © colaboradores de OpenStreetMap (ODbL)',
  fecha: new Date().toISOString().slice(0, 10),
  nota: 'Tiempos de OSRM sin tráfico ni paradas: orientativos. snap_*_m = distancia del punto pedido a la carretera donde empieza o acaba la ruta.',
  casa: CASA,
  orden: SITIOS.filter((s) => s.grupo !== 'llegar').map((s) => s.id),
  sitios: {},
};
for (const s of SITIOS) {
  const d = { nombre: s.nombre, tipo: s.tipo, grupo: s.grupo, icono: s.icono };
  try {
    const e = porId.get(s.osm);
    if (!e) throw new Error('no está en OSM: ' + s.osm);
    const pt = punto(e);
    Object.assign(d, { osm: s.osm, osm_nombre: nombreOsm(e), lat: r5(pt.lat), lon: r5(pt.lon) });
    d.recta_km = +(hav(CASA, d) / 1000).toFixed(2);
    d.coche = resumen(await ruta(CASA, pt, 'coche'));
    await dormir(1200);
  } catch (er) { d.error = er.message; }
  salida.sitios[s.id] = d;
  console.log(s.id.padEnd(12), (d.osm_nombre || '').slice(0, 36).padEnd(36), '| recta', d.recta_km, '| coche', d.coche ? `${d.coche.km} km ${d.coche.minutos} min ${d.coche.carreteras.join('>')} (snap ${d.coche.snap_origen_m}/${d.coche.snap_destino_m} m)` : '-', d.error || '');
}
// «Cómo llegar desde Madrid», por SU camino (puerto de Somiedo y Pola): OSRM con el puerto como paso obligado. Sin el
// paso, OSRM manda por La Farrapona y Torrestío (carretera de montaña), que no es lo que ellos indican.
const M = salida.sitios.madrid, P = salida.sitios.puerto;
if (M && M.lat && P && P.lat) {
  const url = `https://router.project-osrm.org/route/v1/driving/${M.lon},${M.lat};${P.lon},${P.lat};${CASA.lon},${CASA.lat}?overview=false&steps=true`;
  try {
    const r = await fetch(url, { headers: { 'User-Agent': 'maqueta-web-local/1.0 (prueba de maqueta sin publicar)' }, signal: AbortSignal.timeout(60000) });
    const j = await r.json();
    if (j.code === 'Ok') {
      const carreteras = [];
      for (const leg of j.routes[0].legs) for (const st of leg.steps) { const ref = (st.ref || '').split(';')[0].trim(); if (ref && st.distance > 2000 && !carreteras.includes(ref)) carreteras.push(ref); }
      salida.llegar = { madrid: { por: 'puerto de Somiedo y Pola de Somiedo', km: +(j.routes[0].distance / 1000).toFixed(1), minutos: Math.round(j.routes[0].duration / 60), carreteras } };
      console.log('madrid por el puerto', salida.llegar.madrid);
    }
  } catch (e) { console.error('madrid por el puerto:', e.message); }
}
fs.mkdirSync(path.join(RAIZ, 'ref/raw'), { recursive: true });
fs.writeFileSync(path.join(RAIZ, 'ref/raw/rutas.json'), JSON.stringify(salida, null, 1));
fs.writeFileSync(path.join(RAIZ, 'data/distancias.json'), JSON.stringify(salida, null, 1));
console.log('→ data/distancias.json · casa:', CASA.fuente);
