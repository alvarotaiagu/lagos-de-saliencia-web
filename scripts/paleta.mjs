// Contraste de las parejas de color de css/base.css: WCAG 2 para el mínimo y APCA para ELEGIR el texto sobre cada color
// (blanco o tinta, el de mayor |Lc|). Receta de ../la-laguna-somiedo-web.   node scripts/paleta.mjs → sale con 1 si algo no llega
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const css = fs.readFileSync(path.join(RAIZ, 'css/base.css'), 'utf8');
function bloque(selector) {
  const i = css.indexOf(selector + ' {');
  if (i < 0) throw new Error('falta ' + selector);
  const v = {};
  for (const m of css.slice(css.indexOf('{', i) + 1, css.indexOf('\n}', i)).matchAll(/--([\w-]+):\s*(#[0-9A-Fa-f]{6})/g)) v[m[1]] = m[2];
  return v;
}
const canal = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const lum = (hex) => { const c = canal(hex).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
export const contraste = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
export function apca(texto, fondo) {
  const Y = (hex) => { const [r, g, b] = canal(hex).map((x) => x ** 2.4); let y = 0.2126729 * r + 0.7151522 * g + 0.072175 * b; return y < 0.022 ? y + (0.022 - y) ** 1.414 : y; };
  const t = Y(texto), f = Y(fondo);
  if (Math.abs(f - t) < 0.0005) return 0;
  const lc = f > t ? (f ** 0.56 - t ** 0.57) * 1.14 : (f ** 0.65 - t ** 0.62) * 1.14;
  return Math.abs(lc) < 0.1 ? 0 : (lc > 0 ? lc - 0.027 : lc + 0.027) * 100;
}
const R = bloque(':root'), C = { ...R, ...bloque('.cobalto') }, N = { ...R, ...bloque('#lugar, .noche') };
const filas = [];
const par = (v, a, b, min, que, donde) => filas.push([donde, a, b, v[a], v[b], min, que]);
for (const f of ['fondo', 'fondo-2', 'superficie']) {
  par(R, 'texto', f, 7, 'texto', 'piedra'); par(R, 'texto-suave', f, 4.5, 'texto secundario', 'piedra'); par(R, 'acento-texto', f, 4.5, 'enlaces', 'piedra'); par(R, 'foco', f, 3, 'foco', 'piedra');
}
par(R, 'sobre-acento', 'acento', 4.5, 'botón principal', 'piedra'); par(R, 'sobre-acento', 'acento-fuerte', 4.5, 'botón al pasar', 'piedra');
par(R, 'fondo', 'texto', 7, 'aviso de cookies y chips pulsados', 'piedra');
par(R, 'cobalto', 'fondo', 3, 'bandas de cobalto sobre la piedra (no es texto)', 'piedra');
for (const f of ['fondo', 'fondo-2', 'superficie']) { par(C, 'texto', f, 7, 'texto', 'cobalto'); par(C, 'texto-suave', f, 4.5, 'secundario', 'cobalto'); par(C, 'acento-texto', f, 4.5, 'enlaces', 'cobalto'); par(C, 'foco', f, 3, 'foco', 'cobalto'); }
par(C, 'sobre-acento', 'acento', 4.5, 'botón blanco sobre el cobalto', 'cobalto');
for (const f of ['fondo', 'fondo-2', 'superficie']) { par(N, 'texto', f, 7, 'texto', 'noche'); par(N, 'texto-suave', f, 4.5, 'secundario', 'noche'); par(N, 'acento-texto', f, 4.5, 'enlaces', 'noche'); par(N, 'foco', f, 3, 'foco', 'noche'); }
par(N, 'sobre-acento', 'acento', 4.5, 'botón', 'noche');
// los cinco: texto y secundario sobre su fondo (fichas, calendario) y el nombre grande sobre la pintura (bandas: texto
// grande y grueso, 3:1); la pintura contra el cobalto (que se distinga la banda: 1,3 como poco, no es texto)
const APTOS = ['amarillo', 'naranja', 'azul-apto', 'rojo', 'naranja-buhardilla'];
for (const a of APTOS) {
  par(R, `${a}-texto`, `${a}-fondo`, 4.5, `texto del ${a} sobre su fondo`, a);
  par(R, `${a}-suave`, `${a}-fondo`, 4.5, `secundario del ${a}`, a);
  par(R, `${a}-texto`, a, 3, `nombre grande sobre la banda`, a);
  par(R, a, 'cobalto', 1.3, 'la banda se distingue del cobalto (no es texto)', a);
  par(R, a, 'raya', 1.3, 'la pintura se distingue de la raya blanca (no es texto)', a);
}
let mal = 0;
for (const [donde, a, b, ca, cb, min, que] of filas) {
  if (!ca || !cb) { console.log(`  falta --${a} o --${b}`); mal++; continue; }
  const c = contraste(ca, cb), ok = c >= min; if (!ok) mal++;
  console.log(`  ${ok ? 'ok ' : 'MAL'} ${c.toFixed(2).padStart(6)} ≥ ${String(min).padEnd(3)} ${donde.padEnd(19)} --${a} sobre --${b}  (${que})  APCA Lc ${apca(ca, cb).toFixed(0)}`);
}
console.log('\nTexto sobre cada color (APCA: se elige el de mayor |Lc|):');
for (const a of APTOS) {
  const f = R[`${a}-fondo`], b = apca('#FFFFFF', f), t = apca(R.texto, f), elegido = R[`${a}-texto`];
  const bien = (Math.abs(b) >= Math.abs(t)) === (elegido.toUpperCase() === '#FFFFFF');
  if (!bien) mal++;
  console.log(`  ${bien ? 'ok ' : 'MAL'} ${a.padEnd(19)} fondo ${f}: blanco Lc ${b.toFixed(0)} · tinta Lc ${t.toFixed(0)} → ${elegido}`);
}
console.log(mal ? `\n${mal} parejas por debajo` : '\nTodas las parejas llegan a su mínimo');
process.exitCode = mal ? 1 : 0;
