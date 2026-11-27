/* Lagos de Saliencia · «Ver fechas»: el SIMULADOR de reservas (no tienen motor propio: solo Booking). Contrato:
   Saliencia.reserva.montar(el, { movimiento, densidad, webgl }) → { destruir(), apto(id), estado(), elegir(a, b) }.
   El HTML que ya tiene el (un enlace a Booking por apartamento) es el respaldo. Receta de ../apartamentos-el-valledor-allande-web.
   DEMOSTRACIÓN, marcada en la página: los días ocupados son de ejemplo (siempre los mismos para cada apartamento y mes),
   no envía nada y no pide datos personales. Lo real: los cinco apartamentos, su color, su precio por noche (100 / 140 €,
   de su web) y cuántas personas caben. Supuesto marcado (a PENDIENTES.md): estancia mínima de 2 noches.
   Al terminar, «Seguir en Booking» abre la ficha real del apartamento con las fechas y las personas ya puestas
   (?checkin=AAAA-MM-DD&checkout=…&group_adults=…&no_rooms=1#room_<id>); y para pedir directo, teléfono y un mailto
   con las fechas escritas. */
(function (w, d) {
  'use strict';
  var S = (w.Saliencia = w.Saliencia || {});
  var MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  var DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  var SEM = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
  var DIA = 86400000;
  var clave = function (t) { var f = new Date(t); return f.getUTCFullYear() + '-' + String(f.getUTCMonth() + 1).padStart(2, '0') + '-' + String(f.getUTCDate()).padStart(2, '0'); };
  var largo = function (t) { var f = new Date(t); return DIAS[f.getUTCDay()] + ' ' + f.getUTCDate() + ' de ' + MESES[f.getUTCMonth()]; };
  var corto = function (t) { var f = new Date(t); return f.getUTCDate() + ' de ' + MESES[f.getUTCMonth()]; };
  var euros = function (n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' €'; };
  var desdeClave = function (k) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(k); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : null; };

  /* ocupación de EJEMPLO: estancias de 2 a 6 noches con huecos, sembradas por apartamento (siempre las mismas) */
  function ejemplo(id, desde, hasta) {
    var sem = 7; for (var i = 0; i < id.length; i++) sem = (sem * 31 + id.charCodeAt(i)) % 2147483647;
    var azar = function () { sem = (sem * 16807) % 2147483647; return sem / 2147483647; };
    var oc = {}, t = desde - 20 * DIA + Math.floor(azar() * 5) * DIA;
    while (t < hasta) {
      var f = new Date(t), verano = f.getUTCMonth() === 7 || f.getUTCMonth() === 6, finde = f.getUTCDay() === 5 || f.getUTCDay() === 6;
      var noches = 2 + Math.floor(azar() * (verano ? 5 : 3));
      for (var k = 0; k < noches; k++) oc[clave(t + k * DIA)] = 1;
      t += (noches + (verano ? 1 : finde ? 3 : 2) + Math.floor(azar() * (verano ? 4 : 9))) * DIA;
    }
    return oc;
  }

  function montar(el) {
    var nodo = d.getElementById('datos-reserva');
    if (!nodo) throw new Error('sin datos de la reserva');
    var R = JSON.parse(nodo.textContent);
    var respaldo = el.innerHTML;
    var hoyD = S.ahora ? S.ahora() : new Date();
    var m = S.madrid ? S.madrid(hoyD) : { anio: hoyD.getFullYear(), mes: hoyD.getMonth() + 1, dia: hoyD.getDate() };
    var HOY = Date.UTC(m.anio, m.mes - 1, m.dia);
    var MES0 = Date.UTC(m.anio, m.mes - 1, 1);
    var LIMITE = Date.UTC(m.anio, m.mes - 1 + 12, 1);
    var ocup = {};
    R.apartamentos.forEach(function (a) { ocup[a.id] = ejemplo(a.id, HOY, LIMITE + 40 * DIA); });
    var est = { apto: R.apartamentos[0].id, mes0: MES0, entrada: null, salida: null, personas: 2, aviso: '' };
    var ap = function () { return R.apartamentos.filter(function (a) { return a.id === est.apto; })[0]; };
    var MIN = R.minimoNoches;

    var raiz = d.createElement('div');
    raiz.className = 'sim__in';
    raiz.innerHTML =
      '<fieldset class="sim__aptos"><legend>Apartamento</legend>' + R.apartamentos.map(function (a, i) {
        return '<label class="sim__apto" data-color="' + a.color + '"' + (a.abuhardillado ? ' data-buhardilla' : '') + (a.rayas ? ' data-rayas' : '') + '><i aria-hidden="true"></i><input type="radio" name="sim-apto" value="' + a.id + '"' + (i === 0 ? ' checked' : '') + '><span><b>' + a.nombre + '</b><small>' + a.personas + ' pers. · ' + a.precio + ' €</small></span></label>';
      }).join('') + '</fieldset>' +
      '<div class="sim__nav"><button type="button" data-mes="-1" aria-label="Mes anterior"><svg class="ico" width="20" height="20" aria-hidden="true" style="transform:scaleX(-1)"><use href="#i-flecha" width="20" height="20"/></svg></button>' +
      '<p class="sim__aviso" aria-live="polite"></p>' +
      '<button type="button" data-mes="1" aria-label="Mes siguiente"><svg class="ico" width="20" height="20" aria-hidden="true"><use href="#i-flecha" width="20" height="20"/></svg></button></div>' +
      '<div class="sim__meses"></div>' +
      '<p class="sim__leyenda"><span><i class="l-libre"></i>Libre</span><span><i class="l-ocupado"></i>Ocupado (de ejemplo)</span><span><i class="l-elegido"></i>Tus fechas</span></p>' +
      '<section class="resumen" aria-labelledby="t-resumen"><h3 id="t-resumen">Tu estancia</h3><div class="resumen__cuerpo" aria-live="polite"></div></section>';
    el.innerHTML = '';
    el.appendChild(raiz);
    el.classList.add('es-vivo');
    var meses = raiz.querySelector('.sim__meses'), aviso = raiz.querySelector('.sim__aviso'), cuerpo = raiz.querySelector('.resumen__cuerpo');
    var focoDia = null;

    function libre(t) { return t >= HOY && !ocup[est.apto][clave(t)]; }
    function nochesLibres(a, b) { for (var t = a; t < b; t += DIA) if (!libre(t)) return false; return true; }
    function mesHtml(m0) {
      var f = new Date(m0), anio = f.getUTCFullYear(), mes = f.getUTCMonth();
      var primero = (new Date(Date.UTC(anio, mes, 1)).getUTCDay() + 6) % 7, dias = new Date(Date.UTC(anio, mes + 1, 0)).getUTCDate();
      var h = '<div class="mes"><h3>' + MESES[mes] + ' ' + anio + '</h3><div class="mes__sem" aria-hidden="true">' + SEM.map(function (s) { return '<span>' + s + '</span>'; }).join('') + '</div><div class="mes__dias" role="group" aria-label="' + MESES[mes] + ' de ' + anio + '">';
      for (var i = 0; i < primero; i++) h += '<span aria-hidden="true"></span>';
      for (var dd = 1; dd <= dias; dd++) {
        var t = Date.UTC(anio, mes, dd), k = clave(t);
        var pasado = t < HOY, ocupado = !pasado && ocup[est.apto][k];
        var cls = 'dia', estado = 'libre';
        if (pasado) { cls += ' es-pasado'; estado = 'ya pasó'; }
        else if (ocupado) { cls += ' es-ocupado'; estado = 'ocupado (de ejemplo)'; }
        if (t === HOY) cls += ' es-hoy';
        if (est.entrada === t) { cls += ' es-entrada'; estado += ', tu entrada'; }
        if (est.salida === t) { cls += ' es-salida'; estado += ', tu salida'; }
        if (est.entrada && est.salida && t > est.entrada && t < est.salida) cls += ' es-rango';
        // el día de salida puede ser uno ocupado (se sale por la mañana): solo cuenta la noche anterior
        var dis = pasado || (ocupado && !(est.entrada && !est.salida && t > est.entrada && nochesLibres(est.entrada, t)));
        h += '<button type="button" class="' + cls + '" data-t="' + t + '" data-dia="' + k + '" tabindex="-1"' + (dis ? ' aria-disabled="true"' : '') + ' aria-label="' + largo(t) + ': ' + estado + '">' + dd + '</button>';
      }
      return h + '</div></div>';
    }
    function pintarMeses() {
      var f0 = new Date(est.mes0), m2 = Date.UTC(f0.getUTCFullYear(), f0.getUTCMonth() + 1, 1);
      meses.innerHTML = mesHtml(est.mes0) + mesHtml(m2);
      raiz.querySelector('[data-mes="-1"]').disabled = est.mes0 <= MES0;
      raiz.querySelector('[data-mes="1"]').disabled = m2 >= LIMITE - DIA;
      var cand = meses.querySelector('.dia.es-entrada') || meses.querySelector('.dia:not([aria-disabled])');
      if (cand) cand.tabIndex = 0;
      if (focoDia) { var b = meses.querySelector('.dia[data-t="' + focoDia + '"]'); if (b) { meses.querySelectorAll('.dia').forEach(function (x) { x.tabIndex = -1; }); b.tabIndex = 0; b.focus(); } focoDia = null; }
    }
    function urlBooking(a, n) {
      if (!n) return R.booking + '#room_' + a.room;
      var q = '?checkin=' + clave(est.entrada) + '&checkout=' + clave(est.salida) + '&group_adults=' + est.personas + '&no_rooms=1&group_children=0';
      return R.booking + q + '#room_' + a.room;
    }
    function pintarResumen() {
      var a = ap(), n = est.entrada && est.salida ? Math.round((est.salida - est.entrada) / DIA) : 0;
      var lineas = '';
      if (n) {
        lineas = '<dl class="resumen__lineas"><div><dt>' + n + ' noches × ' + a.precio + ' €</dt><dd>' + euros(n * a.precio) + '</dd></div></dl>' +
          '<p class="resumen__total"><span>Total orientativo</span><b class="cifra">' + euros(n * a.precio) + '</b></p>';
      }
      var estado = !est.entrada ? 'Elige el día de entrada en el calendario.' : !est.salida ? 'Entrada el ' + largo(est.entrada) + '. Ahora, el día de salida.' : 'Del ' + largo(est.entrada) + ' al ' + largo(est.salida) + '.';
      var asunto = 'Reserva en el ' + a.nombre + (n ? ': del ' + corto(est.entrada) + ' al ' + corto(est.salida) : '');
      var texto = 'Hola. Me gustaría reservar el apartamento ' + a.nombre + (n ? ' del ' + largo(est.entrada) + ' al ' + largo(est.salida) + ' (' + n + ' noches)' : '') + ' para ' + est.personas + (est.personas === 1 ? ' persona' : ' personas') + '. ¿Está libre?';
      var mail = 'mailto:' + R.contacto.correo + '?subject=' + encodeURIComponent(asunto) + '&body=' + encodeURIComponent(texto);
      cuerpo.innerHTML = '<p class="resumen__apto"><b>' + a.nombre + '</b> · <span class="cifra">' + a.precio + '</span> € la noche</p>' +
        '<p class="resumen__estado">' + estado + '</p>' +
        '<div class="resumen__personas"><span id="t-personas">Personas</span><span class="paso"><button type="button" data-personas="-1" aria-label="Una persona menos"' + (est.personas <= 1 ? ' disabled' : '') + '>−</button><output aria-labelledby="t-personas">' + est.personas + '</output><button type="button" data-personas="1" aria-label="Una persona más"' + (est.personas >= a.personas ? ' disabled' : '') + '>+</button></span></div>' +
        lineas +
        '<ul class="resumen__supuestos"><li>Supuesto de la demostración: estancia mínima de ' + MIN + ' noches.</li><li>Precio por noche de su web; el definitivo, en Booking.</li><li>Caben hasta ' + a.personas + ' personas.</li></ul>' +
        '<p class="resumen__acc"><a class="btn btn--apto" id="sim-booking" href="' + urlBooking(a, n) + '" target="_blank" rel="noopener">Seguir en Booking<span class="vh"> (se abre en otra pestaña)</span></a>' +
        '<a class="btn btn--linea-apto" id="sim-correo" href="' + mail + '">Pedirlo por correo</a></p>' +
        '<p class="fino">O llama al <a class="cifra" href="tel:' + R.contacto.tel + '">' + R.contacto.telTxt + '</a>. El correo se abre en tu programa con las fechas ya escritas: lo envías tú.</p>';
    }
    function pintar() {
      el.dataset.color = ap().color;
      pintarMeses(); pintarResumen(); aviso.textContent = est.aviso;
    }
    function elegirDia(t) {
      est.aviso = '';
      if (t < HOY) return;
      if (!est.entrada || est.salida || t <= est.entrada) {
        if (!libre(t)) { est.aviso = 'Ese día está ocupado (de ejemplo): elige otro.'; pintar(); return; }
        est.entrada = t; est.salida = null;
      } else {
        if (!nochesLibres(est.entrada, t)) { est.aviso = 'Entre esas fechas hay noches ocupadas (de ejemplo).'; if (libre(t)) est.entrada = t; pintar(); return; }
        var n = Math.round((t - est.entrada) / DIA);
        if (n < MIN) { est.aviso = 'La estancia mínima es de ' + MIN + ' noches (supuesto de la demostración).'; pintar(); return; }
        est.salida = t;
      }
      pintar();
    }
    function cambiarApto(id, conAviso) {
      est.apto = id; est.entrada = null; est.salida = null;
      var a = ap(); est.personas = Math.min(Math.max(est.personas, 1), a.personas);
      raiz.querySelectorAll('input[name="sim-apto"]').forEach(function (i) { i.checked = i.value === id; });
      est.aviso = conAviso ? 'Calendario del ' + a.nombre + '.' : '';
      pintar();
    }
    var alClic = function (e) {
      var b = e.target.closest('.dia');
      if (b && b.getAttribute('aria-disabled') !== 'true') { focoDia = +b.dataset.t; elegirDia(+b.dataset.t); return; }
      var mm = e.target.closest('[data-mes]');
      if (mm && !mm.disabled) { var f = new Date(est.mes0); est.mes0 = Date.UTC(f.getUTCFullYear(), f.getUTCMonth() + +mm.dataset.mes, 1); pintar(); return; }
      var p = e.target.closest('[data-personas]');
      if (p && !p.disabled) { est.personas += +p.dataset.personas; pintarResumen(); var q = cuerpo.querySelector('[data-personas="' + p.dataset.personas + '"]'); (q.disabled ? cuerpo.querySelector('[data-personas]:not([disabled])') : q).focus(); }
    };
    var alCambio = function (e) { if (e.target.name === 'sim-apto') cambiarApto(e.target.value, true); };
    var alTecla = function (e) {
      var b = e.target.closest('.dia');
      if (!b) return;
      var paso = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
      if (!paso) return;
      e.preventDefault();
      var todos = Array.prototype.slice.call(meses.querySelectorAll('.dia'));
      var i = todos.indexOf(b) + paso;
      if (i < 0 || i >= todos.length) return;
      b.tabIndex = -1; todos[i].tabIndex = 0; todos[i].focus();
    };
    el.addEventListener('click', alClic);
    el.addEventListener('change', alCambio);
    el.addEventListener('keydown', alTecla);
    pintar();
    if (S.aptoPedido) { cambiarApto(S.aptoPedido, true); S.aptoPedido = null; }
    el.dataset.montado = '1';

    return {
      apto: function (id) { if (R.apartamentos.some(function (a) { return a.id === id; })) cambiarApto(id, true); },
      estado: function () { return { apto: est.apto, entrada: est.entrada && clave(est.entrada), salida: est.salida && clave(est.salida), personas: est.personas, ocupados: Object.keys(ocup[est.apto]) }; },
      // para las pruebas: elige entrada y salida como lo haría un clic (y mueve el calendario a ese mes)
      elegir: function (a, b) { var ta = desdeClave(a); var f = new Date(ta); est.mes0 = Date.UTC(f.getUTCFullYear(), f.getUTCMonth(), 1); est.entrada = null; est.salida = null; elegirDia(ta); if (b) elegirDia(desdeClave(b)); return this.estado(); },
      personas: function (n) { est.personas = n; pintarResumen(); },
      destruir: function () { el.removeEventListener('click', alClic); el.removeEventListener('change', alCambio); el.removeEventListener('keydown', alTecla); el.classList.remove('es-vivo'); el.innerHTML = respaldo; delete el.dataset.montado; delete el.dataset.color; },
    };
  }
  S.reserva = { montar: montar };
})(window, document);
