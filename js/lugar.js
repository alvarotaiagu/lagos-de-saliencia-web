/* ------------------------------------------------------------------
   Lagos de Saliencia · lugar.js · «De casa a los lagos» (agente Lugar 3D)
   window.Saliencia.lugar.montar(el, { movimiento, densidad, webgl })
     → { destruir(), estado(), ver3d(), verPlano(), irA(km), listo }

   Empieza delante de la casa (modelada sobre su planta del Catastro y sus
   fotos: piedra, galería de madera, cuerpo azul, tres buhardillas, el hórreo)
   y, con el scroll, la cámara sube por la carretera real (SD-2, OSRM sobre
   OpenStreetMap) hasta el Alto de La Farrapona, con su perfil y su pendiente,
   y sigue a pie por la senda real (PR-AS 15) lago a lago: La Cueva, Almagrera
   o La Mina, Cerveriz y Calabazosa o Negro. Relieve (MDT05/MDT25) y ortofoto
   (PNOA) del IGN, CC BY 4.0. Sol y luna de ahora (Saliencia.ahora(), que
   admite ?fecha= y ?hora=); el relieve echa su sombra (calculada aquí, sin
   GPU, solo cuando cambia el sol). Los lagos, superficie de su color (medido
   en la ortofoto), sin reflejo.
   - Un solo fichero: la escena 3D (crearEscena) solo corre tras pedir Three.js
     0.160.0 (copia propia en vendor/) con import(); nunca en el móvil antes
     de pulsar el botón.
   - Plan B en el mismo hueco (sin WebGL, movimiento reducido, «sobria»,
     ahorro de datos, móvil antes del botón, navegador automatizado y mientras
     carga el 3D): el mapa a tinta (curvas, la sombra de ahora, la carretera,
     la senda y los lagos) y el perfil de la subida por kilómetros.
   El HTML que trae `el` es el respaldo: se guarda y se repone al destruir.
   Parámetros: ?ligera · ?fps · ?sin-webgl · ?lugar=3d (fuerza el 3D en un
   navegador automatizado; solo para pruebas).
   ------------------------------------------------------------------ */
