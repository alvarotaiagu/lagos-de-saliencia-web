/* Lagos de Saliencia · portada «Cada uno, su color». Contrato: Saliencia.portada.montar(el, { movimiento, densidad,
   webgl }) → { destruir() }. El HTML que ya tiene el (cinco enlaces quietos) es el respaldo: es lo que queda sin JS y con
   movimiento reducido (encargo).
   1. Las cinco bandas pasan a ser una lista de botones. La que tienes debajo (ratón), la que tocas (dedo) o la que abres
      con Intro (teclado) se abre: las otras ceden sitio y la abierta enseña su ficha (nombre, cifras, una foto suya como
      una ventana de la galería, «Ver el apartamento» y «Ver fechas»). Arrastrando en horizontal se recorren las cinco.
      Al salir o soltar fuera, vuelven a su reposo. Flechas para moverse, Intro para abrir, Escape para cerrar.
   2. Versión «Color» (no la sobria): al bajar, las cinco bandas se estrechan hasta quedarse como un muestrario de cinco
      colores (a la derecha en el ordenador, abajo en el móvil) que acompaña a los apartamentos y marca el que se ve.
      Es una capa pegajosa dentro de .color; un rAF por fotograma de scroll, solo transform/tamaño de cinco cajas. */
(function (w, d) {
  'use strict';
  var S = (w.Saliencia = w.Saliencia || {});
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var suave = function (t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; };

  function montar(el, op) {
    var lista = el.querySelector('.bandas');
    if (!lista) throw new Error('portada: sin bandas');
    if (!op.movimiento) return { destruir: function () {}, quieto: true };
    var respaldo = lista.innerHTML;
    var bandas = Array.prototype.slice.call(lista.querySelectorAll('.banda'));
    var botones = [], fichas = [], plantillas = [];
    bandas.forEach(function (b, i) {
      var a = b.querySelector('.banda__enlace');
      var btn = d.createElement('button');
      btn.type = 'button';
      btn.className = 'banda__boton';
      btn.innerHTML = a.innerHTML;
      btn.setAttribute('aria-expanded', 'false');
      btn.setAttribute('aria-controls', 'ficha-' + b.dataset.apto);
      btn.tabIndex = i === 0 ? 0 : -1;
      a.replaceWith(btn);
      botones.push(btn);
      plantillas.push(b.querySelector('template'));
      fichas.push(null);
    });
    var ayuda = el.querySelector('#bandas-ayuda');
    if (ayuda) ayuda.hidden = false;
    lista.classList.add('es-viva');

    // las fichas se construyen al primer gesto (así sus fotos no compiten con la carga de la página)
    var hechas = false;
    function construir() {
      if (hechas) return;
      hechas = true;
      bandas.forEach(function (b, i) {
        var f = plantillas[i].content.firstElementChild.cloneNode(true);
        f.inert = true;
        b.appendChild(f);
        fichas[i] = f;
      });
    }

    var abierta = -1;
    function abrir(i) {
      construir();
      if (i === abierta) return;
      abierta = i;
      lista.classList.toggle('hay-abierta', i >= 0);
      bandas.forEach(function (b, k) {
        var si = k === i;
        b.classList.toggle('esta-abierta', si);
        botones[k].setAttribute('aria-expanded', String(si));
        if (fichas[k]) fichas[k].inert = !si;
      });
    }
    var cerrar = function () { abrir(-1); };
    var indiceDe = function (t) { var b = t && t.closest ? t.closest('.banda') : null; return b ? bandas.indexOf(b) : -1; };
    var apilado = function () { return getComputedStyle(lista).flexDirection === 'column'; };

    // ratón: abre la que tienes debajo (con una pizca de intención), vuelve al reposo al salir
    var tHover = 0, tSalir = 0, ultimoTipo = 'mouse';
    function alMover(e) {
      ultimoTipo = e.pointerType;
      if (e.pointerType === 'mouse') {
        clearTimeout(tSalir);
        var i = indiceDe(e.target);
        if (i < 0 || i === abierta) return;
        clearTimeout(tHover);
        tHover = setTimeout(function () { abrir(i); }, abierta < 0 ? 70 : 40);
        return;
      }
      if (arr && arr.id === e.pointerId) {
        var dx = e.clientX - arr.x, dy = e.clientY - arr.y;
        if (!arr.horizontal && Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy)) arr.horizontal = true;
        if (arr.horizontal && !apilado()) {
          // bandas de lado: la que queda bajo el dedo se abre
          var j = indiceDe(d.elementFromPoint(e.clientX, e.clientY));
          if (j >= 0) abrir(j);
        }
      }
    }
    function alSalir(e) { if (e.pointerType !== 'mouse') return; clearTimeout(tHover); tSalir = setTimeout(cerrar, 140); }
    // dedo: arrastrar en horizontal recorre las cinco (touch-action: pan-y deja el scroll vertical a la página)
    var arr = null, tocadoAhora = 0;
    function alBajar(e) {
      ultimoTipo = e.pointerType;
      construir();
      if (e.pointerType === 'mouse') return;
      arr = { id: e.pointerId, x: e.clientX, y: e.clientY, horizontal: false };
    }
    function alSoltar(e) {
      if (!arr || arr.id !== e.pointerId) return;
      var dx = e.clientX - arr.x;
      if (arr.horizontal && apilado() && Math.abs(dx) > 40) {
        var i = abierta < 0 ? (dx < 0 ? 0 : bandas.length - 1) : (abierta + (dx < 0 ? 1 : -1) + bandas.length) % bandas.length;
        abrir(i);
        tocadoAhora = Date.now();
      } else if (arr.horizontal) tocadoAhora = Date.now();
      arr = null;
    }
    function alCancelar() { arr = null; }
    function alClic(e) {
      var btn = e.target.closest('.banda__boton');
      if (!btn) return;
      if (Date.now() - tocadoAhora < 350) return;        // el clic que sigue a un arrastre no cuenta
      var i = botones.indexOf(btn);
      if (e.detail === 0 || ultimoTipo !== 'mouse') abrir(i === abierta ? -1 : i);   // teclado y dedo: abre o cierra
      else abrir(i);                                                                   // ratón: ya la abrió el paso
    }
    function alTecla(e) {
      var i = botones.indexOf(d.activeElement);
      if (e.key === 'Escape' && abierta >= 0) { var k = abierta; cerrar(); botones[k].focus(); return; }
      if (i < 0) return;
      var paso = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      var j = e.key === 'Home' ? 0 : e.key === 'End' ? bandas.length - 1 : paso ? (i + paso + bandas.length) % bandas.length : -1;
      if (j < 0) return;
      e.preventDefault();
      botones.forEach(function (b, k) { b.tabIndex = k === j ? 0 : -1; });
      botones[j].focus();
      if (abierta >= 0) abrir(j);
    }
    function alTocarFuera(e) { if (abierta >= 0 && !lista.contains(e.target)) cerrar(); }
    lista.addEventListener('pointermove', alMover);
    lista.addEventListener('pointerleave', alSalir);
    lista.addEventListener('pointerdown', alBajar);
    lista.addEventListener('pointerup', alSoltar);
    lista.addEventListener('pointercancel', alCancelar);
    lista.addEventListener('click', alClic);
    lista.addEventListener('keydown', alTecla);
    lista.addEventListener('focusin', construir);
    d.addEventListener('pointerdown', alTocarFuera);

    /* ---------- 2. el muestrario (versión «Color») ---------- */
    var capa = null, chips = [], nombre = null, pend = 0, actual = null, estado = { p: -1, indice: false };
    var color = d.getElementById('color');
    var portada = el.closest('.portada');
    if (op.densidad !== 'sobria' && color && portada) {
      capa = d.createElement('div');
      capa.className = 'muestra';
      capa.setAttribute('aria-hidden', 'true');
      var nav = d.createElement('nav');
      nav.setAttribute('aria-label', 'Muestrario: ir a un apartamento');
      bandas.forEach(function (b) {
        var a = d.createElement('a');
        a.className = 'chip';
        a.href = '#apto-' + b.dataset.apto;
        a.dataset.color = b.dataset.color;
        a.dataset.apto = b.dataset.apto;
        if (b.hasAttribute('data-rayas')) a.setAttribute('data-rayas', '');
        if (b.hasAttribute('data-buhardilla')) a.setAttribute('data-buhardilla', '');
        a.tabIndex = -1;
        var n = b.querySelector('.banda__nombre').textContent;
        a.setAttribute('aria-label', n);
        a.innerHTML = '<span class="chip__eti" aria-hidden="true">' + n + '</span>';
        nav.appendChild(a);
        chips.push(a);
      });
      nombre = d.createElement('p');
      nombre.className = 'muestra__nombre';
      nombre.setAttribute('aria-hidden', 'true');
      capa.appendChild(nav);
      capa.appendChild(nombre);
      color.insertBefore(capa, color.firstChild);
      d.documentElement.classList.add('con-muestra');
    }

    // el muestrario empieza a formarse cuando las bandas ya se han visto enteras (en el móvil quedan más abajo) y
    // termina 0,6 pantallas después
    var reposo = [], cab = 64, inicio = 0, recorrido = 1;
    function medir() {
      var r = lista.getBoundingClientRect(), y0 = r.top + w.scrollY, cs = getComputedStyle(lista);
      var g = parseFloat(cs.columnGap || cs.gap) || 8, gv = parseFloat(cs.rowGap || cs.gap) || 8, n = bandas.length;
      reposo = [];
      if (apilado()) { var h = (r.height - gv * (n - 1)) / n; for (var i = 0; i < n; i++) reposo.push({ x: r.left, y: y0 + i * (h + gv), w: r.width, h: h }); }
      else { var ww = (r.width - g * (n - 1)) / n; for (var k = 0; k < n; k++) reposo.push({ x: r.left + k * (ww + g), y: y0, w: ww, h: r.height }); }
      pend = parseFloat(getComputedStyle(bandas[0]).getPropertyValue('--pend')) || 40;
      cab = parseFloat(getComputedStyle(d.documentElement).getPropertyValue('--cabecera')) || 64;
      var vh = w.innerHeight;
      inicio = Math.max(0, y0 + r.height - vh + 24);
      recorrido = vh * 0.6;
    }
    function destino(i) {
      var vw = d.documentElement.clientWidth, vh = capa.clientHeight || w.innerHeight, n = bandas.length;
      if (vw <= 760) { var g = 6, ww = (vw - 32 - g * (n - 1)) / n, h = 40; return { x: 16 + i * (ww + g), y: vh - 14 - h, w: ww, h: h }; }
      var hh = Math.max(36, Math.min(72, (vh - cab - 160) / n - 8)), gg = 8, tot = n * hh + (n - 1) * gg;
      return { x: vw - 22 - 22, y: cab + (vh - cab - tot) / 2 + i * (hh + gg), w: 22, h: hh };
    }
    function pintar() {
      if (!capa) return;
      var p = Math.min(1, Math.max(0, (w.scrollY - inicio) / recorrido));
      // la capa es fija: cuando se acaban los apartamentos (.color), se va hacia arriba con ellos
      var fin = color.getBoundingClientRect().bottom - (capa.clientHeight || w.innerHeight);
      capa.style.transform = fin < 0 ? 'translateY(' + fin.toFixed(1) + 'px)' : '';
      var viva = p > 0.02;
      if (viva && abierta >= 0) cerrar();
      capa.classList.toggle('es-viva', viva);
      lista.style.visibility = viva ? 'hidden' : '';
      if (!viva) { if (estado.indice) ponerIndice(false); estado.p = p; return; }
      var e = suave(p), sy = w.scrollY;
      for (var i = 0; i < chips.length; i++) {
        var A = reposo[i], B = destino(i);
        var x = lerp(A.x, B.x, e), y = lerp(A.y - sy, B.y, e), ww = lerp(A.w, B.w, e), hh = lerp(A.h, B.h, e);
        var c = chips[i].style;
        c.translate = x.toFixed(1) + 'px ' + y.toFixed(1) + 'px';   // translate (no transform): así el «scale» del actual crece en su sitio
        c.width = ww.toFixed(1) + 'px';
        c.height = hh.toFixed(1) + 'px';
        c.setProperty('--pend', lerp(pend, 7, e).toFixed(1) + 'px');
        c.setProperty('--r', lerp(14, 4, e).toFixed(1) + 'px');
        chips[i].firstChild.style.opacity = Math.max(0, 1 - e * 6).toFixed(2);
      }
      ponerIndice(e > 0.995);
      estado.p = p;
      ponerNombre();
    }
    function ponerIndice(si) {
      if (estado.indice === si) return;
      estado.indice = si;
      capa.classList.toggle('es-indice', si);
      capa.setAttribute('aria-hidden', String(!si));
      chips.forEach(function (c) { c.tabIndex = si ? 0 : -1; });
      ponerNombre();
    }
    function ponerNombre() {
      if (!nombre) return;
      var i = actual ? chips.findIndex(function (c) { return c.dataset.apto === actual; }) : -1;
      chips.forEach(function (c, k) { c.classList.toggle('es-actual', k === i && estado.indice); if (k === i && estado.indice) c.setAttribute('aria-current', 'location'); else c.removeAttribute('aria-current'); });
      if (i < 0 || !estado.indice) { nombre.classList.remove('es-visible'); return; }
      var B = destino(i), vw = d.documentElement.clientWidth, ch = chips[i];
      nombre.textContent = ch.getAttribute('aria-label');
      nombre.dataset.color = ch.dataset.color;
      if (vw <= 760) { nombre.style.left = Math.min(Math.max(8, B.x), vw - 200) + 'px'; nombre.style.top = (B.y - 40 - 18) + 'px'; nombre.style.right = 'auto'; }
      else { nombre.style.left = 'auto'; nombre.style.right = (vw - B.x + 34) + 'px'; nombre.style.top = (B.y + B.h / 2 - 16) + 'px'; }
      nombre.classList.add('es-visible');
    }
    var pend_ = 0;
    function alScroll() { if (!pend_) pend_ = requestAnimationFrame(function () { pend_ = 0; pintar(); }); }
    function alResize() { medir(); pintar(); ponerNombre(); }
    function alApto(ev) { actual = ev.detail; ponerNombre(); }
    function alClicChip(e) {
      var c = e.target.closest('.chip');
      if (!c) return;
      e.preventDefault();
      if (S.web && S.web.irA) S.web.irA('#apto-' + c.dataset.apto); else location.hash = 'apto-' + c.dataset.apto;
    }
    if (capa) {
      medir();
      w.addEventListener('scroll', alScroll, { passive: true });
      d.addEventListener('saliencia:resize', alResize);
      d.addEventListener('saliencia:apto', alApto);
      capa.addEventListener('click', alClicChip);
      if (d.fonts && d.fonts.ready) d.fonts.ready.then(function () { medir(); pintar(); });
      w.addEventListener('load', function () { medir(); pintar(); });
      pintar();
    }
    el.dataset.montado = '1';

    return {
      abrir: abrir,
      cerrar: cerrar,
      estado: function () { return { abierta: abierta, p: estado.p, indice: estado.indice, actual: actual }; },
      destruir: function () {
        clearTimeout(tHover); clearTimeout(tSalir);
        lista.removeEventListener('pointermove', alMover);
        lista.removeEventListener('pointerleave', alSalir);
        lista.removeEventListener('pointerdown', alBajar);
        lista.removeEventListener('pointerup', alSoltar);
        lista.removeEventListener('pointercancel', alCancelar);
        lista.removeEventListener('click', alClic);
        lista.removeEventListener('keydown', alTecla);
        lista.removeEventListener('focusin', construir);
        d.removeEventListener('pointerdown', alTocarFuera);
        if (capa) {
          w.removeEventListener('scroll', alScroll);
          d.removeEventListener('saliencia:resize', alResize);
          d.removeEventListener('saliencia:apto', alApto);
          capa.remove();
          d.documentElement.classList.remove('con-muestra');
        }
        lista.classList.remove('hay-abierta', 'es-viva');
        lista.style.visibility = '';
        lista.innerHTML = respaldo;
        if (ayuda) ayuda.hidden = true;
        delete el.dataset.montado;
      },
    };
  }
  S.portada = { montar: montar };
})(window, document);
