/* Lagos de Saliencia · «Desde la casa»: el tiempo como bandas. Contrato: Saliencia.distancias.montar(el, op) → { destruir() }.
   El respaldo (sin JS) es la tabla. Con JS: «Tengo 30 min / 1 hora / medio día» o el deslizador fijan cuánto tiempo de
   coche tienes (de ida); cada sitio es una banda tan larga como lo que se tarda (OSRM, nunca a ojo) y las que caben en tu
   tiempo se pintan de azul. Al elegir un sitio, su ficha: minutos, km, carreteras y la ruta en Google Maps.
   Todo es contenido: funciona igual con movimiento reducido (solo se apagan las transiciones, en el CSS). */
(function (w, d) {
  'use strict';
  var S = (w.Saliencia = w.Saliencia || {});
  var TOPE = 120;
  var ATAJOS = [[30, 'Tengo 30 min'], [60, 'Tengo 1 hora'], [90, 'Tengo medio día']];
  var num = function (n) { return String(n).replace('.', ','); };
  var kmTxt = function (v) { return v < 30 ? num((Math.round(v * 10) / 10).toFixed(1)).replace(/,0$/, '') : String(Math.round(v)); };
  var tiempoTxt = function (m) { return m >= 60 ? Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + String(m % 60).padStart(2, '0') + ' min' : '') : m + ' min'; };
  var limiteTxt = function (m) { return m >= 60 ? (m === 60 ? '1 hora' : tiempoTxt(m)) : m + ' min'; };
  var esc = function (s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); };

  function montar(el) {
    var nodo = d.getElementById('datos-distancias');
    if (!nodo) throw new Error('sin datos de distancias');
    var D = JSON.parse(nodo.textContent);
    var respaldo = el.innerHTML;
    var sitios = D.sitios.slice().sort(function (a, b) { return a.min - b.min; });
    var est = { lim: 60, elegido: sitios[0].id };
    el.innerHTML =
      '<div class="tiempo__mando">' +
      '<p class="tiempo__cuanto"><label for="tiempo-min">Tengo</label> <output id="tiempo-salida" for="tiempo-min"></output> de coche, de ida</p>' +
      '<div><div class="tiempo__atajos" role="group" aria-label="Atajos de tiempo">' + ATAJOS.map(function (a) { return '<button type="button" data-min="' + a[0] + '" aria-pressed="false">' + a[1] + '</button>'; }).join('') + '</div>' +
      '<input class="tiempo__deslizador" type="range" id="tiempo-min" min="10" max="' + TOPE + '" step="5" value="' + est.lim + '" aria-describedby="tiempo-resumen"></div>' +
      '</div>' +
      '<p class="tiempo__resumen" id="tiempo-resumen" aria-live="polite"></p>' +
      '<div class="tiempo__ejes" aria-hidden="true" style="--tope:' + TOPE + '">' + [0, 30, 60, 90, 120].map(function (m) { return '<span style="--m:' + m + '">' + (m ? tiempoTxt(m) : '0') + '</span>'; }).join('') + '</div>' +
      '<ol class="tiempo__lista" style="--tope:' + TOPE + '">' + sitios.map(function (s) {
        return '<li><button type="button" class="tiempo__fila" data-sitio="' + s.id + '" aria-pressed="false" style="--min:' + Math.min(s.min, TOPE) + '">' +
          '<span class="tiempo__nombre">' + esc(s.nombre) + '<small>' + esc(s.tipo) + '</small></span>' +
          '<span class="tiempo__pista"><span class="tiempo__banda cifra">' + tiempoTxt(s.min) + '</span></span><span class="vh tiempo__estado"></span></button></li>';
      }).join('') + '</ol>' +
      '<div class="tiempo__ficha" id="tiempo-ficha" aria-live="polite"></div>';
    el.classList.add('es-vivo');
    var lista = el.querySelector('.tiempo__lista'), rango = el.querySelector('#tiempo-min');

    function pintar() {
      lista.style.setProperty('--lim', est.lim);
      el.querySelector('#tiempo-salida').textContent = limiteTxt(est.lim);
      var caben = 0;
      el.querySelectorAll('.tiempo__fila').forEach(function (f) {
        var s = sitios.filter(function (x) { return x.id === f.dataset.sitio; })[0], dentro = s.min <= est.lim;
        if (dentro) caben++;
        f.classList.toggle('fuera', !dentro);
        f.querySelector('.tiempo__estado').textContent = dentro ? ', te da tiempo' : ', no te da tiempo';
        f.setAttribute('aria-pressed', String(f.dataset.sitio === est.elegido));
      });
      el.querySelectorAll('.tiempo__atajos button').forEach(function (b) { b.setAttribute('aria-pressed', String(+b.dataset.min === est.lim)); });
      el.querySelector('#tiempo-resumen').textContent = 'Con ' + limiteTxt(est.lim) + ' de coche llegas a ' + caben + ' de los ' + sitios.length + ' sitios.' + (est.lim === 90 ? ' Medio día: hasta hora y media de ida, para volver con luz.' : '');
      var s = sitios.filter(function (x) { return x.id === est.elegido; })[0];
      var c = D.casa;
      var gm = 'https://www.google.com/maps/dir/?api=1&origin=' + c.lat + ',' + c.lon + '&destination=' + s.lat + ',' + s.lon + '&travelmode=driving';
      el.querySelector('#tiempo-ficha').innerHTML = '<div><h3>' + esc(s.nombre) + '</h3><p>' + esc(s.tipo) + '</p>' +
        '<p class="cifras"><span class="cifra">' + tiempoTxt(s.min) + '</span> en coche · <span class="cifra">' + kmTxt(s.km) + ' km</span>' + (s.carreteras && s.carreteras.length ? ' · por la ' + s.carreteras.slice(0, 3).join(', ') : '') + '</p></div>' +
        '<a class="btn btn--acento" href="' + gm + '" target="_blank" rel="noopener">La ruta en Google Maps<span class="vh"> (se abre en otra pestaña)</span></a>';
    }
    var alClic = function (e) {
      var a = e.target.closest('.tiempo__atajos button');
      if (a) { est.lim = +a.dataset.min; rango.value = est.lim; pintar(); return; }
      var f = e.target.closest('.tiempo__fila');
      if (f) { est.elegido = f.dataset.sitio; pintar(); }
    };
    var alRango = function () { est.lim = +rango.value; pintar(); };
    el.addEventListener('click', alClic);
    rango.addEventListener('input', alRango);
    pintar();
    el.dataset.montado = '1';
    return {
      fijar: function (m) { est.lim = m; rango.value = m; pintar(); },
      elegir: function (id) { est.elegido = id; pintar(); },
      destruir: function () { el.removeEventListener('click', alClic); el.classList.remove('es-vivo'); el.innerHTML = respaldo; delete el.dataset.montado; },
    };
  }
  S.distancias = { montar: montar };
})(window, document);