(function () {
  'use strict';
  var SAL = (window.Saliencia = window.Saliencia || {});
  if (SAL.lugar && SAL.lugar.montar) return;

  var SCRIPT = (document.currentScript && document.currentScript.src) || '';
  var RAIZ = SCRIPT ? new URL('../', SCRIPT).href : new URL('./', location.href).href;
  var VER = SCRIPT.indexOf('?') > 0 ? SCRIPT.slice(SCRIPT.indexOf('?')) : '';    // la misma huella que le ponga versionar.mjs
  var URLS = {
    ruta: RAIZ + 'data/lugar-ruta.json' + VER,
    casa: RAIZ + 'data/lugar-casa.json' + VER,
    escena: RAIZ + 'data/lugar-escena.json' + VER,
    img: RAIZ + 'img/lugar/',
    three: RAIZ + 'vendor/three-0.160.0.module.min.js',
    ver: VER,
  };
  var RAD = Math.PI / 180;
  var PARAMS = new URLSearchParams(location.search);

  /* ============ utilidades ============ */
  var lim = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var suave = function (a, b, x) { var t = lim((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  var pad = function (n) { return String(n).padStart(2, '0'); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var coma = function (v, d) { return v.toFixed(d === undefined ? 1 : d).replace('.', ','); };
  var miles = function (v) { v = Math.round(v); return v >= 1000 ? Math.floor(v / 1000) + '.' + String(v % 1000).padStart(3, '0') : String(v); };
  var hexA = function (c) { return [1, 3, 5].map(function (i) { return parseInt(c.slice(i, i + 2), 16); }); };
  var mezcla = function (a, b, t) { var x = hexA(a), y = hexA(b); return '#' + x.map(function (v, i) { return pad(Math.round(lim(lerp(v, y[i], t), 0, 255)).toString(16)); }).join(''); };
  var RUMBOS = ['norte', 'noreste', 'este', 'sureste', 'sur', 'suroeste', 'oeste', 'noroeste'];
  var rumbo = function (az) { return RUMBOS[Math.round((((az % 360) + 360) % 360) / 45) % 8]; };
  function duracion(min) { var h = Math.floor(min / 60), m = Math.round(min % 60); return h ? h + ' h' + (m ? ' ' + m + ' min' : '') : m + ' min'; }
  function lista(xs) { return xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' y ' + xs[xs.length - 1]; }
  function ahora() {
    try { if (SAL.ahora) { var f = SAL.ahora(); if (f instanceof Date && !isNaN(f)) return f; } } catch (e) { /* sin ahora.js */ }
    return new Date();
  }
  var fechaFijada = function () { return PARAMS.has('fecha') || PARAMS.has('hora'); };
  var fmtHora = null;
  function horaDe(f) {
    try { fmtHora = fmtHora || new Intl.DateTimeFormat('es-ES', { timeZone: 'Europe/Madrid', hour: '2-digit', minute: '2-digit', hour12: false }); return fmtHora.format(f); }
    catch (e) { return pad(f.getHours()) + ':' + pad(f.getMinutes()); }
  }

  /* ============ el sol (NOAA / Meeus) ============ */
  // { azimut (desde el norte, hacia el este), altura (aparente, con refracción), alturaGeometrica } en grados
  function sol(f, lat, lon) {
    var jd = f.valueOf() / 864e5 + 2440587.5, T = (jd - 2451545) / 36525;
    var L0 = (((280.46646 + T * (36000.76983 + T * 0.0003032)) % 360) + 360) % 360;
    var M = 357.52911 + T * (35999.05029 - 0.0001537 * T), Mr = M * RAD;
    var e = 0.016708634 - T * (0.000042037 + 0.0000001267 * T);
    var C = Math.sin(Mr) * (1.914602 - T * (0.004817 + 0.000014 * T)) + Math.sin(2 * Mr) * (0.019993 - 0.000101 * T) + Math.sin(3 * Mr) * 0.000289;
    var om = (125.04 - 1934.136 * T) * RAD;
    var lam = (L0 + C - 0.00569 - 0.00478 * Math.sin(om)) * RAD;
    var eps = (23 + (26 + (21.448 - T * (46.815 + T * (0.00059 - T * 0.001813))) / 60) / 60 + 0.00256 * Math.cos(om)) * RAD;
    var dec = Math.asin(Math.sin(eps) * Math.sin(lam));
    var y = Math.tan(eps / 2); y *= y;
    var L0r = L0 * RAD;
    var eqT = 4 / RAD * (y * Math.sin(2 * L0r) - 2 * e * Math.sin(Mr) + 4 * e * y * Math.sin(Mr) * Math.cos(2 * L0r) - 0.5 * y * y * Math.sin(4 * L0r) - 1.25 * e * e * Math.sin(2 * Mr));
    var minUTC = (((f.valueOf() % 864e5) + 864e5) % 864e5) / 6e4;
    var tst = (((minUTC + eqT + 4 * lon) % 1440) + 1440) % 1440;
    var ha = (tst / 4 - 180) * RAD, la = lat * RAD;
    var cosZ = lim(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(ha), -1, 1);
    var geo = 90 - Math.acos(cosZ) / RAD;
    var az = (Math.atan2(Math.sin(ha), Math.cos(ha) * Math.sin(la) - Math.tan(dec) * Math.cos(la)) / RAD + 180 + 360) % 360;
    var refr = geo > -1 ? 1.02 / Math.tan((geo + 10.3 / (geo + 5.11)) * RAD) / 60 : 0;      // Bennett, en grados
    return { azimut: az, altura: geo + refr, alturaGeometrica: geo };
  }

  /* ============ la luna (fórmulas de SunCalc, V. Agafonkin) ============ */
  var J1970 = 2440588, J2000 = 2451545, OBL = RAD * 23.4397;
  var diasJ = function (f) { return f.valueOf() / 864e5 - 0.5 + J1970 - J2000; };
  var ascRec = function (l, b) { return Math.atan2(Math.sin(l) * Math.cos(OBL) - Math.tan(b) * Math.sin(OBL), Math.cos(l)); };
  var declin = function (l, b) { return Math.asin(Math.sin(b) * Math.cos(OBL) + Math.cos(b) * Math.sin(OBL) * Math.sin(l)); };
  function luna(f, lat, lon) {
    var d = diasJ(f), phi = RAD * lat;
    var Lm = RAD * (218.316 + 13.176396 * d), M = RAD * (134.963 + 13.064993 * d), F = RAD * (93.272 + 13.22935 * d);
    var l = Lm + RAD * 6.289 * Math.sin(M), b = RAD * 5.128 * Math.sin(F), dist = 385001 - 20905 * Math.cos(M);
    var ra = ascRec(l, b), dec = declin(l, b);
    var Ms = RAD * (357.5291 + 0.98560028 * d), Ls = Ms + RAD * (1.9148 * Math.sin(Ms) + 0.02 * Math.sin(2 * Ms) + 0.0003 * Math.sin(3 * Ms)) + RAD * 102.9372 + Math.PI;
    var sra = ascRec(Ls, 0), sdec = declin(Ls, 0);
    var H = RAD * (280.16 + 360.9856235 * d) + RAD * lon - ra;
    var alt = Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H)) / RAD;
    var az = (Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(phi) - Math.tan(dec) * Math.cos(phi)) / RAD + 180 + 360) % 360;
    var fi = Math.acos(Math.sin(sdec) * Math.sin(dec) + Math.cos(sdec) * Math.cos(dec) * Math.cos(sra - ra));
    var inc = Math.atan2(149598000 * Math.sin(fi), dist - 149598000 * Math.cos(fi));
    var ang = Math.atan2(Math.cos(sdec) * Math.sin(sra - ra), Math.sin(sdec) * Math.cos(dec) - Math.cos(sdec) * Math.sin(dec) * Math.cos(sra - ra));
    return { alt: alt, az: az, luz: (1 + Math.cos(inc)) / 2, fase: 0.5 + 0.5 * inc * (ang < 0 ? -1 : 1) / Math.PI };
  }

  /* ============ el cielo según la altura del sol (colores sRGB) ============ */
  var CIELO = [            // [altura del sol, cenit, horizonte, luz del sol]
    [-18, '#03050b', '#090d1a', '#000000'],
    [-9, '#08102a', '#1d2443', '#000000'],
    [-4, '#1e2b55', '#7c5566', '#4a2a2a'],
    [0, '#365089', '#e39272', '#c8603c'],
    [4, '#5277b3', '#f1c19a', '#f0a070'],
    [12, '#6890c8', '#d8e1e8', '#fbe0c0'],
    [35, '#4a7fc0', '#cad9e6', '#fff6ea'],
  ];
  function cieloPara(alt) {
    if (alt <= CIELO[0][0]) return { cenit: CIELO[0][1], horizonte: CIELO[0][2], sol: CIELO[0][3] };
    for (var i = 1; i < CIELO.length; i++) {
      if (alt <= CIELO[i][0]) {
        var a = CIELO[i - 1], b = CIELO[i], t = (alt - a[0]) / (b[0] - a[0]);
        return { cenit: mezcla(a[1], b[1], t), horizonte: mezcla(a[2], b[2], t), sol: mezcla(a[3], b[3], t) };
      }
    }
    var u = CIELO[CIELO.length - 1]; return { cenit: u[1], horizonte: u[2], sol: u[3] };
  }
  function fraseCielo(f, lat, lon) {
    var s = sol(f, lat, lon), h = horaDe(f), ini = fechaFijada() ? 'A las ' + h : 'Ahora, ' + h;
    if (s.altura > 0.5) return ini + ': el sol está al ' + rumbo(s.azimut) + ', a ' + Math.round(s.altura) + '° sobre el horizonte.';
    if (s.altura > -6) return ini + ': el sol está justo bajo el horizonte, al ' + rumbo(s.azimut) + '.';
    var l = luna(f, lat, lon);
    return ini + ': es de noche en Saliencia' + (l.alt > 0 && l.luz > 0.05 ? '; la luna está al ' + rumbo(l.az) + ', a ' + Math.round(l.alt) + '°.' : '.');
  }

  /* ============ datos ============ */
  var cacheJSON = {};
  function json(url) {
    if (!cacheJSON[url]) cacheJSON[url] = fetch(url).then(function (r) { if (!r.ok) throw new Error(url + ' ' + r.status); return r.json(); });
    return cacheJSON[url];
  }
  // alturas: PNG RGB → metros ((R·256 + G) / 10 − 100)
  function cargarAlturas(info) {
    return fetch(URLS.img + info.archivo + URLS.ver).then(function (r) { if (!r.ok) throw new Error('alturas ' + r.status); return r.blob(); })
      .then(function (b) {
        var op = { colorSpaceConversion: 'none', premultiplyAlpha: 'none' };
        return window.createImageBitmap ? createImageBitmap(b, op).catch(function () { return createImageBitmap(b); }) : Promise.reject(new Error('sin createImageBitmap'));
      })
      .then(function (bmp) {
        var c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height;
        var g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(bmp, 0, 0);
        var d = g.getImageData(0, 0, c.width, c.height).data, n = c.width * c.height, out = new Float32Array(n);
        for (var i = 0; i < n; i++) out[i] = (d[i * 4] * 256 + d[i * 4 + 1]) / 10 - 100;
        if (bmp.close) bmp.close();
        if (c.width !== info.nx || c.height !== info.nz) throw new Error('alturas: tamaño inesperado');
        return { x0: info.x0, z0: info.z0, paso: info.paso, nx: info.nx, nz: info.nz, x1: info.x0 + info.paso * (info.nx - 1), z1: info.z0 + info.paso * (info.nz - 1), h: out };
      });
  }
  // bilineal sobre una rejilla de alturas
  function muestreador(r) {
    var w = r.nx, hh = r.nz, a = r.h, ip = 1 / r.paso;
    return function (x, z) {
      var fx = lim((x - r.x0) * ip, 0, w - 1.0001), fz = lim((z - r.z0) * ip, 0, hh - 1.0001);
      var i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * w + i;
      return (a[k] * (1 - u) + a[k + 1] * u) * (1 - v) + (a[k + w] * (1 - u) + a[k + w + 1] * u) * v;
    };
  }

  /* ============ la sombra del relieve (sin GPU) ============ */
  // ¿Le da el sol a cada celda de la rejilla `r`? Marcha hacia el sol por las alturas (pasos que crecen) y compara la
  // pendiente máxima con la altura del sol, con la penumbra del disco. Escribe 0..1 en out (nx·nz), filas j0…j1.
  function sombraRelieve(r, hFn, az, alt, out, j0, j1, hMax) {
    var dx = Math.sin(az * RAD), dz = -Math.cos(az * RAD), tanS = Math.tan(alt * RAD);
    var wd = 0.0047 * (1 + tanS * tanS), nx = r.nx;
    for (var j = j0; j < j1; j++) {
      for (var i = 0; i < nx; i++) {
        var luz = 0;
        if (alt > -1) {
          var x = r.x0 + i * r.paso, z = r.z0 + j * r.paso, y = hFn(x, z) + 1.5, t = Math.max(6, r.paso * 0.75), maxT = -10;
          while (t < 12000) {
            var a = (hFn(x + dx * t, z + dz * t) - y) / t;
            if (a > maxT) { maxT = a; if (maxT > tanS + wd) break; }
            if (y + (tanS + wd) * t > hMax) break;
            t += Math.min(t * 0.12 + r.paso * 0.5, 160);
          }
          luz = suave(-wd, wd, tanS - maxT);
        }
        out[j * nx + i] = luz;
      }
    }
  }
  // Por tandas de ~8 ms (no bloquea el scroll). Devuelve una promesa con out.
  function sombraPorTandas(r, hFn, az, alt, hMax, cancelado) {
    var out = new Float32Array(r.nx * r.nz), j = 0;
    return new Promise(function (ok, mal) {
      function tanda() {
        if (cancelado && cancelado()) return mal(new Error('cancelado'));
        var t0 = performance.now();
        while (j < r.nz && performance.now() - t0 < 8) { sombraRelieve(r, hFn, az, alt, out, j, j + 1, hMax); j++; }
        if (j < r.nz) setTimeout(tanda, 0); else ok(out);
      }
      tanda();
    });
  }

  /* ============ la ruta: interpolación por km ============ */
  function recorrido(D) {
    var R = D.ruta, n = R.length, km = new Float64Array(n);
    for (var i = 0; i < n; i++) km[i] = R[i][3];
    var kmAlto = D.tramos[0].hasta_km, total = km[n - 1];
    function idx(k) {      // búsqueda binaria: R[i].km ≤ k < R[i+1].km
      var a = 0, b = n - 1;
      if (k <= km[0]) return 0;
      if (k >= km[b]) return b - 1;
      while (b - a > 1) { var m = (a + b) >> 1; if (km[m] <= k) a = m; else b = m; }
      return a;
    }
    function en(k) {
      k = lim(k, 0, total);
      var i = idx(k), t = lim((k - km[i]) / Math.max(km[i + 1] - km[i], 1e-9), 0, 1), p = R[i], q = R[i + 1];
      return { lon: lerp(p[0], q[0], t), lat: lerp(p[1], q[1], t), cota: lerp(p[2], q[2], t), km: k, tramo: k <= kmAlto + 1e-6 ? 'carretera' : 'senda' };
    }
    // pendiente de la carretera en ±100 m (en la senda no se da: se va a pie)
    function pendiente(k) {
      if (k > kmAlto + 1e-6) return null;
      var a = lim(k - 0.1, 0, kmAlto - 0.2), b = a + 0.2;
      return (en(b).cota - en(a).cota) / 200 * 100;
    }
    var hitos = D.hitos.slice().sort(function (a, b) { return a.km - b.km; });
    function hitoEn(k) {
      var cerca = null, sig = null;
      for (var i = 0; i < hitos.length; i++) {
        var h = hitos[i], tol = h.tipo === 'lago' || h.tipo === 'alto' ? 0.15 : 0.1;
        if (Math.abs(h.km - k) <= tol && (!cerca || Math.abs(h.km - k) < Math.abs(cerca.km - k))) cerca = h;
        if (h.km > k + tol && !sig) sig = h;
      }
      return { aqui: cerca, siguiente: sig };
    }
    var lagos = {};
    (D.lagos || []).forEach(function (l) { lagos[l.nombre] = l; });
    return { en: en, pendiente: pendiente, hitoEn: hitoEn, hitos: hitos, total: total, kmAlto: kmAlto, n: n, lagos: lagos };
  }
  // la frase del punto de la ruta: «km 4,2 · 1.425 m · 9,2 % · en Carbonedo»
  function lectura(S, k) {
    var p = S.en(k), h = S.hitoEn(k), pe = S.pendiente(k), txt = 'km ' + coma(p.km) + ' · ' + miles(p.cota) + ' m';
    txt += pe === null ? ' · a pie' : ' · ' + coma(Math.max(0, pe)) + ' %';
    if (h.aqui) txt += ' · ' + (h.aqui.tipo === 'casa' || h.aqui.tipo === 'alto' || h.aqui.tipo === 'lago' ? '' : 'en ') + h.aqui.nombre;
    else if (h.siguiente) txt += ' · ' + h.siguiente.nombre + ', a ' + coma(h.siguiente.km - k) + ' km';
    return txt;
  }
  function frasesVuelta(D) {
    var v = (D.farrapona && D.farrapona.vuelta) || [];
    return { anos: v.map(function (x) { return x.ano; }), ganadores: v.map(function (x) { return x.ano + ', ' + x.ganador; }), lista: v };
  }

  /* ============ proyección: lat/lon → metros locales (x al este, z al sur) ============ */
  function proyector(o) { return function (lat, lon) { return [(lon - o.lon) * o.kx, (o.lat - lat) * o.kz]; }; }

  /* ============ plan B: el mapa a tinta y el perfil de la subida ============ */
  function planB(cont, D, E, S, opciones) {
    var P = E.plano, pr = proyector(E.origen), W = P.x1 - P.x0, H = P.z1 - P.z0;
    var compacto = !!opciones.compacto, F = D.farrapona, Sd = D.senda;
    var pts = D.ruta.map(function (q) { var c = pr(q[1], q[0]); return [c[0], c[1], q[4]]; });
    var dDe = function (filtro) { var s = '', ant = false; pts.forEach(function (q, i) { var dentro = filtro(q, i); if (dentro) s += (ant ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1); ant = dentro; }); return s; };
    var iAlto = pts.findIndex(function (q) { return q[2] === 'senda'; });
    var dCarr = dDe(function (q, i) { return q[2] === 'carretera' || i === iAlto; }), dSenda = dDe(function (q) { return q[2] === 'senda'; });
    var dTodo = dDe(function () { return true; });
    var lagos = E.lagos.map(function (l, i) {
      var seco = /^#/.test(l.color) && hexA(l.color).reduce(function (a, b) { return a + b; }, 0) > 300;       // casi seco en la ortofoto
      return '<path class="lugar__lago' + (seco ? ' lugar__lago--seco' : '') + '" style="--lago:' + l.color + '" d="' + l.contorno.map(function (q, k) { return (k ? 'L' : 'M') + q[0] + ' ' + q[1]; }).join('') + 'Z"/>';
    }).join('');
    // el perfil: km en x, cota en y (exagerada; se dice en el pie)
    var cMin = 1000, cMax = 1800, PW = 1000, PH = 240, ex = (PW / (S.total * 1000)) / (PH / (cMax - cMin));
    var px = function (k) { return k / S.total * PW; }, py = function (c) { return PH - (c - cMin) / (cMax - cMin) * PH; };
    var perfilD = D.ruta.map(function (q, i) { return (i ? 'L' : 'M') + px(q[3]).toFixed(1) + ' ' + py(q[2]).toFixed(1); }).join('');
    // la subida por kilómetros, como en los perfiles de La Vuelta: cada km, su bloque y su pendiente
    var bloques = F.porKm.map(function (b) {
      var d = 'M' + px(b.desde).toFixed(1) + ' ' + PH, n = 0;
      for (var k = b.desde; k <= b.hasta + 1e-9; k = Math.min(b.hasta, k + 0.05)) { d += 'L' + px(k).toFixed(1) + ' ' + py(S.en(k).cota).toFixed(1); if (k >= b.hasta || ++n > 40) break; }
      d += 'L' + px(b.hasta).toFixed(1) + ' ' + PH + 'Z';
      var nivel = b.pendiente >= 9 ? 3 : b.pendiente >= 7.5 ? 2 : 1, xm = px((b.desde + b.hasta) / 2);
      return '<path class="lugar__km-bloque lugar__km-bloque--' + nivel + '" d="' + d + '"/>' +
        (b.hasta - b.desde > 0.45 ? '<text class="lugar__km-pend" x="' + xm.toFixed(1) + '" y="' + (PH - 10) + '">' + coma(b.pendiente) + '%</text>' : '');
    }).join('');
    var sendaArea = 'M' + px(S.kmAlto).toFixed(1) + ' ' + PH + D.ruta.filter(function (q) { return q[4] === 'senda'; }).map(function (q) { return 'L' + px(q[3]).toFixed(1) + ' ' + py(q[2]).toFixed(1); }).join('') + 'L' + PW + ' ' + PH + 'Z';
    var ticks = '';
    for (var k = 0; k <= Math.floor(S.total); k++) ticks += '<g transform="translate(' + px(k).toFixed(1) + ' 0)"><line y1="' + PH + '" y2="' + (PH + 8) + '"/><text y="' + (PH + 26) + '">' + k + '</text></g>';
    var cotas = '';
    for (var c = 1100; c <= 1700; c += 200) cotas += '<g class="lugar__perfil-cota"><line x1="0" x2="' + PW + '" y1="' + py(c).toFixed(1) + '" y2="' + py(c).toFixed(1) + '"/><text x="-8" y="' + (py(c) + 6).toFixed(1) + '">' + miles(c) + '</text></g>';
    var principales = S.hitos.filter(function (h) { return h.tipo === 'casa' || h.tipo === 'alto' || h.tipo === 'lago'; });
    var hitosPerfil = principales.map(function (h) {
      return '<g class="lugar__perfil-hito lugar__perfil-hito--' + h.tipo + '" transform="translate(' + px(h.km).toFixed(1) + ' ' + py(h.cota).toFixed(1) + ')"><circle r="5"/></g>';
    }).join('');
    var marcas = S.hitos.map(function (h) {
      var q = pr(h.lat, h.lon), casa = h.tipo === 'casa', grande = casa || h.tipo === 'alto' || h.tipo === 'lago';
      var nombre = h.tipo === 'lago' ? h.corto : h.nombre;
      return '<g class="lugar__marca lugar__marca--' + h.tipo + '" data-km="' + h.km + '" data-tipo="' + h.tipo + '" transform="translate(' + q[0].toFixed(1) + ' ' + q[1].toFixed(1) + ')">' +
        (casa ? '<rect x="-38" y="-38" width="76" height="76" transform="rotate(45)"/>' : h.tipo === 'alto' ? '<path d="M0 -62 L56 40 L-56 40 Z"/>' : '<circle r="' + (grande ? 34 : 24) + '"/>') +
        (compacto && !grande ? '' : '<text class="lugar__marca-txt">' + esc(nombre) + '</text>') + '</g>';
    }).join('');
    var listaH = S.hitos.map(function (h) {
      return '<li><button type="button" class="lugar__hito-btn" data-km="' + h.km + '"><span class="lugar__hito-km">' + coma(h.km) + '</span>' +
        '<span class="lugar__hito-nom">' + esc(h.nombre) + '</span><span class="lugar__hito-cota">' + miles(h.tipo === 'lago' && h.cotaAgua ? h.cotaAgua : h.cota) + ' m</span></button></li>';
    }).join('');
    var V = frasesVuelta(D);
    var html =
      '<div class="lugar__plano' + (compacto ? ' lugar__plano--compacto' : '') + '">' +
        (compacto ? '' :
        '<dl class="lugar__cifras">' +
          '<div><dt>De casa al alto</dt><dd>' + coma(F.km) + '<small> km</small></dd></div>' +
          '<div><dt>Se sube</dt><dd>+' + F.desnivel + '<small> m</small></dd></div>' +
          '<div><dt>Pendiente media</dt><dd>' + coma(F.pendiente_media) + '<small> %</small></dd></div>' +
          '<div><dt>El km más duro</dt><dd>' + coma(F.pendiente_max) + '<small> %</small></dd></div>' +
          '<div><dt>A pie, a los cuatro lagos</dt><dd>' + coma(Sd.km) + '<small> km</small></dd></div>' +
          '<div><dt>Andando, solo ida</dt><dd>' + duracion(Sd.minutos).replace(/ (h|min)/g, '<small> $1</small>') + '</dd></div>' +
        '</dl>') +
        '<figure class="lugar__mapa" style="aspect-ratio:' + W + ' / ' + H + '">' +
          '<div class="lugar__capa lugar__capa--sombra" style="-webkit-mask-image:url(' + URLS.img + P.sombra + URLS.ver + ');mask-image:url(' + URLS.img + P.sombra + URLS.ver + ')"></div>' +
          '<canvas class="lugar__capa lugar__capa--ahora" aria-hidden="true"></canvas>' +
          '<div class="lugar__capa lugar__capa--curvas" style="-webkit-mask-image:url(' + URLS.img + P.curvas + URLS.ver + ');mask-image:url(' + URLS.img + P.curvas + URLS.ver + ')"></div>' +
          '<svg class="lugar__svg" viewBox="' + P.x0 + ' ' + P.z0 + ' ' + W + ' ' + H + '" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Mapa de la casa en Saliencia al Alto de La Farrapona por la carretera y, a pie, a los cuatro lagos de Saliencia, con las curvas de nivel">' +
            lagos +
            '<path class="lugar__carretera" d="' + dCarr + '"/>' +
            '<path class="lugar__senda" d="' + dSenda + '"/>' +
            '<path class="lugar__hecho" d="' + dTodo + '" pathLength="1000" stroke-dasharray="0 1000"/>' +
            marcas +
            '<g class="lugar__cursor"><circle r="70"/><circle r="26"/></g>' +
            '<g class="lugar__norte" transform="translate(' + (P.x1 - 360) + ' ' + (P.z0 + 420) + ')"><path d="M0 -220 L70 120 L0 60 L-70 120 Z"/><text y="-260">N</text></g>' +
            '<g class="lugar__escala" transform="translate(' + (P.x0 + 300) + ' ' + (P.z1 - 260) + ')"><path d="M0 0 H1000 M0 -40 V40 M500 -24 V24 M1000 -40 V40"/><text x="500" y="-80">1 km</text></g>' +
          '</svg>' +
          '<figcaption class="lugar__leyenda"><span class="lugar__ahora-txt"></span></figcaption>' +
        '</figure>' +
        '<div class="lugar__perfil">' +
          '<svg viewBox="-56 -24 ' + (PW + 76) + ' ' + (PH + 56) + '" role="img" aria-label="Perfil: la carretera sube de ' + miles(F.cotaSalida) + ' a ' + miles(F.cota) + ' metros en ' + coma(F.km) + ' kilómetros, al ' + coma(F.pendiente_media) + ' % de media; luego, a pie, ' + coma(Sd.km) + ' kilómetros por los cuatro lagos">' +
            cotas +
            bloques +
            '<path class="lugar__perfil-senda" d="' + sendaArea + '"/>' +
            '<path class="lugar__perfil-linea" d="' + perfilD + '"/>' + hitosPerfil +
            '<text class="lugar__perfil-tramo" x="' + px(S.kmAlto / 2).toFixed(1) + '" y="-6">En coche o en bici</text>' +
            '<text class="lugar__perfil-tramo" x="' + px((S.kmAlto + S.total) / 2).toFixed(1) + '" y="-6">A pie</text>' +
            '<g class="lugar__perfil-eje">' + ticks + '</g>' +
            '<line class="lugar__perfil-cursor" y1="-10" y2="' + PH + '"/>' +
          '</svg>' +
          (compacto || !V.lista.length ? '' : '<p class="lugar__vuelta">Meta de La Vuelta en lo alto: ' + V.lista.map(function (x) { return '<a href="' + esc(x.url) + '" rel="noopener" target="_blank">' + x.ano + '</a> (' + esc(x.ganador) + ')'; }).join(', ').replace(/, ([^,]*)$/, ' y $1') + '.</p>') +
        '</div>' +
        '<div class="lugar__regla-fila">' +
          '<label class="lugar__regla-et" for="lugar-regla-' + opciones.uid + '">Recorre la ruta</label>' +
          '<input class="lugar__regla" id="lugar-regla-' + opciones.uid + '" type="range" min="0" max="' + Math.round(S.total * 100) + '" step="1" value="0" aria-describedby="lugar-lectura-' + opciones.uid + '">' +
          '<output class="lugar__lectura" id="lugar-lectura-' + opciones.uid + '" aria-live="polite"></output>' +
        '</div>' +
        (compacto ? '' :
        '<ol class="lugar__lista">' + listaH + '</ol>' +
        '<p class="lugar__nota">Curvas de nivel cada ' + P.equidistancia + ' m; el perfil exagera la altura ×' + Math.round(ex) + '. La pendiente de cada kilómetro, medida sobre el relieve del IGN. ' +
          'A pie, por el PR-AS 15, en el orden en que se pasan los lagos; tiempo por el método MIDE, sin paradas; se vuelve por el mismo camino.</p>') +
      '</div>';
    cont.insertAdjacentHTML('beforeend', html);
    var raiz = cont.lastElementChild;
    var regla = raiz.querySelector('.lugar__regla'), out = raiz.querySelector('.lugar__lectura');
    var cursor = raiz.querySelector('.lugar__cursor'), hecho = raiz.querySelector('.lugar__hecho'), pc = raiz.querySelector('.lugar__perfil-cursor');
    // longitud a lo largo del trazo (en el plano) de cada km, para el trazo hecho
    var acum = [0]; for (var i = 1; i < pts.length; i++) acum.push(acum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    var kms = D.ruta.map(function (q) { return q[3]; });
    function fraccion(k) {
      var a = 0, b = kms.length - 1; if (k <= 0) return 0; if (k >= kms[b]) return 1;
      while (b - a > 1) { var m = (a + b) >> 1; if (kms[m] <= k) a = m; else b = m; }
      return lerp(acum[a], acum[b], (k - kms[a]) / Math.max(1e-9, kms[b] - kms[a])) / acum[acum.length - 1];
    }
    function poner(k) {
      k = lim(k, 0, S.total);
      var p = S.en(k), q = pr(p.lat, p.lon);
      cursor.setAttribute('transform', 'translate(' + q[0].toFixed(1) + ' ' + q[1].toFixed(1) + ')');
      hecho.setAttribute('stroke-dasharray', (fraccion(k) * 1000).toFixed(1) + ' 1000');
      pc.setAttribute('x1', px(k).toFixed(1)); pc.setAttribute('x2', px(k).toFixed(1));
      out.textContent = lectura(S, k);
      regla.setAttribute('aria-valuetext', out.textContent);
      if (+regla.value !== Math.round(k * 100)) regla.value = Math.round(k * 100);
      raiz.querySelectorAll('.lugar__marca').forEach(function (m) { m.classList.toggle('es-cerca', Math.abs(+m.dataset.km - k) <= 0.12); });
    }
    regla.addEventListener('input', function () { poner(regla.value / 100); });
    raiz.addEventListener('click', function (e) {
      var b = e.target.closest('[data-km]');
      if (b && raiz.contains(b) && (b.classList.contains('lugar__hito-btn') || b.classList.contains('lugar__marca'))) poner(+b.dataset.km);
    });
    var perf = raiz.querySelector('.lugar__perfil svg');
    function desdePerfil(e) { var r = perf.getBoundingClientRect(); var x = (e.clientX - r.left) / r.width * (PW + 76) - 56; poner(x / PW * S.total); }
    perf.addEventListener('pointerdown', function (e) { if (e.target.closest('a')) return; perf.setPointerCapture(e.pointerId); desdePerfil(e); });
    perf.addEventListener('pointermove', function (e) { if (e.buttons) desdePerfil(e); });
    poner(0);

    // los rótulos del mapa, sin pisarse: por importancia; cada uno prueba cuatro sitios y si no cabe se queda sin rótulo
    var prioridad = { casa: 0, alto: 0, lago: 1, aparcamiento: 3, mirador: 3, panel: 4, paraje: 2, pueblo: 2 };
    var todas = Array.prototype.slice.call(raiz.querySelectorAll('.lugar__marca'));
    function colocarRotulos() {
      var puestos = [];
      var orden = todas.map(function (g, i) { return { g: g, h: S.hitos[i] }; }).filter(function (o) { return o.g.querySelector('text'); })
        .sort(function (a, b) { return ((prioridad[a.h.tipo] || 5) - (prioridad[b.h.tipo] || 5)) || (a.h.km - b.h.km); });
      orden.forEach(function (o) {
        var t = o.g.querySelector('text'); t.style.display = ''; t.setAttribute('x', 0); t.setAttribute('y', 0);
        var cs = getComputedStyle(t); if (cs.display === 'none') return;
        var b = t.getBBox(), m = o.g.transform.baseVal.consolidate(), cx = m ? m.matrix.e : 0, cz = m ? m.matrix.f : 0, r = 90 * (parseFloat(cs.fontSize) / 110);
        var cand = [[r, -r * 0.35], [r, b.height * 0.75 + r * 0.35], [-b.width - r, -r * 0.35], [-b.width - r, b.height * 0.75 + r * 0.35]];
        for (var k = 0; k < cand.length; k++) {
          var x0 = cx + cand[k][0] + b.x, y0 = cz + cand[k][1] + b.y, caja = [x0 - 20, y0 - 10, x0 + b.width + 20, y0 + b.height + 10];
          var dentro = caja[0] > P.x0 && caja[2] < P.x1 && caja[1] > P.z0 && caja[3] < P.z1;
          var choca = puestos.some(function (q) { return !(caja[2] < q[0] || caja[0] > q[2] || caja[3] < q[1] || caja[1] > q[3]); });
          if (dentro && !choca) { t.setAttribute('x', cand[k][0].toFixed(0)); t.setAttribute('y', cand[k][1].toFixed(0)); puestos.push(caja); return; }
        }
        t.style.display = 'none';
      });
    }
    var roMapa = null;
    try { colocarRotulos(); } catch (e) { /* sin getBBox: quedan donde están */ }
    if (window.ResizeObserver) { var anchoAnt = 0; roMapa = new ResizeObserver(function (en) { var w = Math.round(en[0].contentRect.width); if (w !== anchoAnt) { anchoAnt = w; try { colocarRotulos(); } catch (e) { /* idem */ } } }); roMapa.observe(raiz.querySelector('.lugar__mapa')); }

    // la sombra que hace ahora el relieve, sobre el mapa (con las alturas a 40 m)
    var lienzo = raiz.querySelector('.lugar__capa--ahora'), txt = raiz.querySelector('.lugar__ahora-txt'), vivo = true, ultimo = '';
    var LAT = D.casa.lat, LON = D.casa.lon;
    function pintarAhora() {
      var f = ahora(), s = sol(f, LAT, LON), clave = Math.round(s.azimut * 4) + '/' + Math.round(s.altura * 4);
      txt.textContent = fraseCielo(f, LAT, LON) + (s.altura > 0.5 ? ' Lo oscuro del mapa es la sombra que echan ahora las montañas.' : '');
      if (clave === ultimo) return; ultimo = clave;
      if (s.altura <= -4) { lienzo.classList.add('es-noche'); lienzo.classList.remove('es-dia'); return; }
      lienzo.classList.remove('es-noche');
      cargarAlturas(E.alturas.valle40).then(function (r) {
        var hFn = muestreador(r), hMax = E.alturas.valle40.max;
        return sombraPorTandas(r, hFn, s.azimut, s.altura, hMax, function () { return !vivo; }).then(function (sh) {
          if (!vivo) return;
          var i0 = (P.x0 - r.x0) / r.paso, j0 = (P.z0 - r.z0) / r.paso, cw = Math.round(W / r.paso), ch = Math.round(H / r.paso);
          lienzo.width = cw; lienzo.height = ch;
          var g = lienzo.getContext('2d'), img = g.createImageData(cw, ch);
          for (var j = 0; j < ch; j++) for (var i = 0; i < cw; i++) {
            var ii = lim(Math.round(i0 + i), 0, r.nx - 1), jj = lim(Math.round(j0 + j), 0, r.nz - 1), v = sh[jj * r.nx + ii], k4 = (j * cw + i) * 4;
            img.data[k4] = img.data[k4 + 1] = img.data[k4 + 2] = 0; img.data[k4 + 3] = Math.round((1 - v) * 255);
          }
          g.putImageData(img, 0, 0);
          lienzo.classList.add('es-dia');
        });
      }).catch(function () { /* sin alturas: queda el sombreado fijo */ });
    }
    pintarAhora();
    var reloj = setInterval(pintarAhora, 60000);
    return {
      el: raiz, poner: poner,
      destruir: function () { vivo = false; clearInterval(reloj); if (roMapa) roMapa.disconnect(); if (raiz.parentNode) raiz.parentNode.removeChild(raiz); },
    };
  }

  /* ============ montar ============ */
  var uidN = 0;
  function montar(el, opciones) {
    opciones = opciones || {};
    var original = el.innerHTML, clasesOriginales = el.className;
    var uid = ++uidN;
    var reduce = opciones.movimiento === false || matchMedia('(prefers-reduced-motion: reduce)').matches;
    var sobria = opciones.densidad === 'sobria';
    var movil = matchMedia('(max-width: 820px)').matches || matchMedia('(pointer: coarse)').matches;
    var ahorro = !!(navigator.connection && navigator.connection.saveData);
    var forzar3d = PARAMS.get('lugar') === '3d';
    var automatizado = !!navigator.webdriver && !forzar3d;                         // Playwright: nunca pinta el 3D
    var ligera = PARAMS.has('ligera');
    var sinWebgl = opciones.webgl === false || PARAMS.has('sin-webgl');
    if (!sinWebgl && !forzar3d) { try { var cv0 = document.createElement('canvas'); sinWebgl = !cv0.getContext('webgl2'); } catch (e) { sinWebgl = true; } }
    var puede3d = !reduce && !sobria && !sinWebgl && !automatizado;
    var conBoton = puede3d && (movil || ahorro);
    var vivo = true, modo = 'cargando', escena3d = null, plano = null, D = null, E = null, CASA = null, S = null;
    var raiz = document.createElement('div');
    raiz.className = 'lugar-mod';
    el.innerHTML = ''; el.appendChild(raiz); el.classList.add('lugar-montado');

    var estado = { modo: modo, km: 0, hito: null, cargado: false, calidad: null, motivo: puede3d ? (conBoton ? 'boton' : '3d') : (reduce ? 'movimiento-reducido' : sobria ? 'sobria' : sinWebgl ? 'sin-webgl' : 'automatizado') };

    function creditos(texto) { var p = document.createElement('p'); p.className = 'lugar__creditos'; p.textContent = texto; return p; }
    function ponerPlano() {
      modo = 'plano'; estado.modo = modo;
      raiz.className = 'lugar-mod lugar-mod--plano';
      raiz.innerHTML = '';
      plano = planB(raiz, D, E, S, { uid: uid });
      if (puede3d && escena3d !== false) {          // si el 3D ya falló una vez, no se ofrece otra
        var b = document.createElement('button'); b.type = 'button'; b.className = 'lugar__boton3d';
        b.innerHTML = '<span>Ver el recorrido en 3D</span><small>Descarga unos ' + (movil || ligera || ahorro ? '1,5' : '5') + ' MB</small>';
        b.addEventListener('click', function () { ver3d(); });
        raiz.insertBefore(b, raiz.firstChild);
      }
      raiz.appendChild(creditos(E.creditos));
    }
    function quitarPlano() { if (plano) { plano.destruir(); plano = null; } }

    function ver3d() {
      if (!puede3d || !vivo || modo === '3d' || modo === 'cargando3d') return Promise.resolve(false);
      quitarPlano();
      modo = 'cargando3d'; estado.modo = modo;
      raiz.className = 'lugar-mod lugar-mod--3d';
      raiz.innerHTML =
        '<div class="lugar__pista">' +
          '<div class="lugar__escenario">' +
            '<canvas class="lugar__lienzo" aria-hidden="true"></canvas>' +
            '<div class="lugar__rotulos" aria-hidden="true"></div>' +
            '<div class="lugar__espera"></div>' +
            '<div class="lugar__panel">' +
              '<p class="lugar__km"><span class="lugar__km-n">0,0</span><span class="lugar__km-de"> km de ' + coma(S.total) + '</span></p>' +
              '<p class="lugar__cota"><span class="lugar__cota-n">' + miles(D.casa.cota) + '</span> m<span class="lugar__pend"></span></p>' +
              '<p class="lugar__donde" aria-live="polite"></p>' +
            '</div>' +
            '<div class="lugar__barra"></div>' +
            '<div class="lugar__acciones">' +
              '<button type="button" class="lugar__accion lugar__saltar">Saltar el recorrido</button>' +
              '<button type="button" class="lugar__accion lugar__verplano">Ver el mapa</button>' +
            '</div>' +
            '<p class="lugar__cielo"></p>' +
          '</div>' +
        '</div>';
      raiz.appendChild(creditos(E.creditos));
      var espera = raiz.querySelector('.lugar__espera');
      var planoEspera = planB(espera, D, E, S, { uid: uid + '-e', compacto: true });
      var saltar = raiz.querySelector('.lugar__saltar');
      saltar.addEventListener('click', function () {
        var pista = raiz.querySelector('.lugar__pista'), r = pista.getBoundingClientRect();
        window.scrollTo({ top: window.scrollY + r.bottom - 40, behavior: 'auto' });
        var sig = el.closest('section'); sig = sig && sig.nextElementSibling;
        var f = sig && sig.querySelector('a, button, [tabindex], h2, h3');
        if (f) { if (!f.hasAttribute('tabindex') && !/^(A|BUTTON)$/.test(f.tagName)) f.setAttribute('tabindex', '-1'); f.focus({ preventScroll: true }); }
      });
      raiz.querySelector('.lugar__verplano').addEventListener('click', function () { verPlano(); });
      return import(URLS.three).then(function (THREE) {
        if (!vivo || modo !== 'cargando3d') return false;
        return crearEscena(THREE, {
          raiz: raiz, D: D, E: E, CASA: CASA, S: S,
          ligera: ligera || movil || ahorro, movil: movil, movimiento: !reduce,
          fps: PARAMS.has('fps'),
          alPerder: function () { escena3d = false; verPlano(); },
          alEstado: function (e) { estado.km = e.km; estado.hito = e.hito; estado.calidad = e.calidad; estado.cargado = e.cargado; },
        }).then(function (sc) {
          if (!vivo || modo !== 'cargando3d') { sc.destruir(); return false; }
          escena3d = sc; modo = '3d'; estado.modo = modo; estado.cargado = true;
          planoEspera.destruir(); espera.remove();
          raiz.classList.add('lugar-mod--listo');
          return true;
        });
      }).catch(function (err) {
        if (window.console) console.warn('[lugar] el 3D no se pudo cargar; queda el mapa.', err);
        escena3d = false; if (vivo) verPlano();
        return false;
      });
    }
    function verPlano() {
      var venia3d = modo === '3d' || modo === 'cargando3d';
      if (escena3d && escena3d.destruir) escena3d.destruir();
      if (escena3d) escena3d = null;
      if (D) ponerPlano();
      if (venia3d && raiz.getBoundingClientRect().top < 0) raiz.scrollIntoView({ block: 'start' });
    }
    function irA(km) {
      km = lim(+km || 0, 0, S ? S.total : 0);
      if (modo === '3d' && escena3d && escena3d.irA) escena3d.irA(km);
      else if (plano) plano.poner(km);
    }

    var listo = Promise.all([json(URLS.ruta), json(URLS.escena), json(URLS.casa)]).then(function (r) {
      if (!vivo) return;
      D = r[0]; E = r[1]; CASA = r[2]; S = recorrido(D);
      if (puede3d && !conBoton) return ver3d();
      ponerPlano();
    }).catch(function (err) {
      if (window.console) console.warn('[lugar] sin datos de la ruta; queda el respaldo.', err);
      if (vivo) { raiz.remove(); el.innerHTML = original; el.className = clasesOriginales; }
      estado.modo = 'respaldo';
    });

    return {
      listo: listo,
      destruir: function () {
        vivo = false;
        if (escena3d && escena3d.destruir) escena3d.destruir();
        quitarPlano();
        el.innerHTML = original; el.className = clasesOriginales;
      },
      estado: function () {
        var e = Object.assign({}, estado, { modo: modo });
        if (modo === '3d' && escena3d && escena3d.estado) e.t3 = escena3d.estado();
        return e;
      },
      ver3d: ver3d, verPlano: verPlano, irA: irA,
    };
  }

  /* ==================================================================
     LA ESCENA 3D (solo corre con THREE ya cargado)
     ================================================================== */
  function crearEscena(THREE, o) {
    var D = o.D, E = o.E, CASA = o.CASA, S = o.S;
    var raiz = o.raiz;
    var escenario = raiz.querySelector('.lugar__escenario');
    var pista = raiz.querySelector('.lugar__pista');
    var lienzo = raiz.querySelector('.lugar__lienzo');
    var capaRotulos = raiz.querySelector('.lugar__rotulos');
    var elKm = raiz.querySelector('.lugar__km-n'), elCota = raiz.querySelector('.lugar__cota-n'), elPend = raiz.querySelector('.lugar__pend'), elDonde = raiz.querySelector('.lugar__donde');
    var elCielo = raiz.querySelector('.lugar__cielo'), elBarra = raiz.querySelector('.lugar__barra');
    var pr = proyector(E.origen);
    var LAT = D.casa.lat, LON = D.casa.lon;
    var ligera = !!o.ligera;
    var vivo = true;
    var tirar = [];
    var css = getComputedStyle(raiz);
    var leeVar = function (n, def) { var v = css.getPropertyValue(n).trim(); return /^#[0-9a-f]{6}$/i.test(v) ? v : (/^#[0-9a-f]{3}$/i.test(v) ? '#' + v.slice(1).split('').map(function (c) { return c + c; }).join('') : def); };
    var ACENTO = leeVar('--acento', '#a9b7ff');
    var TINTA = leeVar('--texto', '#eef0f8');
    var V = frasesVuelta(D);

    /* ---------- renderizador ---------- */
    var renderer = new THREE.WebGLRenderer({ canvas: lienzo, antialias: !ligera, powerPreference: 'high-performance', alpha: false });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setClearColor('#0c1230');
    var maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    var escena = new THREE.Scene();
    var camara = new THREE.PerspectiveCamera(50, 16 / 9, 1.5, 120000);
    escena.fog = new THREE.Fog('#c8d4de', 7000, 42000);
    var NIVELES = [{ dpr: 0.7 }, { dpr: 0.85 }, { dpr: 1 }, { dpr: 1.5 }];
    var calidad = ligera ? 1 : 3;
    var dprDe = function () { return Math.min(window.devicePixelRatio || 1, NIVELES[calidad].dpr); };

    /* ---------- alturas ---------- */
    var rMalla = null, r40 = null, rPueblo = null, rLejos = null, hMalla = null, hPueblo = null;
    var PB = E.alturas.pueblo;
    var pueblo = { x0: PB.x0, z0: PB.z0, x1: PB.x0 + PB.paso * (PB.nx - 1), z1: PB.z0 + PB.paso * (PB.nz - 1) };
    // superficie EXACTA de una rejilla triangulada como la malla (diagonal de (i+1, j) a (i, j+1))
    function superficie(r) {
      var w = r.nx, a = r.h, ip = 1 / r.paso;
      return function (x, z) {
        var fx = lim((x - r.x0) * ip, 0, r.nx - 1.0001), fz = lim((z - r.z0) * ip, 0, r.nz - 1.0001);
        var i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * w + i;
        var A = a[k], B = a[k + 1], C = a[k + w], Dd = a[k + w + 1];
        return u + v <= 1 ? A + (B - A) * u + (C - A) * v : Dd + (C - Dd) * (1 - u) + (B - Dd) * (1 - v);
      };
    }
    var BANDA = 20;
    function hAt(x, z) {
      if (hPueblo && x > pueblo.x0 && x < pueblo.x1 && z > pueblo.z0 && z < pueblo.z1) return hPueblo(x, z);
      return hMalla ? hMalla(x, z) : 0;
    }

    /* ---------- texturas ---------- */
    var cargador = new THREE.TextureLoader();
    function textura(nombre) {
      return new Promise(function (ok, mal) {
        cargador.load(URLS.img + nombre + URLS.ver, function (t) {
          t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
          tirar.push(t); ok(t);
        }, undefined, mal);
      });
    }
    function lienzoTex(ancho, alto, pintar, repetir) {
      var c = document.createElement('canvas'); c.width = ancho; c.height = alto;
      pintar(c.getContext('2d'), ancho, alto);
      var t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso;
      if (repetir) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
      tirar.push(t); return t;
    }
    function azar(s) { s = s >>> 0 || 1; return function () { return (s = (s * 16807) % 2147483647) / 2147483647; }; }

    /* ---------- el sol, la luz y el cielo ---------- */
    var solAhora = null, cieloAhora = null, lunaAhora = null;
    var DIR_SOL = new THREE.Vector3(), DIR_LUNA = new THREE.Vector3();
    var dirDe = function (az, alt, v) { return v.set(Math.sin(az * RAD) * Math.cos(alt * RAD), Math.sin(alt * RAD), -Math.cos(az * RAD) * Math.cos(alt * RAD)); };
    function calcularCielo() {
      var f = ahora();
      solAhora = sol(f, LAT, LON); lunaAhora = luna(f, LAT, LON); cieloAhora = cieloPara(solAhora.altura);
      dirDe(solAhora.azimut, solAhora.altura, DIR_SOL); dirDe(lunaAhora.az, lunaAhora.alt, DIR_LUNA);
      elCielo.textContent = fraseCielo(f, LAT, LON);
    }
    calcularCielo();
    function luces() {
      var alt = solAhora.altura, dia = suave(-8, 6, alt);
      var cAmb = new THREE.Color(cieloAhora.cenit).lerp(new THREE.Color('#ffffff'), 0.55);
      var amb = lerp(0.07, 0.46, dia);
      var cSol = new THREE.Color(cieloAhora.sol);
      var fuerzaSol = 0.9 * suave(-1.5, 4, alt);
      var noche = 1 - suave(-10, -3, alt);
      var fuerzaLuna = noche * (lunaAhora.alt > 0 ? 0.16 * lunaAhora.luz : 0);
      return { cAmb: cAmb, amb: amb, cSol: cSol, fuerzaSol: fuerzaSol, cLuna: new THREE.Color('#9fb3d8'), fuerzaLuna: fuerzaLuna, dia: dia, noche: noche };
    }

    /* ---------- geometría del relieve ---------- */
    var grupoRelieve = new THREE.Group(); escena.add(grupoRelieve);
    var teselas = [];
    var baseTex = null;
    function malla(r, i0, i1, j0, j1, bajarDentro) {
      var nx = i1 - i0 + 1, nz = j1 - j0 + 1, pos = new Float32Array(nx * nz * 3), uv = new Float32Array(nx * nz * 2);
      var x0 = r.x0 + i0 * r.paso, z0 = r.z0 + j0 * r.paso, W = (i1 - i0) * r.paso, H = (j1 - j0) * r.paso;
      var k = 0, q = 0;
      for (var j = j0; j <= j1; j++) for (var i = i0; i <= i1; i++) {
        var x = r.x0 + i * r.paso, z = r.z0 + j * r.paso, y = r.h[j * r.nx + i];
        if (bajarDentro) y -= bajarDentro(x, z);
        pos[k++] = x; pos[k++] = y; pos[k++] = z;
        uv[q++] = (x - x0) / W; uv[q++] = 1 - (z - z0) / H;
      }
      var idx = new (nx * nz > 65535 ? Uint32Array : Uint16Array)((nx - 1) * (nz - 1) * 6); k = 0;
      for (var jj = 0; jj < nz - 1; jj++) for (var ii = 0; ii < nx - 1; ii++) {
        var a = jj * nx + ii, b = a + 1, c = a + nx, d = c + 1;
        idx[k++] = a; idx[k++] = c; idx[k++] = b; idx[k++] = b; idx[k++] = c; idx[k++] = d;
      }
      var g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(nx * nz * 3).fill(1), 3));
      g.setIndex(new THREE.BufferAttribute(idx, 1));
      g.computeBoundingSphere(); g.computeBoundingBox();
      return { g: g, x0: x0, z0: z0, x1: x0 + W, z1: z0 + H };
    }
    var hundir = function (x, z) { return (x > pueblo.x0 + BANDA && x < pueblo.x1 - BANDA && z > pueblo.z0 + BANDA && z < pueblo.z1 - BANDA ? 8 : 0); };
    var falda = null, matFalda = new THREE.MeshBasicMaterial({ color: '#4e5a48', side: THREE.DoubleSide }); tirar.push(matFalda);
    function construirValle(r) {
      teselas.forEach(function (t) { grupoRelieve.remove(t.mesh); t.mesh.geometry.dispose(); t.mesh.material.dispose(); });
      teselas.length = 0;
      var B = E.orto.base, BW = B.x1 - B.x0, BH = B.z1 - B.z0, paso1km = Math.round(1000 / r.paso);
      for (var j = 0; j * paso1km < r.nz - 1; j++) for (var i = 0; i * paso1km < r.nx - 1; i++) {
        var i0 = i * paso1km, j0 = j * paso1km, i1 = Math.min(i0 + paso1km, r.nx - 1), j1 = Math.min(j0 + paso1km, r.nz - 1);
        var m = malla(r, i0, i1, j0, j1, hundir);
        var tex = baseTex.clone(); tirar.push(tex);
        tex.repeat.set((m.x1 - m.x0) / BW, (m.z1 - m.z0) / BH);
        tex.offset.set((m.x0 - B.x0) / BW, 1 - (m.z0 - B.z0 + (m.z1 - m.z0)) / BH);
        var mat = new THREE.MeshBasicMaterial({ map: tex, vertexColors: true });
        var mesh = new THREE.Mesh(m.g, mat); mesh.matrixAutoUpdate = false;
        grupoRelieve.add(mesh);
        var bloque = (E.orto.bloques || []).find(function (b) { return Math.abs(b.x0 - m.x0) < 1 && Math.abs(b.z0 - m.z0) < 1; }) || null;
        teselas.push({ mesh: mesh, x0: m.x0, x1: m.x1, z0: m.z0, z1: m.z1, cx: (m.x0 + m.x1) / 2, cz: (m.z0 + m.z1) / 2, bloque: bloque, tex: tex, detalle: null, pidiendo: false });
      }
      // la falda tapa la costura del borde con el anillo lejano
      var borde = [], x0 = r.x0, z0 = r.z0, x1 = r.x0 + (r.nx - 1) * r.paso, z1 = r.z0 + (r.nz - 1) * r.paso, n;
      for (n = 0; n < r.nx; n++) borde.push([x0 + n * r.paso, z0]);
      for (n = 1; n < r.nz; n++) borde.push([x1, z0 + n * r.paso]);
      for (n = r.nx - 2; n >= 0; n--) borde.push([x0 + n * r.paso, z1]);
      for (n = r.nz - 2; n >= 0; n--) borde.push([x0, z0 + n * r.paso]);
      var fp = new Float32Array(borde.length * 6);
      borde.forEach(function (p, k) { var y = hMalla(p[0], p[1]); fp.set([p[0], y, p[1], p[0], y - 160, p[1]], k * 6); });
      var fi = [];
      for (n = 0; n < borde.length - 1; n++) { var a = n * 2; fi.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
      var fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(fp, 3)); fg.setIndex(fi);
      if (falda) { grupoRelieve.remove(falda); falda.geometry.dispose(); }
      falda = new THREE.Mesh(fg, matFalda); grupoRelieve.add(falda);
    }

    /* ---------- materiales dibujados (los de la casa y el pueblo) ---------- */
    function texPiedra(semilla) {           // sillarejo gris de la planta baja (fotos)
      return lienzoTex(256, 256, function (g, L) {
        var r = azar(semilla);
        g.fillStyle = '#8d8d88'; g.fillRect(0, 0, L, L);
        for (var y = 0; y < L; y += 22 + r() * 8) {
          for (var x = -r() * 30; x < L; x += 26 + r() * 30) {
            var w = 22 + r() * 30, h = 16 + r() * 8, t = r();
            g.fillStyle = 'rgb(' + [150 + t * 60, 148 + t * 56, 140 + t * 52].map(Math.round).join(',') + ')';
            g.fillRect(x + 1.5, y + 1.5, w - 3, h - 3);
          }
        }
        for (var n = 0; n < 1400; n++) { g.fillStyle = 'rgba(' + (r() > 0.5 ? '255,255,255,' : '0,0,0,') + (r() * 0.08).toFixed(3) + ')'; g.fillRect(r() * L, r() * L, 2, 2); }
      }, true);
    }
    function texTeja(semilla) {
      return lienzoTex(256, 256, function (g, L) {
        var r = azar(semilla); g.fillStyle = '#a65a3a'; g.fillRect(0, 0, L, L);
        for (var x = 0; x < L; x += 16) {
          for (var y = 0; y < L; y += 22) {
            var t = (r() - 0.5) * 0.22; g.fillStyle = 'rgba(' + (t > 0 ? '255,230,200,' + t : '40,10,0,' + -t) + ')'; g.fillRect(x + 1, y, 14, 21);
            g.fillStyle = 'rgba(40,15,5,.35)'; g.fillRect(x, y + 20, 16, 2);
          }
          g.fillStyle = 'rgba(30,10,0,.25)'; g.fillRect(x + 14, 0, 2, L);
        }
      }, true);
    }
    function texRevoco(base, semilla) {
      return lienzoTex(128, 128, function (g, L) {
        var r = azar(semilla); g.fillStyle = base; g.fillRect(0, 0, L, L);
        for (var n = 0; n < 900; n++) { g.fillStyle = 'rgba(' + (r() > 0.5 ? '255,255,255,' : '0,0,0,') + (r() * 0.06).toFixed(3) + ')'; g.fillRect(r() * L, r() * L, 2 + r() * 5, 2 + r() * 5); }
      }, true);
    }
    function texTabla(base) {             // tabla horizontal de la galería
      return lienzoTex(256, 128, function (g, W, H) {
        var r = azar(31); g.fillStyle = base; g.fillRect(0, 0, W, H);
        for (var y = 0; y < H; y += 12) { g.fillStyle = 'rgba(' + (r() > 0.5 ? '255,220,180,' : '30,10,0,') + (0.06 + r() * 0.08).toFixed(3) + ')'; g.fillRect(0, y, W, 11); g.fillStyle = 'rgba(30,12,2,.45)'; g.fillRect(0, y + 11, W, 1); }
      }, true);
    }
    // la galería: un cuerpo de madera con 6 × 3 cuarterones blancos (las fotos enseñan cuatro cuerpos)
    function texGaleria() {
      return lienzoTex(512, 256, function (g, W, H) {
        g.fillStyle = '#8a4f27'; g.fillRect(0, 0, W, H);
        var mx = 22, my = 22, cols = 6, filas = 3, cw = (W - 2 * mx) / cols, ch = (H - 2 * my) / filas;
        for (var i = 0; i < cols; i++) for (var j = 0; j < filas; j++) {
          var x = mx + i * cw + 5, y = my + j * ch + 5;
          g.fillStyle = '#efece3'; g.fillRect(x, y, cw - 10, ch - 10);
          g.fillStyle = 'rgba(160,150,130,.35)'; g.fillRect(x, y + (ch - 10) * 0.55, cw - 10, (ch - 10) * 0.45);
        }
        g.fillStyle = 'rgba(40,18,4,.55)'; g.fillRect(0, 0, 6, H); g.fillRect(W - 6, 0, 6, H);
      }, true);
    }
    var MAT = {};
    function materiales() {
      var lam = function (opc) { var m = new THREE.MeshLambertMaterial(opc); tirar.push(m); return m; };
      MAT.piedra = lam({ map: texPiedra(7) });
      MAT.teja = lam({ map: texTeja(5), side: THREE.DoubleSide });
      MAT.azul = lam({ map: texRevoco('#224dae', 9) });              // el azul de la fachada medido al sol (DATOS)
      MAT.madera = lam({ color: '#7a4424' });
      MAT.maderaOsc = lam({ color: '#5a3018' });
      MAT.tabla = lam({ map: texTabla('#8f532a') });
      MAT.galeria = lam({ map: texGaleria() });
      MAT.alero = lam({ color: '#e9e3d4' });                          // el canto claro de los aleros (fotos)
      MAT.vidrio = lam({ color: '#d9dcd6' });
      MAT.vecinoMuro = lam({ map: texRevoco('#c9c2b4', 13) });
      MAT.vecinoTejado = lam({ vertexColors: true, side: THREE.DoubleSide });
      MAT.horreo = lam({ color: '#6a4a2c' });
    }

    /* ---------- utillaje de volúmenes ---------- */
    var nuevo = function () { return { pos: [], uv: [], idx: [], col: [] }; };
    function geo(out, conColor) {
      var g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(out.pos, 3));
      if (out.uv && out.uv.length) g.setAttribute('uv', new THREE.Float32BufferAttribute(out.uv, 2));
      if (conColor) g.setAttribute('color', new THREE.Float32BufferAttribute(out.col, 3));
      g.setIndex(out.idx); g.computeVertexNormals(); g.computeBoundingSphere();
      tirar.push(g); return g;
    }
    function rectOrientado(pts) {
      var mejor = null, g, c, s, u0, u1, v0, v1, area;
      for (g = 0; g < 180; g += 0.5) {
        c = Math.cos(g * RAD); s = Math.sin(g * RAD); u0 = 1e9; u1 = -1e9; v0 = 1e9; v1 = -1e9;
        pts.forEach(function (p) { var u = p[0] * c + p[1] * s, v = -p[0] * s + p[1] * c; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); });
        area = (u1 - u0) * (v1 - v0);
        if (!mejor || area < mejor.area - 1e-6) mejor = { area: area, g: g, u0: u0, u1: u1, v0: v0, v1: v1 };
      }
      g = mejor.g; u0 = mejor.u0; u1 = mejor.u1; v0 = mejor.v0; v1 = mejor.v1;
      if (v1 - v0 > u1 - u0) {
        g += 90; c = Math.cos(g * RAD); s = Math.sin(g * RAD); u0 = 1e9; u1 = -1e9; v0 = 1e9; v1 = -1e9;
        pts.forEach(function (p) { var u = p[0] * c + p[1] * s, v = -p[0] * s + p[1] * c; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); });
      }
      c = Math.cos(g * RAD); s = Math.sin(g * RAD);
      var uc = (u0 + u1) / 2, vc = (v0 + v1) / 2;
      return { cx: uc * c - vc * s, cz: uc * s + vc * c, ux: c, uz: s, vx: -s, vz: c, L: u1 - u0, A: v1 - v0 };
    }
    var sentido = function (pl) { var s = 0; for (var i = 0; i < pl.length; i++) { var a = pl[i], b = pl[(i + 1) % pl.length]; s += a[0] * b[1] - b[0] * a[1]; } return s; };
    function muros(planta, y0, y1, uvE, out) {
      var acum = 0, n = planta.length;
      for (var i = 0; i < n; i++) {
        var a = planta[i], b = planta[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]), base = out.pos.length / 3;
        out.pos.push(a[0], y0, a[1], b[0], y0, b[1], a[0], y1, a[1], b[0], y1, b[1]);
        out.uv.push(acum / uvE, y0 / uvE, (acum + l) / uvE, y0 / uvE, acum / uvE, y1 / uvE, (acum + l) / uvE, y1 / uvE);
        out.idx.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
        acum += l;
      }
    }
    // tejado a dos aguas sobre un rectángulo orientado (vecinos)
    function tejadoRect(R, yAlero, pendiente, vuelo, outT, outH, colorV) {
      var hc = R.A / 2, sube = hc * Math.tan(pendiente * RAD), L2 = R.L / 2 + vuelo;
      var P = function (u, v, y) { return [R.cx + R.ux * u + R.vx * v, y, R.cz + R.uz * u + R.vz * v]; };
      var caida = yAlero - vuelo * Math.tan(pendiente * RAD), cumbre = yAlero + sube;
      var a1 = P(-L2, hc + vuelo, caida), a2 = P(L2, hc + vuelo, caida), c1 = P(-L2, 0, cumbre), c2 = P(L2, 0, cumbre);
      var b1 = P(-L2, -hc - vuelo, caida), b2 = P(L2, -hc - vuelo, caida);
      var quad = function (p, q, r, s) {
        var base = outT.pos.length / 3;
        outT.pos.push.apply(outT.pos, p.concat(q, r, s));
        outT.uv.push(0, 0, 1, 0, 0, 1, 1, 1);
        outT.idx.push(base, base + 1, base + 2, base + 2, base + 1, base + 3);
        if (colorV) for (var k = 0; k < 4; k++) outT.col.push(colorV.r, colorV.g, colorV.b);
      };
      quad(a1, a2, c1, c2); quad(b2, b1, c2, c1);
      if (outH) [-1, 1].forEach(function (su) {
        var u = su * R.L / 2, base = outH.pos.length / 3, p1 = P(u, hc, yAlero), p2 = P(u, -hc, yAlero), p3 = P(u, 0, cumbre);
        outH.pos.push.apply(outH.pos, p1.concat(p2, p3)); outH.uv.push(0, 0, 1, 0, 0.5, 1); outH.idx.push(base, base + 1, base + 2);
      });
      return cumbre;
    }

    /* ---------- la casa (lugar-casa.json + sus fotos) ---------- */
    // Sistema propio de la casa: x a lo largo de la fachada, de izquierda a derecha visto de frente; z hacia la plaza
    // (la fachada de la galería, al suroeste); y desde el suelo de la plaza. Medidas de planta: Catastro. Alturas,
    // huecos y colores: a ojo de sus fotos (perfil-fachada.jpg y AR0517_…_1.jpg).
    var grupoCasa = new THREE.Group(); escena.add(grupoCasa);
    var casaInfo = null;
    function construirCasa() {
      var rb = CASA.fachada.rumbo * RAD, F = [Math.sin(rb), -Math.cos(rb)], Rt = [F[1], -F[0]];     // fachada y «derecha» (x, z)
      var todos = [].concat.apply([], CASA.planta.map(function (p) { return p.anillo; }));
      var us = todos.map(function (p) { return p[0] * Rt[0] + p[1] * Rt[1]; }), vs = todos.map(function (p) { return p[0] * F[0] + p[1] * F[1]; });
      var u0 = Math.min.apply(null, us), u1 = Math.max.apply(null, us), v0 = Math.min.apply(null, vs), v1 = Math.max.apply(null, vs);
      var GAL = 1.0, L = u1 - u0, A = (v1 - GAL) - v0;            // cuerpo de piedra y la galería en voladizo hacia la plaza
      var cu = (u0 + u1) / 2, cv = (v0 + v1 - GAL) / 2;
      var cx = Rt[0] * cu + F[0] * cv, cz = Rt[1] * cu + F[1] * cv;
      // el suelo de la plaza: 4 m delante de la fachada
      var fx = cx + F[0] * (A / 2 + GAL + 4), fz = cz + F[1] * (A / 2 + GAL + 4), y0 = hAt(fx, fz);
      grupoCasa.position.set(cx, y0, cz);
      grupoCasa.rotation.y = Math.atan2(-Rt[1], Rt[0]);
      var g = grupoCasa, M = MAT;
      var caja = function (w, h, d, x, y, z, m, ry) { var b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); if (ry) b.rotation.y = ry; g.add(b); tirar.push(b.geometry); return b; };
      var AZ = 3.0, xa = -L / 2 + AZ;                    // el cuerpo azul: los 3 m de la izquierda
      var PB_ = 3.3, ALERO = 7.0, zF = A / 2, zG = A / 2 + GAL;
      // planta baja y muros de piedra del cuerpo principal (hasta el alero)
      caja(L - AZ, ALERO + 1.5, A, (xa + L / 2) / 2, (ALERO - 1.5) / 2, 0, M.piedra);
      // el cuerpo azul, de arriba abajo, enrasado con la galería, más alto (su buhardilla)
      var ALTO_AZ = 9.0;
      caja(AZ, ALTO_AZ + 1.5, A + GAL, -L / 2 + AZ / 2, (ALTO_AZ - 1.5) / 2, GAL / 2, M.azul);
      // la galería: faldón de tabla, cuarterones, tabla arriba (cuatro cuerpos)
      var anchoG = L - AZ, xg = (xa + L / 2) / 2;
      caja(anchoG, 0.9, GAL, xg, PB_ + 0.45, zF + GAL / 2, M.tabla);
      var vid = caja(anchoG, 1.9, GAL - 0.12, xg, PB_ + 0.9 + 0.95, zF + GAL / 2 - 0.06, M.madera);
      var texG = M.galeria.map.clone(); texG.wrapS = THREE.RepeatWrapping; texG.repeat.set(4, 1); texG.needsUpdate = true; tirar.push(texG);
      var matG = new THREE.MeshLambertMaterial({ map: texG }); tirar.push(matG);
      var frente = new THREE.Mesh(new THREE.PlaneGeometry(anchoG, 1.9), matG); frente.position.set(xg, PB_ + 0.9 + 0.95, zG + 0.005); g.add(frente); tirar.push(frente.geometry);
      vid.material = M.madera;
      caja(anchoG, ALERO - (PB_ + 2.8), GAL, xg, (ALERO + PB_ + 2.8) / 2, zF + GAL / 2, M.tabla);
      // bajo la galería: el pilar de piedra junto al cuerpo azul, la puerta, dos ventanas y la escalera
      caja(0.45, PB_, 0.45, xa + 0.3, PB_ / 2, zG - 0.25, M.piedra);
      var xPuerta = xa + 2.4;
      caja(1.1, 2.2, 0.12, xPuerta, 0.75 + 1.1, zF + 0.04, M.madera);
      [xa + 4.6, L / 2 - 2.2].forEach(function (x) { caja(1.6, 1.3, 0.1, x, 1.9, zF + 0.04, M.madera); caja(1.36, 1.06, 0.12, x, 1.9, zF + 0.05, M.vidrio); });
      for (var k = 0; k < 4; k++) caja(3.2, 0.19 * (k + 1), 0.34, xPuerta - 0.4, 0.095 * (k + 1), zG + 1.2 - k * 0.34, M.piedra);
      // ventanas del cuerpo azul (tres plantas) y la de su buhardilla
      [1.6, 4.6, 7.6].forEach(function (y, i) { caja(1.3, i === 2 ? 1.0 : 1.3, 0.1, -L / 2 + AZ / 2, y, zG + 0.05, M.madera); caja(1.06, i === 2 ? 0.8 : 1.06, 0.12, -L / 2 + AZ / 2, y, zG + 0.06, M.vidrio); });
      // tejado principal a dos aguas (cumbrera a lo largo de la fachada), cubre la galería con su alero
      var pend = 30 * RAD, zc = (zG - A / 2) / 2, semi = (zG + A / 2) / 2, vuelo = 0.55, cumbre = ALERO + semi * Math.tan(pend);
      var mT = nuevo(), mH = nuevo();
      var xL = xa - 0.05, xR = L / 2 + 0.45;
      var faldon = function (zA, yA, zB, yB) {
        var b = mT.pos.length / 3; mT.pos.push(xL, yA, zA, xR, yA, zA, xL, yB, zB, xR, yB, zB);
        var largo = Math.hypot(zB - zA, yB - yA); mT.uv.push(0, 0, (xR - xL) / 3, 0, 0, largo / 3, (xR - xL) / 3, largo / 3); mT.idx.push(b, b + 1, b + 2, b + 2, b + 1, b + 3);
      };
      faldon(zG + vuelo, ALERO - vuelo * Math.tan(pend), zc, cumbre);
      faldon(-A / 2 - vuelo, ALERO - vuelo * Math.tan(pend), zc, cumbre);
      var mHa = nuevo();
      [[xR - 0.45, mH], [xa, mHa]].forEach(function (q) { var x = q[0], o2 = q[1], b = o2.pos.length / 3; o2.pos.push(x, ALERO, zG, x, ALERO, -A / 2, x, cumbre, zc); o2.uv.push(0, 0, 3, 0, 1.5, 1); o2.idx.push(b, b + 1, b + 2); });
      var techo = new THREE.Mesh(geo(mT), M.teja); g.add(techo);
      g.add(new THREE.Mesh(geo(mH), new THREE.MeshLambertMaterial({ map: M.piedra.map, side: THREE.DoubleSide })), new THREE.Mesh(geo(mHa), new THREE.MeshLambertMaterial({ map: M.azul.map, side: THREE.DoubleSide })));
      // canto claro del alero delantero
      caja(xR - xL, 0.22, 0.12, (xL + xR) / 2, ALERO - vuelo * Math.tan(pend) - 0.08, zG + vuelo, M.alero);
      // el tejadillo del cuerpo azul (a dos aguas, cumbrera hacia la plaza, alero ancho de canto claro)
      var tejadillo = function (x, ancho, yBase, zDel, zTras, color) {
        var semiA = ancho / 2 + 0.45, p2 = 25 * RAD, alto = semiA * Math.tan(p2), t = nuevo(), b;
        b = t.pos.length / 3; t.pos.push(x - semiA, yBase, zDel + 0.45, x - semiA, yBase, zTras, x, yBase + alto, zDel + 0.45, x, yBase + alto, zTras); t.uv.push(0, 0, 2, 0, 0, 1, 2, 1); t.idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
        b = t.pos.length / 3; t.pos.push(x + semiA, yBase, zDel + 0.45, x + semiA, yBase, zTras, x, yBase + alto, zDel + 0.45, x, yBase + alto, zTras); t.uv.push(0, 0, 2, 0, 0, 1, 2, 1); t.idx.push(b, b + 1, b + 2, b + 2, b + 1, b + 3);
        g.add(new THREE.Mesh(geo(t), M.teja));
        // el frontón (del color del muro) y el canto claro
        var f = nuevo(); b = 0; f.pos.push(x - ancho / 2, yBase, zDel, x + ancho / 2, yBase, zDel, x, yBase + (ancho / 2) * Math.tan(p2), zDel); f.uv.push(0, 0, 1, 0, 0.5, 0.5); f.idx.push(0, 1, 2);
        g.add(new THREE.Mesh(geo(f), color));
        caja(ancho + 0.9, 0.2, 0.1, x, yBase - 0.06, zDel + 0.45, M.alero);
        return yBase + alto;
      };
      tejadillo(-L / 2 + AZ / 2, AZ, ALTO_AZ, zG, -A / 2 - 0.3, M.azul);
      // las dos buhardillas azules del faldón delantero, con su ventana de madera
      var buh = [xa + (L - AZ) * 0.3, xa + (L - AZ) * 0.8], zB = zF - 0.2, yB0 = ALERO + 0.4, yB1 = ALERO + 2.0;
      buh.forEach(function (x) {
        caja(2.3, yB1 - yB0, 2.8, x, (yB0 + yB1) / 2, zB - 1.4, M.azul);
        caja(1.2, 1.05, 0.1, x, yB0 + 0.85, zB + 0.02, M.madera); caja(0.98, 0.85, 0.12, x, yB0 + 0.85, zB + 0.03, M.vidrio);
        tejadillo(x, 2.3, yB1, zB, zB - 2.9, M.azul);
      });
      // chimeneas de piedra
      [xa + (L - AZ) * 0.06, L / 2 - 0.7].forEach(function (x) { caja(0.85, 2.6, 0.85, x, cumbre - 0.9, zc - 0.9, M.piedra); caja(1.05, 0.18, 1.05, x, cumbre + 0.45, zc - 0.9, M.piedra); });
      grupoCasa.updateMatrixWorld(true);
      var aMundo = function (x, y, z) { return new THREE.Vector3(x, y, z).applyMatrix4(grupoCasa.matrixWorld); };
      casaInfo = { L: L, A: A, GAL: GAL, y0: y0, cumbre: cumbre, aMundo: aMundo, F: F, Rt: Rt, centro: aMundo(0, 0, 0), cx: cx, cz: cz };
    }

    /* ---------- el hórreo (Catastro C00309600QH37C, probable; forma de los hórreos asturianos) ---------- */
    function construirHorreo() {
      var hor = CASA.horreo; if (!hor) return;
      var R = rectOrientado(hor.planta), y0 = Math.min.apply(null, hor.planta.map(function (p) { return hAt(p[0], p[1]); }));
      var gH = new THREE.Group(); gH.position.set(R.cx, y0, R.cz); gH.rotation.y = -Math.atan2(R.uz, R.ux); escena.add(gH);
      var lado = Math.min(R.L, R.A) - 0.4, M = MAT;
      var caja = function (w, h, d, x, y, z, m) { var b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); gH.add(b); tirar.push(b.geometry); return b; };
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (s) {
        var x = s[0] * (lado / 2 - 0.45), z = s[1] * (lado / 2 - 0.45);
        var peg = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 1.6, 4), M.piedra); peg.position.set(x, 0.8, z); peg.rotation.y = Math.PI / 4; gH.add(peg); tirar.push(peg.geometry);
        caja(0.75, 0.12, 0.75, x, 1.66, z, M.piedra);
      });
      caja(lado, 2.0, lado, 0, 1.72 + 1.0, 0, M.horreo);
      var tej = new THREE.Mesh(new THREE.ConeGeometry((lado / 2 + 0.7) * Math.SQRT2, 1.7, 4, 1), M.teja); tej.position.set(0, 1.72 + 2.0 + 0.85, 0); tej.rotation.y = Math.PI / 4; gH.add(tej); tirar.push(tej.geometry);
    }

    /* ---------- el pueblo (Catastro, tejados del color de la ortofoto) ---------- */
    var grupoPueblo = new THREE.Group(); escena.add(grupoPueblo);
    var PISO = 2.85;
    function construirPueblo() {
      var mV = nuevo(), tV = nuevo(), hV = nuevo();
      E.edificios.forEach(function (e) {
        if (e.horreo) return;
        var pl = e.planta.slice(); if (sentido(pl) > 0) pl = pl.reverse();
        var alero = e.suelo + 0.3 + e.pisos * PISO;
        muros(pl, e.suelo - 1.5, alero, 3, mV);
        var R = rectOrientado(pl), col = new THREE.Color(e.tejado).multiplyScalar(0.92);
        tejadoRect(R, alero, R.L * R.A < 9 ? 8 : R.A > 9 ? 24 : 28, R.L * R.A < 9 ? 0.25 : 0.45, tV, hV, col);
      });
      var mesh = function (gg, m) { var x = new THREE.Mesh(gg, m); x.matrixAutoUpdate = false; grupoPueblo.add(x); return x; };
      mesh(geo(mV), MAT.vecinoMuro); mesh(geo(tV, true), MAT.vecinoTejado); mesh(geo(hV), MAT.vecinoMuro);
      // las alturas de los edificios, para la sombra del pueblo (rejilla del pueblo)
      var extra = new Float32Array(PB.nx * PB.nz);
      var pinta = function (pl, alto) {
        var x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
        pl.forEach(function (p) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); });
        for (var j = Math.max(0, Math.floor((z0 - PB.z0) / PB.paso)); j <= Math.min(PB.nz - 1, Math.ceil((z1 - PB.z0) / PB.paso)); j++)
          for (var i = Math.max(0, Math.floor((x0 - PB.x0) / PB.paso)); i <= Math.min(PB.nx - 1, Math.ceil((x1 - PB.x0) / PB.paso)); i++) {
            var x = PB.x0 + i * PB.paso, z = PB.z0 + j * PB.paso, dentro = false;
            for (var a = 0, b = pl.length - 1; a < pl.length; b = a++) if ((pl[a][1] > z) !== (pl[b][1] > z) && x < (pl[b][0] - pl[a][0]) * (z - pl[a][1]) / (pl[b][1] - pl[a][1]) + pl[a][0]) dentro = !dentro;
            if (dentro) extra[j * PB.nx + i] = Math.max(extra[j * PB.nx + i], alto);
          }
      };
      // la altura SOBRE el suelo (recalcularLuz la suma a la superficie del pueblo)
      E.edificios.forEach(function (e) { pinta(e.planta, 0.3 + (e.horreo ? 1.6 : e.pisos * PISO + 1.6)); });
      CASA.planta.forEach(function (p) { pinta(p.anillo, 9.5); });
      return extra;
    }

    /* ---------- el pueblo: parche a 4 m encima del valle ---------- */
    var parche = null, alturaEdificios = null, puebloTex = null;
    function construirParche(r) {
      var h = new Float32Array(r.h);
      for (var j = 0; j < r.nz; j++) for (var i = 0; i < r.nx; i++) {
        var x = r.x0 + i * r.paso, z = r.z0 + j * r.paso, d = Math.min(x - r.x0, r.x1 - x, z - r.z0, r.z1 - z);
        h[j * r.nx + i] = lerp(hMalla(x, z), r.h[j * r.nx + i], suave(0, BANDA, d));
      }
      var rr = Object.assign({}, r, { h: h });
      hPueblo = superficie(rr); rPueblo = rr;
      var m = malla(rr, 0, r.nx - 1, 0, r.nz - 1, null);
      var mat = new THREE.MeshBasicMaterial({ map: puebloTex, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
      tirar.push(mat, m.g);
      parche = new THREE.Mesh(m.g, mat); parche.matrixAutoUpdate = false; grupoRelieve.add(parche);
    }

    /* ---------- el anillo lejano ---------- */
    var anillo = null;
    function construirAnillo(r, tex) {
      var c = E.alturas.valle20 || E.alturas.valle40, X0 = c.x0, Z0 = c.z0, X1 = c.x0 + c.paso * (c.nx - 1), Z1 = c.z0 + c.paso * (c.nz - 1);
      var dentro = function (x, z) { return (x > X0 - 150 && x < X1 + 150 && z > Z0 - 150 && z < Z1 + 150 ? 60 : 0); };
      var m = malla(r, 0, r.nx - 1, 0, r.nz - 1, dentro);
      var mat = new THREE.MeshBasicMaterial({ map: tex, vertexColors: true });
      tirar.push(mat, m.g);
      anillo = new THREE.Mesh(m.g, mat); anillo.matrixAutoUpdate = false; grupoRelieve.add(anillo);
    }

    /* ---------- la luz del suelo (colores de los vértices) ---------- */
    var sombraValle = null, sombraPueblo = null, claveSombra = '';
    function normalDe(hf, x, z, d) {
      var dx = (hf(x + d, z) - hf(x - d, z)) / (2 * d), dz = (hf(x, z + d) - hf(x, z - d)) / (2 * d), n = 1 / Math.sqrt(dx * dx + dz * dz + 1);
      return [-dx * n, n, -dz * n];
    }
    function muestraSombra(sh, r, x, z) {
      if (!sh) return 1;
      var fx = lim((x - r.x0) / r.paso, 0, r.nx - 1.0001), fz = lim((z - r.z0) / r.paso, 0, r.nz - 1.0001);
      var i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * r.nx + i;
      return (sh[k] * (1 - u) + sh[k + 1] * u) * (1 - v) + (sh[k + r.nx] * (1 - u) + sh[k + r.nx + 1] * u) * v;
    }
    function colorear(mesh, hf, paso, sombra) {
      var pos = mesh.geometry.attributes.position, col = mesh.geometry.attributes.color, Lz = luces();
      var sx = DIR_SOL.x, sy = DIR_SOL.y, sz = DIR_SOL.z, lx = DIR_LUNA.x, ly = DIR_LUNA.y, lz = DIR_LUNA.z;
      for (var k = 0; k < pos.count; k++) {
        var x = pos.getX(k), z = pos.getZ(k), n = normalDe(hf, x, z, paso);
        var nl = Math.max(0, n[0] * sx + n[1] * sy + n[2] * sz), sh = sombra(x, z);
        var ml = Math.max(0, n[0] * lx + n[1] * ly + n[2] * lz);
        var d = Lz.fuerzaSol * nl * sh, lu = Lz.fuerzaLuna * ml, a = Lz.amb * (0.78 + 0.22 * n[1]);
        col.setXYZ(k, Math.min(1.12, Lz.cAmb.r * a + Lz.cSol.r * d + Lz.cLuna.r * lu), Math.min(1.12, Lz.cAmb.g * a + Lz.cSol.g * d + Lz.cLuna.g * lu), Math.min(1.12, Lz.cAmb.b * a + Lz.cSol.b * d + Lz.cLuna.b * lu));
      }
      col.needsUpdate = true;
    }
    var calculando = null, luzLista = false;
    function recalcularLuz() {
      var clave = Math.round(solAhora.azimut * 3) + '/' + Math.round(solAhora.altura * 3) + '/' + Math.round(lunaAhora.alt);
      if (clave === claveSombra) return Promise.resolve(false);
      claveSombra = clave;
      var v = { cancelado: false }; if (calculando) calculando.cancelado = true; calculando = v;
      var alt = solAhora.altura, hMax = E.alturas.valle40.max;
      var hF40 = muestreador(r40);
      var conEdif = muestreador(Object.assign({}, rPueblo, { h: alturaEdificios }));
      var hPueblo2 = function (x, z) { return (x > pueblo.x0 && x < pueblo.x1 && z > pueblo.z0 && z < pueblo.z1 ? hPueblo(x, z) + conEdif(x, z) : hF40(x, z)); };
      var prom = alt > -1
        ? Promise.all([sombraPorTandas(r40, hF40, solAhora.azimut, alt, hMax, function () { return v.cancelado; }), sombraPorTandas(rPueblo, hPueblo2, solAhora.azimut, alt, hMax, function () { return v.cancelado; })])
        : Promise.resolve([null, null]);
      return prom.then(function (r) {
        var sv = r[0], sp = r[1];
        if (v.cancelado || !vivo) return false;
        sombraValle = sv; sombraPueblo = sp; luzLista = true;
        var fV = function (x, z) { return sv ? muestraSombra(sv, r40, x, z) : 0; };
        var fP = function (x, z) { return sp ? muestraSombra(sp, rPueblo, x, z) : 0; };
        teselas.forEach(function (t) { colorear(t.mesh, hMalla, rMalla.paso, fV); });
        if (parche) colorear(parche, hPueblo, 4, fP);
        if (anillo) colorear(anillo, muestreador(rLejos), 200, function () { return 1; });
        ponerLucesEdificios(fP);
        pintarCielo();
        pedir();
        return true;
      }).catch(function () { return false; });
    }

    /* ---------- luces de los edificios y los lagos ---------- */
    var luzSol = new THREE.DirectionalLight('#ffffff', 1), luzCielo = new THREE.HemisphereLight('#b8c8dc', '#5a5040', 1);
    escena.add(luzSol, luzSol.target, luzCielo);
    function ponerLucesEdificios(fP) {
      var Lz = luces(), sh = fP(casaInfo.cx, casaInfo.cz);
      luzSol.color.copy(Lz.cSol); luzSol.intensity = Math.PI * (Lz.fuerzaSol * sh + 0.0001);
      luzSol.position.copy(DIR_SOL).multiplyScalar(1000); luzSol.target.position.set(0, 0, 0);
      if (solAhora.altura < -3) { luzSol.color.copy(Lz.cLuna); luzSol.intensity = Math.PI * Lz.fuerzaLuna; luzSol.position.set(DIR_LUNA.x * 1000, Math.max(0.05, DIR_LUNA.y) * 1000, DIR_LUNA.z * 1000); }
      luzCielo.color.copy(Lz.cAmb); luzCielo.groundColor.set('#4b4636'); luzCielo.intensity = Math.PI * Lz.amb * 0.95;
      luzSol.target.updateMatrixWorld();
      // los lagos: su color, con la luz de ahora (y el cielo un poco, sin reflejo)
      lagos.forEach(function (l) { l.mat.color.set(l.color).multiplyScalar(lerp(0.55, 1.15, Lz.dia)).lerp(new THREE.Color(cieloAhora.cenit), 0.12 * Lz.dia); });
    }

    /* ---------- el cielo ---------- */
    var cupulaG = new THREE.SphereGeometry(60000, 48, 24); tirar.push(cupulaG);
    cupulaG.setAttribute('color', new THREE.BufferAttribute(new Float32Array(cupulaG.attributes.position.count * 3), 3));
    var cupula = new THREE.Mesh(cupulaG, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
    cupula.renderOrder = -10; escena.add(cupula); tirar.push(cupula.material);
    var discoTex = lienzoTex(128, 128, function (g, L) { var r = g.createRadialGradient(L / 2, L / 2, 0, L / 2, L / 2, L / 2); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.16, 'rgba(255,255,255,1)'); r.addColorStop(0.22, 'rgba(255,255,255,.35)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, L, L); });
    var disco = new THREE.Sprite(new THREE.SpriteMaterial({ map: discoTex, fog: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending }));
    disco.renderOrder = -9; escena.add(disco); tirar.push(disco.material);
    var lunaTex = null;
    var lunaSp = new THREE.Sprite(new THREE.SpriteMaterial({ fog: false, depthWrite: false, transparent: true }));
    lunaSp.renderOrder = -9; escena.add(lunaSp); tirar.push(lunaSp.material);
    var estrellasG = new THREE.BufferGeometry(); tirar.push(estrellasG);
    (function () {
      var r = azar(42), n = 1800, p = new Float32Array(n * 3);
      for (var k = 0; k < n; k++) { var u = r() * 2 - 1, a = r() * Math.PI * 2, y = Math.abs(u) * 0.98 + 0.02, s = Math.sqrt(1 - y * y); p.set([Math.cos(a) * s * 55000, y * 55000, Math.sin(a) * s * 55000], k * 3); }
      estrellasG.setAttribute('position', new THREE.BufferAttribute(p, 3));
    })();
    var estrellas = new THREE.Points(estrellasG, new THREE.PointsMaterial({ color: '#dfe6ff', size: 1.4, sizeAttenuation: false, fog: false, transparent: true, depthWrite: false }));
    estrellas.renderOrder = -9; escena.add(estrellas); tirar.push(estrellas.material);
    function pintarCielo() {
      var cz = new THREE.Color(cieloAhora.cenit), ch = new THREE.Color(cieloAhora.horizonte), suelo = ch.clone().multiplyScalar(0.55);
      var pos = cupulaG.attributes.position, col = cupulaG.attributes.color, tmp = new THREE.Color();
      var cs = new THREE.Color(cieloAhora.sol), alt = solAhora.altura;
      for (var k = 0; k < pos.count; k++) {
        var x = pos.getX(k) / 60000, y = pos.getY(k) / 60000, z = pos.getZ(k) / 60000;
        if (y >= 0) tmp.copy(ch).lerp(cz, Math.pow(y, 0.55)); else tmp.copy(ch).lerp(suelo, Math.min(1, -y * 6));
        var hacia = Math.max(0, x * DIR_SOL.x + z * DIR_SOL.z) * (1 - Math.min(1, Math.abs(y) * 3)) * suave(-8, 2, alt) * (1 - suave(10, 30, alt));
        tmp.lerp(cs, hacia * 0.45);
        col.setXYZ(k, tmp.r, tmp.g, tmp.b);
      }
      col.needsUpdate = true;
      escena.fog.color.copy(ch).lerp(cz, 0.15);
      renderer.setClearColor(escena.fog.color);
      var noche = 1 - suave(-12, -4, alt);
      estrellas.material.opacity = noche * 0.9; estrellas.visible = noche > 0.02;
      disco.visible = alt > -1.5; disco.material.color.set(cieloAhora.sol).lerp(new THREE.Color('#fff8ee'), suave(2, 25, alt));
      var L = lunaAhora;
      lunaSp.visible = L.alt > -1 && noche > 0.1;
      if (lunaSp.visible && (!lunaTex || lunaTex.fase !== Math.round(L.fase * 40))) {
        if (lunaTex) lunaTex.dispose();
        lunaTex = lienzoTex(128, 128, function (g, l) {
          var r = l * 0.42, c = l / 2, f = L.fase, kk = Math.cos(f * 2 * Math.PI), dcha = f < 0.5;     // 0 nueva, 0,5 llena; creciente a la derecha
          g.fillStyle = 'rgba(30,36,52,.35)'; g.beginPath(); g.arc(c, c, r, 0, Math.PI * 2); g.fill();
          g.fillStyle = '#f1ecdc'; g.beginPath();
          g.arc(c, c, r, -Math.PI / 2, Math.PI / 2, !dcha);
          g.ellipse(c, c, Math.abs(kk) * r, r, 0, Math.PI / 2, -Math.PI / 2, (kk > 0) === dcha);
          g.fill();
        });
        lunaTex.fase = Math.round(L.fase * 40);
        lunaSp.material.map = lunaTex; lunaSp.material.needsUpdate = true;
      }
    }

    /* ---------- los lagos: superficie de su color (sin reflejo) y su orilla cuando se llega ---------- */
    var lagos = [];
    function construirLagos() {
      E.lagos.forEach(function (l) {
        var forma = new THREE.Shape(l.contorno.map(function (p) { return new THREE.Vector2(p[0], -p[1]); }));
        var g = new THREE.ShapeGeometry(forma, 8); g.rotateX(-Math.PI / 2); tirar.push(g);
        var mat = new THREE.MeshLambertMaterial({ color: l.color, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }); tirar.push(mat);
        var m = new THREE.Mesh(g, mat); m.position.y = l.nivel + 0.4; escena.add(m);
        var orilla = new THREE.BufferGeometry().setFromPoints(l.contorno.map(function (p) { return new THREE.Vector3(p[0], l.nivel + 0.9, p[1]); })); tirar.push(orilla);
        var lm = new THREE.LineBasicMaterial({ color: TINTA, transparent: true, opacity: 0, depthWrite: false }); tirar.push(lm);
        var linea = new THREE.LineLoop(orilla, lm); linea.renderOrder = 3; escena.add(linea);
        var cx = 0, cz = 0; l.contorno.forEach(function (p) { cx += p[0]; cz += p[1]; }); cx /= l.contorno.length; cz /= l.contorno.length;
        lagos.push({ l: l, mesh: m, mat: mat, linea: linea, color: l.color, cx: cx, cz: cz });
      });
    }

    /* ---------- la ruta: cinta sobre el relieve (carretera ancha, senda estrecha) ---------- */
    var ruta = { hecha: null, falta: null, kmVertice: null };
    var puntos = null;
    function construirRuta() {
      var R = D.ruta, pts = [];
      for (var i = 0; i < R.length - 1; i++) {
        var a = pr(R[i][1], R[i][0]), b = pr(R[i + 1][1], R[i + 1][0]), l = Math.hypot(b[0] - a[0], b[1] - a[1]), paso = R[i][4] === 'senda' ? 5 : 10, n = Math.max(1, Math.ceil(l / paso));
        for (var k = 0; k < n; k++) { var t = k / n; pts.push({ x: lerp(a[0], b[0], t), z: lerp(a[1], b[1], t), km: lerp(R[i][3], R[i + 1][3], t), senda: R[i][4] === 'senda' }); }
      }
      var u = pr(R[R.length - 1][1], R[R.length - 1][0]); pts.push({ x: u[0], z: u[1], km: R[R.length - 1][3], senda: true });
      pts.forEach(function (p) { p.y = hAt(p.x, p.z); });
      puntos = pts;
      var n2 = pts.length, pos = new Float32Array(n2 * 6), uv = new Float32Array(n2 * 4), idx = [], acum = 0;
      for (var k2 = 0; k2 < n2; k2++) {
        var p = pts[k2], pa = pts[Math.max(0, k2 - 1)], pb = pts[Math.min(n2 - 1, k2 + 1)];
        var dx = pb.x - pa.x, dz = pb.z - pa.z, ll = Math.hypot(dx, dz) || 1; dx /= ll; dz /= ll;
        var ancho = p.senda ? 2.6 : 6, alza = p.senda ? 0.9 : 1.4, ox = -dz * ancho, oz = dx * ancho;
        if (k2) acum += Math.hypot(p.x - pts[k2 - 1].x, p.z - pts[k2 - 1].z);
        pos.set([p.x + ox, hAt(p.x + ox, p.z + oz) + alza, p.z + oz, p.x - ox, hAt(p.x - ox, p.z - oz) + alza, p.z - oz], k2 * 6);
        uv.set([acum / (p.senda ? 14 : 36), 0, acum / (p.senda ? 14 : 36), 1], k2 * 4);
        if (k2 < n2 - 1) { var q = k2 * 2; idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); }
      }
      var g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); g.computeBoundingSphere();
      var g2 = new THREE.BufferGeometry();
      g2.setAttribute('position', g.attributes.position); g2.setAttribute('uv', g.attributes.uv); g2.setIndex(g.index); g2.boundingSphere = g.boundingSphere;
      tirar.push(g, g2);
      var guiones = lienzoTex(64, 64, function (c, L) { c.clearRect(0, 0, L, L); c.fillStyle = '#ffffff'; c.fillRect(0, L * 0.12, L * 0.55, L * 0.76); }, true);
      var mFalta = new THREE.MeshBasicMaterial({ color: TINTA, map: guiones, transparent: true, opacity: 0.85, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, depthWrite: false });
      var mHecha = new THREE.MeshBasicMaterial({ color: new THREE.Color(ACENTO).lerp(new THREE.Color('#ffffff'), 0.2), polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, depthWrite: false });
      tirar.push(mFalta, mHecha);
      ruta.falta = new THREE.Mesh(g2, mFalta); ruta.hecha = new THREE.Mesh(g, mHecha);
      ruta.falta.renderOrder = ruta.hecha.renderOrder = 2;
      escena.add(ruta.falta, ruta.hecha);
      ruta.kmVertice = pts.map(function (pp) { return pp.km; });
    }
    function apoyarRuta() {
      var pos = ruta.hecha.geometry.attributes.position;
      for (var k = 0; k < puntos.length; k++) {
        var alza = puntos[k].senda ? 0.9 : 1.4;
        puntos[k].y = hAt(puntos[k].x, puntos[k].z);
        pos.setY(k * 2, hAt(pos.getX(k * 2), pos.getZ(k * 2)) + alza); pos.setY(k * 2 + 1, hAt(pos.getX(k * 2 + 1), pos.getZ(k * 2 + 1)) + alza);
      }
      pos.needsUpdate = true;
    }
    function ponerAndado(km) {
      var kv = ruta.kmVertice, a = 0, b = kv.length - 1;
      while (b - a > 1) { var m = (a + b) >> 1; if (kv[m] <= km) a = m; else b = m; }
      ruta.hecha.geometry.setDrawRange(0, a * 6);
      ruta.falta.geometry.setDrawRange(a * 6, Infinity);
    }
    var marcaTex = lienzoTex(64, 64, function (g, L) { g.strokeStyle = '#ffffff'; g.lineWidth = 5; g.beginPath(); g.arc(L / 2, L / 2, L * 0.36, 0, Math.PI * 2); g.stroke(); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(L / 2, L / 2, L * 0.16, 0, Math.PI * 2); g.fill(); });
    var marca = new THREE.Sprite(new THREE.SpriteMaterial({ map: marcaTex, color: new THREE.Color(ACENTO).lerp(new THREE.Color('#ffffff'), 0.35), sizeAttenuation: false, depthTest: false, transparent: true }));
    marca.scale.set(0.034, 0.034, 1); marca.renderOrder = 5; escena.add(marca); tirar.push(marca.material);

    /* ---------- el raíl de la cámara ---------- */
    var RAIL = { km: [], cx: [], cy: [], cz: [], lx: [], ly: [], lz: [] };
    function ptEn(km) {
      var kv = ruta.kmVertice, a = 0, b = kv.length - 1;
      if (km <= kv[0]) return puntos[0]; if (km >= kv[b]) return puntos[b];
      while (b - a > 1) { var m = (a + b) >> 1; if (kv[m] <= km) a = m; else b = m; }
      var t = (km - kv[a]) / Math.max(kv[b] - kv[a], 1e-9), p = puntos[a], q = puntos[b];
      return { x: lerp(p.x, q.x, t), y: lerp(p.y, q.y, t), z: lerp(p.z, q.z, t), km: km };
    }
    function visible(ax, ay, az, bx, by, bz) {
      for (var k = 1; k < 18; k++) { var t = k / 18, x = lerp(ax, bx, t), y = lerp(ay, by, t), z = lerp(az, bz, t); if (hAt(x, z) > y - 3) return false; }
      return true;
    }
    var KA = S.kmAlto;
    // cuánto atrás, cuánto arriba y cuánto por delante mira, según el tramo: el pueblo, la carretera (desde lejos,
    // para ver las revueltas) y la senda (más cerca, a la escala de quien anda)
    function params(k) {
      var fC = suave(0, 0.7, k), fS = suave(KA - 0.35, KA + 0.35, k);
      return {
        atras: lerp(lerp(70, 430, fC), 170, fS), alto: lerp(lerp(38, 240, fC), 85, fS), mira: lerp(lerp(0.08, 0.5, fC), 0.22, fS),
      };
    }
    function construirRail() {
      var T = S.total, paso = 0.01, n = Math.ceil(T / paso) + 1, ang = [], i;
      for (i = 0; i < n; i++) { var k = Math.min(T, i * paso), a = ptEn(Math.max(0, k - 0.3)), b = ptEn(Math.min(T, k + 0.3)); ang.push(Math.atan2(b.z - a.z, b.x - a.x)); }
      for (i = 1; i < n; i++) { while (ang[i] - ang[i - 1] > Math.PI) ang[i] -= 2 * Math.PI; while (ang[i] - ang[i - 1] < -Math.PI) ang[i] += 2 * Math.PI; }
      var suav = function (arr, r) { return arr.map(function (_, ii) { var s = 0, c = 0; for (var j = Math.max(0, ii - r); j <= Math.min(arr.length - 1, ii + r); j++) { s += arr[j]; c++; } return s / c; }); };
      var angS = suav(ang, 40);
      var cx = [], cy = [], cz = [];
      for (i = 0; i < n; i++) {
        var kk = Math.min(T, i * paso), p = ptEn(kk), q = params(kk);
        var x = p.x - Math.cos(angS[i]) * q.atras, z = p.z - Math.sin(angS[i]) * q.atras, y = Math.max(p.y + q.alto, hAt(x, z) + 25);
        var intentos = 0; while (!visible(x, y, z, p.x, p.y + 2, p.z) && intentos++ < 40) y += 12;
        cx.push(x); cy.push(y); cz.push(z);
      }
      var sx = suav(cx, 16), sz = suav(cz, 16), sy0 = suav(cy, 16);
      var sy = sy0.map(function (y, ii) { return Math.max(y, hAt(sx[ii], sz[ii]) + 22); });
      for (i = 0; i < n; i++) {
        var k3 = Math.min(T, i * paso), la = ptEn(Math.min(T, k3 + params(k3).mira));
        RAIL.km.push(k3); RAIL.cx.push(sx[i]); RAIL.cy.push(sy[i]); RAIL.cz.push(sz[i]); RAIL.lx.push(la.x); RAIL.ly.push(la.y + 2); RAIL.lz.push(la.z);
      }
    }
    function raiEn(km, out) {
      var i = lim(km / 0.01, 0, RAIL.km.length - 1.0001), a = i | 0, t = i - a;
      out.c.set(lerp(RAIL.cx[a], RAIL.cx[a + 1], t), lerp(RAIL.cy[a], RAIL.cy[a + 1], t), lerp(RAIL.cz[a], RAIL.cz[a + 1], t));
      out.l.set(lerp(RAIL.lx[a], RAIL.lx[a + 1], t), lerp(RAIL.ly[a], RAIL.ly[a + 1], t), lerp(RAIL.lz[a], RAIL.lz[a + 1], t));
      return out;
    }

    /* ---------- scroll → km: la carretera más deprisa, la senda a paso de quien anda, paradas en el alto y en cada lago ---------- */
    var P_CASA = 0.07, P_FIN = 0.95;
    var PARADAS = [{ km: KA, peso: 0.9 }].concat(E.lagos.map(function (l) { return { km: l.km, peso: 0.55 }; }));
    var TABLA = (function () {
      var paso = 0.005, n = Math.ceil(S.total / paso) + 1, acum = new Float64Array(n), w;
      for (var i = 1; i < n; i++) {
        var k = Math.min(S.total, i * paso);
        w = k <= KA ? 1 : 2;                                   // por km: la carretera 1, la senda 2
        PARADAS.forEach(function (pp) { var d = (k - pp.km) / 0.06; w += pp.peso / (0.06 * Math.sqrt(2 * Math.PI)) * Math.exp(-0.5 * d * d); });
        acum[i] = acum[i - 1] + w * paso;
      }
      var tot = acum[n - 1];
      for (var j = 0; j < n; j++) acum[j] /= tot;
      return { paso: paso, acum: acum, n: n };
    })();
    function kmDe(p) {
      if (p <= P_CASA) return 0;
      if (p >= P_FIN) return S.total;
      var f = (p - P_CASA) / (P_FIN - P_CASA), a = 0, b = TABLA.n - 1, A = TABLA.acum;
      while (b - a > 1) { var m = (a + b) >> 1; if (A[m] <= f) a = m; else b = m; }
      return Math.min(S.total, (a + (f - A[a]) / Math.max(1e-12, A[b] - A[a])) * TABLA.paso);
    }
    function pDe(km) {
      if (km <= 0) return 0;
      if (km >= S.total) return 1;
      var i = km / TABLA.paso, a = Math.floor(i), t = i - a, A = TABLA.acum;
      return P_CASA + lerp(A[a], A[Math.min(a + 1, TABLA.n - 1)], t) * (P_FIN - P_CASA);
    }
    var V3 = function () { return { c: new THREE.Vector3(), l: new THREE.Vector3() }; };
    var poseA = V3(), poseB = V3(), poseF = V3(), tmpPose = V3();
    function prepararPoses() {
      var c = casaInfo;
      // como la foto de la fachada: en la plaza, delante de la galería, a la altura de los ojos
      poseA.c.copy(c.aMundo(-1.2, 0, c.A / 2 + c.GAL + 17)); poseA.c.y = Math.max(hAt(poseA.c.x, poseA.c.z) + 1.7, c.y0 + 1.7);
      poseA.l.copy(c.aMundo(0.6, 5.0, c.A / 2));
      // final: sobre la orilla del Lago Calabazosa o Negro, donde acaba la senda, mirando lago adentro
      var fin = ptEn(S.total), ultimo = lagos[lagos.length - 1];
      var dir = new THREE.Vector3(ultimo.cx - fin.x, 0, ultimo.cz - fin.z).normalize();
      poseF.c.set(fin.x, ultimo.l.nivel + 28, fin.z).addScaledVector(dir, -70);
      poseF.c.y = Math.max(poseF.c.y, hAt(poseF.c.x, poseF.c.z) + 16);
      poseF.l.set(ultimo.cx, ultimo.l.nivel + 40, ultimo.cz).addScaledVector(dir, 700);
    }
    function pose(p) {
      if (p <= P_CASA) {
        raiEn(0, poseB);
        var t = suave(0.015, P_CASA, p);
        camara.position.lerpVectors(poseA.c, poseB.c, t); tmpPose.l.lerpVectors(poseA.l, poseB.l, t);
      } else if (p <= P_FIN) {
        raiEn(kmDe(p), tmpPose); camara.position.copy(tmpPose.c);
      } else {
        raiEn(S.total, poseB);
        var t2 = suave(P_FIN, 0.99, p);
        camara.position.lerpVectors(poseB.c, poseF.c, t2); tmpPose.l.lerpVectors(poseB.l, poseF.l, t2);
        camara.position.y = Math.max(camara.position.y, hAt(camara.position.x, camara.position.z) + 12);
      }
      camara.lookAt(tmpPose.l);
    }

    /* ---------- rótulos ---------- */
    var rotulos = S.hitos.filter(function (h) { return h.tipo !== 'panel'; }).map(function (h) {
      var q = pr(h.lat, h.lon), d = document.createElement('span');
      d.className = 'lugar__hito lugar__hito--' + h.tipo; d.textContent = h.tipo === 'lago' ? h.corto : h.nombre; capaRotulos.appendChild(d);
      return { h: h, x: q[0], z: q[1], y: 0, el: d, ve: false };
    });
    var v3 = new THREE.Vector3();
    function ponerRotulos(km, p) {
      var W = escenario.clientWidth, H = escenario.clientHeight, cuantos = 0, max = W < 700 ? 3 : 5;
      var orden = rotulos.slice().sort(function (a, b) { return Math.abs(a.h.km - km) - Math.abs(b.h.km - km); });
      orden.forEach(function (r) {
        var h = r.h, ve = false;
        if (!r.y) {
          if (h.tipo === 'casa') { r.x = casaInfo.centro.x; r.z = casaInfo.centro.z; r.y = casaInfo.y0 + casaInfo.cumbre + 4; }
          else if (h.tipo === 'lago') { var lg = lagos.find(function (x) { return x.l.nombre === h.nombre; }); r.x = lg.cx; r.z = lg.cz; r.y = lg.l.nivel + 22; }
          else r.y = hAt(r.x, r.z) + (h.tipo === 'alto' ? 18 : 10);
        }
        var enTramo = h.tipo === 'casa' ? p < P_CASA + 0.05 : h.tipo === 'lago' ? km > h.km - 1.4 && km < h.km + 0.25 : (h.km > km - 0.25 && h.km < km + (km < KA ? 2.6 : 1.4));
        if (enTramo && cuantos < max) {
          v3.set(r.x, r.y, r.z).project(camara);
          if (v3.z < 1 && Math.abs(v3.x) < 0.92 && v3.y > -0.85 && v3.y < 0.9 && (h.tipo === 'casa' || visible(camara.position.x, camara.position.y, camara.position.z, r.x, r.y, r.z))) {
            ve = true; cuantos++;
            r.el.style.transform = 'translate(' + ((v3.x + 1) / 2 * W).toFixed(1) + 'px,' + ((1 - v3.y) / 2 * H).toFixed(1) + 'px)';
            r.el.classList.toggle('es-aqui', Math.abs(h.km - km) <= 0.15 && p > P_CASA);
          }
        }
        if (ve !== r.ve) { r.el.classList.toggle('es-visible', ve); r.ve = ve; }
      });
      // la orilla del lago en el que se está
      lagos.forEach(function (lg) { var o2 = suave(0.35, 0.05, Math.abs(lg.l.km - km)) * 0.9; if (Math.abs(lg.linea.material.opacity - o2) > 0.01) { lg.linea.material.opacity = o2; } lg.linea.visible = o2 > 0.01; });
    }

    /* ---------- el contador y la barra (el perfil en pequeño) ---------- */
    var ultimoKm = -1;
    function ponerContador(km) {
      var k = Math.round(km * 2000);
      if (k === ultimoKm) return; ultimoKm = k;
      var pt = S.en(km), h = S.hitoEn(km), pe = S.pendiente(km), t;
      elKm.textContent = coma(km); elCota.textContent = miles(pt.cota);
      elPend.textContent = pe === null ? ' · a pie' : ' · ' + coma(Math.max(0, pe)) + ' %';
      if (h.aqui) {
        if (h.aqui.tipo === 'casa') t = 'Lagos de Saliencia: de aquí se sale, por la carretera de La Farrapona';
        else if (h.aqui.tipo === 'alto') t = 'Alto de La Farrapona, ' + miles(D.farrapona.cota) + ' m' + (V.anos.length ? ' · meta de La Vuelta en ' + lista(V.anos.map(String)) : '') + '. Desde aquí, a pie';
        else if (h.aqui.tipo === 'lago') { var lg = S.lagos[h.aqui.nombre]; t = h.aqui.nombre + (lg ? ' · agua a ' + miles(lg.cota) + ' m · ' + coma(lg.area_ha) + ' ha' : ''); }
        else t = h.aqui.nombre;
      } else if (h.siguiente) t = (km < KA ? 'Subiendo · ' : 'A pie · ') + 'Siguiente: ' + (h.siguiente.tipo === 'lago' ? h.siguiente.nombre : h.siguiente.nombre) + ', a ' + coma(h.siguiente.km - km) + ' km';
      else t = '';
      elDonde.textContent = t;
      cursorBarra.setAttribute('width', (km / S.total * 1000).toFixed(1));
      lineaBarra.setAttribute('x1', (km / S.total * 1000).toFixed(1)); lineaBarra.setAttribute('x2', (km / S.total * 1000).toFixed(1));
      o.alEstado({ km: km, hito: h.aqui ? h.aqui.nombre : null, calidad: calidad, cargado: true });
    }
    (function () {
      var PW = 1000, PH = 44, cMin = 1050, cMax = 1780;
      var px = function (k) { return k / S.total * PW; }, py = function (c) { return PH - (c - cMin) / (cMax - cMin) * PH; };
      var d = D.ruta.map(function (q, i) { return (i ? 'L' : 'M') + px(q[3]).toFixed(1) + ' ' + py(q[2]).toFixed(1); }).join('') + 'L' + PW + ' ' + PH + 'L0 ' + PH + 'Z';
      var principales = S.hitos.filter(function (h) { return h.tipo === 'casa' || h.tipo === 'alto' || h.tipo === 'lago'; });
      elBarra.innerHTML =
        '<svg viewBox="0 0 1000 44" preserveAspectRatio="none" aria-hidden="true"><defs><clipPath id="lugar-barra-recorte"><rect class="lugar__barra-recorte" x="0" y="0" width="0" height="44"/></clipPath></defs>' +
        '<path class="lugar__barra-perfil" d="' + d + '"/><path class="lugar__barra-hecha" d="' + d + '" clip-path="url(#lugar-barra-recorte)"/>' +
        '<line class="lugar__barra-alto" x1="' + px(KA).toFixed(1) + '" x2="' + px(KA).toFixed(1) + '" y1="0" y2="44"/>' +
        '<line class="lugar__barra-cursor" x1="0" x2="0" y1="0" y2="44"/></svg>' +
        '<ol class="lugar__barra-hitos">' + principales.map(function (h) { return '<li style="left:' + (h.km / S.total * 100).toFixed(2) + '%"><button type="button" data-km="' + h.km + '" aria-label="Ir a ' + esc(h.nombre) + ', km ' + coma(h.km) + '"><span>' + esc(h.tipo === 'lago' ? h.corto : h.nombre) + '</span></button></li>'; }).join('') + '</ol>';
    })();
    var cursorBarra = elBarra.querySelector('.lugar__barra-recorte'), lineaBarra = elBarra.querySelector('.lugar__barra-cursor');
    elBarra.addEventListener('click', function (e) { var b = e.target.closest('button[data-km]'); if (b) irA(+b.dataset.km); });

    /* ---------- scroll, bucle y calidad ---------- */
    var pObj = 0, pAct = -1, raf = 0, enVista = false, tPrev = 0, muestras = [], fpsEl = null;
    if (o.fps) { fpsEl = document.createElement('div'); fpsEl.className = 'lugar__fps'; escenario.appendChild(fpsEl); }
    function progreso() {
      var r = pista.getBoundingClientRect(), arriba = parseFloat(getComputedStyle(escenario).top) || 0, alto = escenario.offsetHeight;
      return lim((arriba - r.top) / Math.max(1, r.height - alto), 0, 1);
    }
    function pedir() { if (!raf && vivo && enVista) raf = requestAnimationFrame(cuadro); }
    function cuadro(t) {
      raf = 0; if (!vivo) return;
      pObj = progreso();
      var dt = tPrev ? Math.min(0.1, (t - tPrev) / 1000) : 0.016; tPrev = t;
      if (pAct < 0) pAct = pObj;
      var moviendo = Math.abs(pObj - pAct) > 0.00005;
      pAct += (pObj - pAct) * (1 - Math.exp(-dt * 7));
      if (Math.abs(pObj - pAct) < 0.00005) pAct = pObj;
      pose(pAct);
      var km = kmDe(pAct), pt = ptEn(km);
      marca.position.set(pt.x, pt.y + 3, pt.z); marca.visible = pAct > P_CASA * 0.6;
      ponerAndado(km);
      cupula.position.copy(camara.position); estrellas.position.copy(camara.position);
      disco.position.copy(camara.position).addScaledVector(DIR_SOL, 50000); disco.scale.setScalar(5200);
      lunaSp.position.copy(camara.position).addScaledVector(DIR_LUNA, 50000); lunaSp.scale.setScalar(2600);
      camara.updateMatrixWorld();
      pedirDetalle(camara.position);
      ponerRotulos(km, pAct);
      renderer.render(escena, camara);
      ponerContador(km);
      // calidad automática: si los cuadros pasan de ~31 ms de media con el scroll en marcha, un escalón abajo
      if (moviendo && dt > 0 && dt < 0.1) { muestras.push(dt); if (muestras.length > 45) muestras.shift(); }
      if (muestras.length === 45) {
        var media = muestras.reduce(function (a, b) { return a + b; }, 0) / 45;
        if (media > 0.031 && calidad > 0) { calidad--; muestras.length = 0; aplicarCalidad(); }
      }
      if (fpsEl) fpsEl.textContent = 'fps ' + (muestras.length ? Math.round(muestras.length / muestras.reduce(function (a, b) { return a + b; }, 0)) : '–') + ' · calidad ' + calidad + ' · dpr ' + dprDe().toFixed(2) + ' · ' + Math.round(renderer.info.render.triangles / 1000) + 'k tri · cám ' + Math.round(camara.position.y - hAt(camara.position.x, camara.position.z)) + ' m · km ' + coma(km, 2) + ' · sol ' + Math.round(solAhora.azimut) + '°/' + solAhora.altura.toFixed(1) + '°';
      if (Math.abs(pObj - pAct) > 0.00005) pedir(); else tPrev = 0;
    }
    function aplicarCalidad() {
      renderer.setPixelRatio(dprDe());
      tam();
      if (calidad <= 1 && rMalla !== r40) { rMalla = r40; hMalla = superficie(r40); construirValle(r40); apoyarRuta(); claveSombra = ''; recalcularLuz(); }
      pedir();
    }
    function tam() {
      var w = escenario.clientWidth, h = escenario.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camara.aspect = w / h; camara.fov = w / h < 0.8 ? 62 : 50; camara.updateProjectionMatrix();
      pedir();
    }
    // detalle de la ortofoto: los bloques de 1 km a menos de 1,8 km de la cámara (de dos en dos)
    var pidiendo = 0;
    function pedirDetalle(c) {
      if (ligera || pidiendo >= 2) return;
      var mejor = null, dm = 1800;
      teselas.forEach(function (t) {
        if (!t.bloque || t.detalle || t.pidiendo) return;
        var d = Math.hypot(t.cx - c.x, t.cz - c.z); if (d < dm) { dm = d; mejor = t; }
      });
      if (!mejor) return;
      mejor.pidiendo = true; pidiendo++;
      textura(mejor.bloque.archivo).then(function (tx) {
        pidiendo--; if (!vivo) return;
        renderer.initTexture(tx);
        teselas.forEach(function (t) { if (t.bloque === mejor.bloque) { t.detalle = tx; t.mesh.material.map = tx; t.mesh.material.needsUpdate = true; } });
        pedir();
      }).catch(function () { pidiendo--; });
    }
    function irA(km) {
      var p = pDe(lim(km, 0, S.total));
      var r = pista.getBoundingClientRect(), arriba = parseFloat(getComputedStyle(escenario).top) || 0;
      window.scrollTo({ top: window.scrollY + r.top - arriba + p * (r.height - escenario.offsetHeight) + 1, behavior: o.movimiento ? 'smooth' : 'auto' });
    }

    /* ---------- arranque ---------- */
    var io = new IntersectionObserver(function (ents) { enVista = ents[0].isIntersecting; if (enVista) pedir(); });
    var alScroll = function () { pedir(); };
    var ro = new ResizeObserver(function () { tam(); });
    var reloj = 0;
    function perder(e) { if (e) e.preventDefault(); if (vivo) { destruir(); o.alPerder(); } }
    lienzo.addEventListener('webglcontextlost', perder);

    function estado() {
      var media = null;
      if (sombraValle) { var t = 0; for (var k = 0; k < sombraValle.length; k++) t += sombraValle[k]; media = t / sombraValle.length; }
      return {
        calidad: calidad, p: pAct, km: kmDe(Math.max(0, pAct)), triangulos: renderer.info.render.triangles, llamadas: renderer.info.render.calls,
        cam: [camara.position.x, camara.position.y, camara.position.z], hCam: camara.position.y - hAt(camara.position.x, camara.position.z),
        luz: luzLista, bloques: teselas.filter(function (t) { return t.detalle; }).length, conBloque: teselas.filter(function (t) { return t.bloque; }).length, teselas: teselas.length, sombraMedia: media,
        sol: { azimut: solAhora.azimut, altura: solAhora.altura }, edificios: E.edificios.length, casa: !!casaInfo, piezasCasa: grupoCasa.children.length,
        malla: rMalla ? rMalla.paso : null, marca: [marca.position.x, marca.position.y, marca.position.z],
        rotulos: rotulos.filter(function (r) { return r.ve; }).map(function (r) { return r.h.nombre; }),
        orillas: lagos.filter(function (l) { return l.linea.visible; }).map(function (l) { return l.l.nombre; }),
        lagos: lagos.map(function (l) { return { nombre: l.l.nombre, y: l.mesh.position.y, color: '#' + l.mat.color.getHexString() }; }),
        poseA: [poseA.c.x, poseA.c.y, poseA.c.z], poseF: [poseF.c.x, poseF.c.y, poseF.c.z],
        railMin: RAIL.km.reduce(function (m, _, i) { return Math.min(m, RAIL.cy[i] - hAt(RAIL.cx[i], RAIL.cz[i])); }, 1e9),
        railMax: RAIL.km.reduce(function (m, _, i) { return Math.max(m, RAIL.cy[i] - hAt(RAIL.cx[i], RAIL.cz[i])); }, -1e9),
      };
    }
    function destruir() {
      if (!vivo) return; vivo = false;
      cancelAnimationFrame(raf); clearInterval(reloj);
      io.disconnect(); ro.disconnect(); window.removeEventListener('scroll', alScroll);
      lienzo.removeEventListener('webglcontextlost', perder);
      if (calculando) calculando.cancelado = true;
      escena.traverse(function (x) { if (x.geometry) x.geometry.dispose(); if (x.material) (Array.isArray(x.material) ? x.material : [x.material]).forEach(function (m) { m.dispose(); }); });
      tirar.forEach(function (t) { try { t.dispose(); } catch (e) { /* ya */ } });
      renderer.dispose();
      if (fpsEl) fpsEl.remove();
      capaRotulos.innerHTML = '';
    }

    var cuales = ligera ? 'baja' : 'alta';
    var infoMalla = ligera ? E.alturas.valle40 : E.alturas.valle20;
    return Promise.all([
      cargarAlturas(infoMalla),
      ligera ? null : cargarAlturas(E.alturas.valle40),
      cargarAlturas(E.alturas.pueblo),
      cargarAlturas(E.alturas.lejos),
      textura(E.orto.base[cuales]),
      textura(E.orto.pueblo[cuales]),
      textura(E.orto.lejos.archivo),
    ]).then(function (r) {
      if (!vivo) throw new Error('destruido');
      rMalla = r[0]; r40 = r[1] || r[0]; rLejos = r[3];
      hMalla = superficie(rMalla);
      baseTex = r[4]; puebloTex = r[5];
      construirValle(rMalla);
      construirParche(r[2]);
      construirAnillo(rLejos, r[6]);
      materiales();
      construirCasa();
      construirHorreo();
      alturaEdificios = construirPueblo();
      construirLagos();
      construirRuta();
      construirRail(); prepararPoses();
      renderer.setPixelRatio(dprDe()); tam();
      [r[4], r[5], r[6]].forEach(function (t) { renderer.initTexture(t); });
      return recalcularLuz();
    }).then(function () {
      if (!vivo) throw new Error('destruido');
      io.observe(pista); ro.observe(escenario);
      window.addEventListener('scroll', alScroll, { passive: true });
      reloj = setInterval(function () { calcularCielo(); recalcularLuz(); }, 60000);
      enVista = true; pedir();
      return { destruir: destruir, irA: irA, estado: estado };
    }).catch(function (err) { destruir(); throw err; });
  }

  SAL.lugar = {
    montar: montar,
    // para las pruebas (scripts/lugar-prueba.mjs) y para Web (mismas fórmulas del sol)
    _util: { sol: sol, luna: luna, cieloPara: cieloPara, fraseCielo: fraseCielo, recorrido: recorrido, lectura: lectura, sombraRelieve: sombraRelieve, muestreador: muestreador },
  };
})();
