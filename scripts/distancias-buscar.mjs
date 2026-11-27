// «Desde la casa»: busca en OpenStreetMap (Overpass, con espejos) los sitios del encargo por su nombre, para fijar
// después su id en scripts/distancias-rutas.mjs. Solo lectura; guarda lo encontrado en ref/raw/osm-busqueda.txt.
//   node scripts/distancias-buscar.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { overpass } from './distancias-util.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
// caja: occidente de Asturias y norte de León (de Villablino y León a Oviedo y el aeropuerto)
const CAJA = '(42.5,-6.75,43.62,-5.5)';
const BUSCAR = [
  ['farrapona', 'Farrapona'], ['pola', '^Pola de Somiedo$'], ['recepcion', 'Recepci|Interpretaci'], ['valle', '^Valle de Lago$'],
  ['vildas', '^Villar de Vildas$'], ['pornacal', 'Pornacal'], ['ecomuseo', 'Ecomuseo'], ['puerto', '^Puerto de Somiedo$|^Puerto$'],
  ['prehistoria', 'Prehistoria'], ['casaoso', 'Casa del Oso'], ['belmonte', '^Belmonte de Miranda$|^Belmonte$'], ['villablino', '^Villablino$'],
  ['oviedo', '^Oviedo$'], ['aeropuerto', 'Aeropuerto de Asturias'], ['leon', '^León$'], ['saliencia', '^Saliencia$'],
  ['camin', 'Camín Real de la Mesa|Real Camín de la Mesa|Camino Real de la Mesa'], ['lagos', 'Lago (Negro|Cerveriz|de la Cueva|la Cueva|Almagrera|de la Mina|Calabazosa)'],
];
const q = `[out:json][timeout:120];(${BUSCAR.map(([, re]) => `nwr["name"~"${re}",i]${CAJA};`).join('')});out center tags;`;
const J = await overpass(q, { timeout: 150000 });
const lineas = [];
for (const [id, re] of BUSCAR) {
  const r = new RegExp(re, 'i');
  const es = J.elements.filter((e) => e.tags && r.test(e.tags.name || ''));
  lineas.push(`## ${id} (${re}): ${es.length}`);
  for (const e of es.slice(0, 25)) {
    const c = e.center || e;
    const t = e.tags;
    lineas.push(`${e.type}/${e.id}\t${t.name}\t${c.lat?.toFixed(5)},${c.lon?.toFixed(5)}\t${['place', 'tourism', 'amenity', 'natural', 'mountain_pass', 'aeroway', 'leisure', 'route', 'highway', 'historic', 'parking', 'building', 'ele'].filter((k) => t[k]).map((k) => k + '=' + t[k]).join(' ')}`);
  }
}
fs.writeFileSync(path.join(RAIZ, 'ref/raw/osm-busqueda.txt'), lineas.join('\n') + '\n');
console.log(lineas.join('\n'));
