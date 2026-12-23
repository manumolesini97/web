(function () {
  'use strict';

  var d = document;
  function $(s, r) { return (r || d).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || d).querySelectorAll(s)); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }

  var rows = $$('.row');
  var n = rows.length;
  var i = 0;
  var slugs = rows.map(function (r) { return r.dataset.slug; });
  /* Todas las páginas de proyecto, también las que no están en la rueda (solo en More work). */
  var projects = $$('.view-project').map(function (v) { return v.dataset.view; });
  function isProject(name) { return projects.indexOf(name) >= 0; }
  var views = {};
  $$('[data-view]').forEach(function (v) { views[v.dataset.view] = v; });
  var current = 'films';
  var cinema = $('#cinema');
  var film = $('#film');
  var main = $('#main');
  var top = $('#top');
  var counter = $('#counter');
  var lastFocus = null;
  var calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- La rueda ---------- */
  /* Portada en prueba (04/12/2026): "hoy" es como está; A gira de a dos proyectos (solo en la compu);
     B deja a color los proyectos de arriba y de abajo; C es una grilla, sin rueda. */
  var root = d.documentElement;
  function dens() { return root.getAttribute('data-dens') || ''; }
  var wide = window.matchMedia ? window.matchMedia('(min-width: 880px)') : null;
  function pairMode() { return dens() === 'a' && !!wide && wide.matches; }
  function gridMode() { return dens() === 'c'; }
  /* En la grilla corren los loops que están en pantalla. */
  var io = null;
  function gridVideos() {
    if (!('IntersectionObserver' in window)) return;
    if (!io) {
      io = new IntersectionObserver(function (es) {
        es.forEach(function (e) {
          if (!gridMode()) return;
          var v = e.target;
          if (e.isIntersecting && current === 'films' && !calm && v.offsetParent !== null) {
            if (!v.getAttribute('src')) v.setAttribute('src', v.dataset.src);
            v.muted = true;
            tryPlay(v);
          } else {
            v.pause();
          }
        });
      }, { threshold: 0.15 });
    }
    rows.forEach(function (r) { $$('.row-hero video', r).forEach(function (v) { io.unobserve(v); io.observe(v); }); });
  }
  function place() {
    if (flowMode()) { flowSync(); return; } /* en la compu, la portada va de costado y se acomoda aparte */
    var grid = gridMode(), pairs = pairMode(), color = dens() === 'a' || dens() === 'b';
    var np = Math.ceil(n / 2), cp = Math.floor(i / 2);
    rows.forEach(function (r, idx) {
      var dist;
      if (grid) {
        dist = 0;
      } else if (pairs) {
        dist = Math.floor(idx / 2) - cp;
        if (dist > np / 2) dist -= np;
        if (dist < -np / 2) dist += np;
      } else {
        dist = idx - i;
        if (dist > n / 2) dist -= n;
        if (dist < -n / 2) dist += n;
      }
      var ad = Math.abs(dist);
      if (pairs) r.dataset.side = idx % 2 ? 'r' : (idx === n - 1 ? 'c' : 'l');
      else r.removeAttribute('data-side');
      r.style.setProperty('--d', String(dist));
      r.style.setProperty('--sc', ad === 0 ? 1 : 0.92);
      r.style.setProperty('--op', ad === 0 ? 1 : (ad === 1 ? (color ? 0.9 : 0.34) : 0));
      r.style.setProperty('--gs', ad === 0 || color ? 0 : 1);
      r.style.visibility = ad <= 1 ? 'visible' : 'hidden';
      r.style.zIndex = String(10 - ad);
      r.style.pointerEvents = ad <= 1 ? 'auto' : 'none';
      r.dataset.d = String(dist);
      if (ad === 0) r.removeAttribute('aria-hidden'); else r.setAttribute('aria-hidden', 'true');
      $$('a.open', r).forEach(function (el) { el.tabIndex = ad === 0 ? 0 : -1; });
      $$('.ghost', r).forEach(function (el) { el.tabIndex = -1; });
      /* Los loops corren en la fila que está al frente (en A y B, también en las de al lado, que se ven a color). */
      $$('video', r).forEach(function (v) {
        if (grid) return; /* en la grilla los maneja gridVideos */
        var on = ad === 0 || (color && ad === 1);
        /* Solo el video que se ve: en cada variante de la portada hay frames escondidos. */
        if (on && current === 'films' && !calm && v.offsetParent !== null) {
          if (!v.getAttribute('src')) v.setAttribute('src', v.dataset.src);
          v.muted = true;
          tryPlay(v);
        } else {
          v.pause();
        }
      });
    });
    if (grid) gridVideos();
    /* En el celu, el espacio entre filas sale del alto real de la fila más alta (05/12/2026: en pantallas bajas,
       o con la barra de Safari, los títulos tocaban el frame del proyecto de al lado). */
    if (wheel) {
      if (!grid && !(wide && wide.matches)) {
        var tallest = 0;
        rows.forEach(function (r) { tallest = Math.max(tallest, r.offsetHeight); });
        /* Punto medio (pedido de Manu, 05/12/2026): ni pegadas ni muy separadas, unos 25 a 40 px libres. */
        if (tallest) wheel.style.setProperty('--turn', Math.round(tallest * 0.96 - 6) + 'px');
      } else {
        wheel.style.removeProperty('--turn');
      }
    }
    if (counter) {
      var a1 = cp * 2;
      counter.textContent = pairs ? pad(a1 + 1) + (a1 + 1 < n ? '–' + pad(a1 + 2) : '') : pad(i + 1);
    }
  }

  function go(k) {
    k = ((k % n) + n) % n;
    if (flowMode()) {
      /* En las portadas que giran solas, la rueda va hasta ese proyecto por el camino más corto, sin saltar. */
      var hop = k - flowGoal;
      hop = (((hop + n / 2) % n) + n) % n - n / 2;
      flowGoal += hop; flowDrive = 0; stirred = now(); flowRun(); /* sin el empujón del giro solo: queda justo al medio */
      return;
    }
    i = k; place();
  }
  /* Un paso de la rueda: en A, de a dos proyectos; en la grilla no gira. */
  function spin(dir) {
    if (gridMode()) return;
    if (flowMode()) { flowGoal = Math.round(flowGoal) + dir; flowDrive = 0; stirred = now(); flowRun(); return; }
    if (pairMode()) {
      var np = Math.ceil(n / 2);
      go((((Math.floor(i / 2) + dir) % np + np) % np) * 2);
    } else {
      go(i + dir);
    }
  }

  /* ---------- La portada de costado, en la compu (idea de Manu, 13/12/2026; elegida el 14/12/2026 con Cami) ----------
     Desde 880 px de ancho la portada es una fila de frames con el título abajo, como la de Henrik, con mis frames de
     siempre y mi rueda puesta de costado: gira de derecha a izquierda (el próximo proyecto llega por la derecha, como
     se lee). Gira sola y despacio, y frena mientras el mouse se mueve encima; si el mouse se queda quieto, sigue.
     En el celu y en ventanas angostas queda la rueda de siempre, que va de arriba abajo. Desde el 14/12/2026
     (pedido de Manu) esa también gira sola, con el mismo motor: baja despacio por los proyectos, frena mientras
     alguien la toca y sigue cuando la sueltan. Si la persona pidió menos movimiento, en el celu queda de a pasos.
     Nació como prueba ("Home B", al lado de "A" y "A auto", con un selector en el menú de la versión de revisión):
     por eso el atributo de <html> que la prende se llama data-hometest="b". Lo pone build.mjs. */
  function sideMode() { return root.getAttribute('data-hometest') === 'b' && !!wide && wide.matches && !gridMode(); }
  function downMode() { return root.getAttribute('data-hometest') === 'b' && !!wide && !wide.matches && !gridMode() && !calm; }
  function flowMode() { return sideMode() || downMode(); }
  var FLOW_SECS = 8;     /* segundos que tarda en pasar un proyecto */
  var FLOW_REST = 1500;  /* ms con el mouse quieto antes de volver a girar sola */
  var SIDE_TURN = 14;    /* B: grados que gira cada frame respecto del de al lado */
  /* flowPos dice qué proyecto está al medio (puede quedar entre dos); flowGoal, adónde va. */
  var flowPos = 0, flowGoal = 0, flowDrive = 0, flowRaf = 0, flowLast = 0, flowOn = '', flowDot = 0;
  var stirred = 0;       /* último movimiento del mouse sobre la rueda */
  var dotRefresh = null; /* vuelve a leer qué hay abajo del cursor (lo arma el punto que sigue al mouse) */
  function now() { return window.performance && performance.now ? performance.now() : Date.now(); }
  function flowNear() { return ((Math.round(flowPos) % n) + n) % n; }
  function flowDist(idx) { var dist = idx - flowPos; return (((dist + n / 2) % n) + n) % n - n / 2; }
  /* Cuánto hay, en pixeles, de un proyecto al siguiente: sirve para que la ruedita empuje parejo. */
  var turnPx = 0; /* en el celu: los pixeles que hay de una fila a la otra (lo calcula flowSync) */
  function flowStep() {
    return sideMode() ? (rows[0] ? rows[0].offsetWidth : 380) * 1.07 : (turnPx || Math.max(120, window.innerHeight * 0.31));
  }
  /* Los loops corren solo en los proyectos que se ven; se revisa recién cuando cambia cuáles son. */
  function flowVideos(on) {
    if (on === flowOn) return;
    flowOn = on;
    rows.forEach(function (r, idx) {
      $$('video', r).forEach(function (v) {
        if (on.charAt(idx) === '1' && current === 'films' && !calm && v.offsetParent !== null) {
          if (!v.getAttribute('src')) v.setAttribute('src', v.dataset.src);
          v.muted = true;
          tryPlay(v);
        } else {
          v.pause();
        }
      });
    });
  }
  /* Dónde va cada proyecto en la rueda de costado. */
  function sidePlace() {
    var ang = SIDE_TURN * Math.PI / 180;
    var R = flowStep() / ang; /* el radio de la rueda: entre un frame y el otro queda un 7 % de aire */
    var on = '';
    rows.forEach(function (r, idx) {
      var dist = flowDist(idx), ad = Math.abs(dist), phi = dist * ang;
      var seen = ad < 3.2;
      r.style.setProperty('--bx', (R * Math.sin(phi)).toFixed(1) + 'px');
      r.style.setProperty('--bz', (-R * (1 - Math.cos(phi))).toFixed(1) + 'px');
      r.style.setProperty('--by', (dist * SIDE_TURN).toFixed(2) + 'deg');
      r.style.setProperty('--op', Math.max(0, Math.min(1, (3.1 - ad) / 1.4)).toFixed(3));
      r.style.setProperty('--gs', '0');
      r.style.visibility = seen ? 'visible' : 'hidden';
      r.style.zIndex = String(10 - Math.round(ad));
      r.style.pointerEvents = seen ? 'auto' : 'none';
      r.dataset.d = seen ? '0' : '9'; /* en B, todos los frames a la vista se pueden abrir */
      r.removeAttribute('data-side');
      if (seen) r.removeAttribute('aria-hidden'); else r.setAttribute('aria-hidden', 'true');
      on += ad < 1.9 ? '1' : '0';
    });
    flowVideos(on);
  }
  /* En el celu: la rueda de siempre (de arriba abajo), pero cada fila puede quedar entre dos lugares. El tamaño y la
     transparencia cambian de a poco; con un proyecto justo al medio se ve igual que la rueda de a pasos. */
  function downPlace() {
    var on = '';
    rows.forEach(function (r, idx) {
      var dist = flowDist(idx), ad = Math.abs(dist), rd = Math.round(dist);
      /* Las filas que están lejos y ya escondidas no se tocan: en el celu cada cuenta cuesta batería. */
      if (ad >= 2.5 && r.style.visibility === 'hidden' && r.dataset.d === String(rd)) { on += '0'; return; }
      r.style.setProperty('--d', dist.toFixed(4));
      r.style.setProperty('--sc', (1 - 0.08 * Math.min(1, ad)).toFixed(4));
      r.style.setProperty('--op', (ad <= 1 ? 1 - 0.1 * ad : Math.max(0, 0.9 * (2 - ad))).toFixed(3));
      r.style.setProperty('--gs', '0');
      r.style.visibility = ad < 2 ? 'visible' : 'hidden';
      r.style.zIndex = String(10 - Math.abs(rd));
      r.style.pointerEvents = ad < 1.5 ? 'auto' : 'none';
      r.dataset.d = String(rd); /* la fila más cerca del medio es la del frente: sus links andan */
      r.removeAttribute('data-side');
      if (rd === 0) r.removeAttribute('aria-hidden'); else r.setAttribute('aria-hidden', 'true');
      $$('a.open', r).forEach(function (el) { el.tabIndex = rd === 0 ? 0 : -1; });
      $$('.ghost', r).forEach(function (el) { el.tabIndex = -1; });
      on += ad < 1.5 ? '1' : '0';
    });
    flowVideos(on);
  }
  function flowPlace() {
    if (sideMode()) sidePlace(); else downPlace();
    i = flowNear();
    if (counter) counter.textContent = pad(i + 1);
  }
  function flowTick(t) {
    flowRaf = 0;
    if (!flowMode() || current !== 'films') { flowLast = 0; return; }
    var dt = flowLast ? Math.min(0.05, (t - flowLast) / 1000) : 0;
    flowLast = t;
    /* Gira sola si nadie mueve el mouse encima; arranca y frena de a poco. */
    var free = !calm && now() - stirred > FLOW_REST;
    /* En el celu frena más rápido: con un dedo encima, que siga de largo se siente raro. */
    flowDrive += ((free ? 1 : 0) - flowDrive) * Math.min(1, dt * (!free && downMode() ? 7 : 2.5));
    flowGoal += flowDrive * dt / FLOW_SECS;
    flowPos += (flowGoal - flowPos) * Math.min(1, dt * 7);
    if (flowPos > n && flowGoal > n) { flowPos -= n; flowGoal -= n; }
    if (flowPos < -n && flowGoal < -n) { flowPos += n; flowGoal += n; }
    flowPlace();
    /* Con el mouse quieto, los proyectos pasan por abajo del cursor: el punto que lo sigue se pone al día. */
    if (dotRefresh && t - flowDot > 300) { flowDot = t; dotRefresh(); }
    flowRaf = window.requestAnimationFrame(flowTick);
  }
  function flowRun() {
    if (flowRaf || !flowMode() || current !== 'films' || !window.requestAnimationFrame) return;
    flowLast = 0;
    flowRaf = window.requestAnimationFrame(flowTick);
  }
  /* La rueda se acomoda en el proyecto que marca "i": al elegir la portada o al volver de un proyecto. */
  function flowSync() {
    if (i !== flowNear()) { flowPos = flowGoal = i; }
    if (wheel) {
      if (downMode()) {
        /* En el celu, el espacio entre filas sale del alto real de la fila más alta, igual que en la rueda de a pasos. */
        var tallest = 0;
        rows.forEach(function (r) { tallest = Math.max(tallest, r.offsetHeight); });
        if (tallest) { turnPx = Math.round(tallest * 0.96 - 6); wheel.style.setProperty('--turn', turnPx + 'px'); }
      } else {
        wheel.style.removeProperty('--turn');
      }
    }
    flowOn = '';
    flowPlace();
    flowRun();
  }
  /* La demo cambia de variante de portada y vuelve a acomodar la rueda. */
  window.__wheelPlace = place;
  var replace = null;
  window.addEventListener('resize', function () { clearTimeout(replace); replace = setTimeout(place, 150); });
  if (wide && wide.addEventListener) wide.addEventListener('change', place);
  else if (wide && wide.addListener) wide.addListener(place);

  var wheel = $('#wheel');
  var acc = 0, locked = false, lastWheel = 0, lastSpin = 0;
  if (wheel) {
    wheel.addEventListener('wheel', function (e) {
      if (gridMode()) return;
      if (flowMode()) {
        /* La rueda que gira sola: la ruedita (y en la de costado, también los dos dedos de costado) la empuja. */
        var push = sideMode() && Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
        if (e.deltaMode === 1) push *= 32; /* algunos mouses avisan en renglones, no en pixeles */
        flowGoal += Math.max(-0.6, Math.min(0.6, push / flowStep()));
        stirred = now();
        flowRun();
        return;
      }
      var at = Date.now();
      var gap = at - lastWheel;
      lastWheel = at;
      if (locked) {
        if (gap > 180 || at - lastSpin > 1400) { locked = false; acc = 0; } else { return; }
      }
      acc += e.deltaY || 0;
      if (Math.abs(acc) < 24) return;
      var dir = acc > 0 ? 1 : -1;
      acc = 0; locked = true; lastSpin = at;
      spin(dir);
    }, { passive: true });
    /* Portada de costado: con dos dedos de costado, Safari vuelve a la página anterior. Acá ese gesto mueve la rueda. */
    wheel.addEventListener('wheel', function (e) {
      if (sideMode() && Math.abs(e.deltaX) > Math.abs(e.deltaY)) e.preventDefault();
    }, { passive: false });
    /* Mientras el mouse se mueve sobre la rueda, la portada de costado frena. */
    ['pointermove', 'pointerdown'].forEach(function (ev) {
      wheel.addEventListener(ev, function () { stirred = now(); }, { passive: true });
    });

    var touchY = null, touchX = 0;
    wheel.addEventListener('touchstart', function (e) {
      var t = e.touches && e.touches[0];
      touchY = t ? t.clientY : null;
      touchX = t ? t.clientX : 0;
      stirred = now(); /* mientras hay un dedo encima, la rueda que gira sola espera */
    }, { passive: true });
    wheel.addEventListener('touchmove', function () { stirred = now(); }, { passive: true });
    wheel.addEventListener('touchend', function (e) {
      var t = e.changedTouches && e.changedTouches[0];
      if (touchY == null || !t) return;
      var dy = touchY - t.clientY, dx = touchX - t.clientX;
      touchY = null;
      stirred = now();
      /* En la portada de costado (una tablet acostada), el dedo de costado también la hace girar. */
      if (sideMode() && Math.abs(dx) > Math.abs(dy)) { if (Math.abs(dx) > 40) spin(dx > 0 ? 1 : -1); return; }
      if (Math.abs(dy) > 40) spin(dy > 0 ? 1 : -1);
    }, { passive: true });
  }

  var prev = $('#prev'), next = $('#next');
  if (prev) prev.addEventListener('click', function () { spin(-1); });
  if (next) next.addEventListener('click', function () { spin(1); });
  $$('.ghost').forEach(function (b) {
    b.addEventListener('click', function () { go(slugs.indexOf(b.parentNode.dataset.slug)); });
  });

  /* ---------- Las letras del About, listas antes de abrirlo (13/12/2026) ----------
     La bio va en Cormorant Garamond y el mail en Aspekta, y el navegador recién baja una letra cuando la necesita.
     La primera vez que se abría el About, el texto salía un instante en la letra de reserva (más grande) y después
     cambiaba a la suya. Ahora esas letras se bajan apenas carga la portada, o antes si alguien va hacia el menú.
     Y si el About se abre antes de que lleguen, espera a sus letras (2 s como mucho) y entra con un fundido corto. */
  var aboutFonts = ['500 16px "Cormorant Garamond"', 'italic 500 16px "Cormorant Garamond"', '400 16px "Aspekta"'];
  var aboutDressed = !(d.fonts && d.fonts.load && window.Promise);
  var aboutLoading = null;
  function warmAbout() {
    if (aboutDressed || aboutLoading) return aboutLoading;
    function dressed() { aboutDressed = true; }
    aboutLoading = Promise.all(aboutFonts.map(function (f) { return d.fonts.load(f); })).then(dressed, dressed);
    return aboutLoading;
  }
  function holdAbout() {
    var v = views.about;
    if (!v || aboutDressed) return;
    var shown = false;
    function reveal() { if (shown) return; shown = true; v.classList.remove('fonts-wait'); }
    v.classList.add('fonts-wait');
    warmAbout().then(reveal);
    setTimeout(reveal, 2000);
  }
  window.addEventListener('load', function () { setTimeout(warmAbout, 400); });
  $$('a[href="#about"], a[href="#contact"]').forEach(function (a) {
    ['pointerenter', 'touchstart', 'focus'].forEach(function (ev) { a.addEventListener(ev, warmAbout, { passive: true }); });
  });

  /* ---------- Vistas ---------- */
  var app = $('#app');
  function show(name) {
    if (name === 'about') holdAbout();
    current = name;
    Object.keys(views).forEach(function (k) { views[k].hidden = k !== name; });
    /* Menú de tres (04/12/2026): solo Work y About se marcan. Work abierta dice "Work –". */
    var tab = name === 'work' || name === 'about' ? name : '';
    $$('[data-nav]').forEach(function (a) {
      if (a.dataset.nav === tab) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    /* Work es negra: la cabecera se viste de negro con ella. */
    if (app) app.setAttribute('data-view', isProject(name) ? 'project' : name);
    if (typeof hideHover === 'function') hideHover();
    place();
    autoReel();
  }

  /* ---------- La página de cada film ---------- */
  /* El título ocupa el ancho de la pantalla: en una línea si entra grande, si no, una palabra por línea. */
  function fitTitle(view) {
    var h = $('.project-title', view);
    if (!h) return;
    var text = h.dataset.text || (h.dataset.text = h.textContent.replace(/\s+/g, ' ').trim());
    var cs = getComputedStyle(h);
    var avail = h.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    if (!(avail > 0)) return;
    var probe = d.createElement('span');
    probe.setAttribute('aria-hidden', 'true');
    probe.style.cssText = 'position:absolute;left:-9999px;top:0;visibility:hidden;white-space:nowrap;font-size:100px;letter-spacing:-0.04em';
    h.appendChild(probe);
    function widthOf(t) { probe.textContent = t; return probe.getBoundingClientRect().width || 1; }
    var narrow = window.innerWidth < 880;
    var cap = Math.min(window.innerHeight * 0.3, 260);
    var lines = $$('.line', h).map(function (el) { return el.textContent.replace(/\s+/g, ' ').trim(); });
    var one = 100 * avail / widthOf(text);
    var size, wrap = false;
    if (lines.length && !narrow) {
      /* Líneas elegidas: la más ancha ocupa el ancho de la pantalla. */
      size = Math.min(100 * avail / Math.max.apply(null, lines.map(widthOf)), cap);
      h.classList.remove('words');
    } else if (one >= (narrow ? 58 : 84)) {
      size = Math.min(one, cap);
    } else {
      var widest = Math.max.apply(null, text.split(' ').map(widthOf));
      size = Math.min(100 * avail / widest, cap);
      wrap = true;
      if (lines.length) h.classList.add('words');
    }
    h.removeChild(probe);
    h.style.fontSize = Math.floor(size) + 'px';
    h.style.whiteSpace = wrap || lines.length ? 'normal' : 'nowrap';
  }

  /* El mosaico: filas justificadas de borde a borde. En pantallas angostas, de a dos. */
  function layMosaic(view) {
    $$('.mosaic', view).forEach(layOne);
  }
  function layOne(m) {
    var W = m.clientWidth;
    var figs = $$('figure', m);
    if (!W || !figs.length) return;
    var gap = 4;
    var ratios = figs.map(function (f) { return parseFloat(f.style.getPropertyValue('--r')) || 1.3333; });
    var lines = [];
    var k;
    if (W < 700) {
      for (k = 0; k < figs.length; k += 2) lines.push(k + 1 < figs.length ? [k, k + 1] : [k]);
    } else {
      var target = Math.max(230, Math.min(360, W * 0.235));
      var line = [], sum = 0;
      for (k = 0; k < figs.length; k++) {
        var filled = sum * target + gap * Math.max(0, line.length - 1);
        var withIt = (sum + ratios[k]) * target + gap * line.length;
        if (line.length && withIt > W && (withIt - W) > (W - filled)) { lines.push(line); line = []; sum = 0; }
        line.push(k); sum += ratios[k];
        if (sum * target + gap * (line.length - 1) >= W) { lines.push(line); line = []; sum = 0; }
      }
      if (line.length) lines.push(line);
    }
    var maxH = Math.round(window.innerHeight * 0.78);
    var y = 0;
    lines.forEach(function (ln) {
      var sum = 0;
      ln.forEach(function (idx) { sum += ratios[idx]; });
      var inner = W - gap * (ln.length - 1);
      var h = Math.min(inner / sum, maxH);
      var x = (W - (h * sum + gap * (ln.length - 1))) / 2;
      ln.forEach(function (idx) {
        var w = ratios[idx] * h;
        var s = figs[idx].style;
        s.left = x.toFixed(2) + 'px'; s.top = y.toFixed(2) + 'px';
        s.width = w.toFixed(2) + 'px'; s.height = h.toFixed(2) + 'px';
        x += w + gap;
      });
      y += h + gap;
    });
    m.style.height = Math.max(0, y - gap).toFixed(2) + 'px';
    m.classList.add('set');
  }

  function dress() {
    var v = views[current];
    if (!v || !isProject(current)) return;
    if (projH()) { unlay(v); updateReel(v); autoReel(); return; }
    autoReel();
    fitTitle(v);
    layMosaic(v);
  }
  /* En la página nueva, el film del proyecto abierto corre solo, en mudo y en loop, como el clip de Henrik.
     Se frena al salir del proyecto, al volver a "Antes" y mientras el film se ve entero en la sala oscura. */
  function autoReel() {
    var v = views[current];
    $$('.p-auto').forEach(function (a) {
      var on = projH() && !calm && v && isProject(current) && v.contains(a) && (!cinema || cinema.hidden);
      if (on) {
        a.dataset.want = '1';
        loadVideo(a, function () {
          if (!a.dataset.want) return;
          if (!a.dataset.sound) a.muted = true;
          tryPlay(a);
        });
      } else {
        a.dataset.want = '';
        a.pause();
        if (a.dataset.sound) soundOf(a.closest('.play'), false);
      }
    });
    /* Los clips de un proyecto con varios videos (Stella): se frenan al salir; adentro, los maneja clipIO. */
    $$('.clip video').forEach(function (c) {
      if (!(projH() && v && isProject(current) && v.contains(c))) { c.dataset.want = ''; c.pause(); }
    });
  }

  /* ---------- De dónde sale cada video (06/12/2026) ----------
     Los films vienen de Mux (data-mux), como en la web de Henrik: la calidad se adapta a la conexión de cada uno.
     Safari los lee solo; los demás navegadores usan hls.js, que se baja recién cuando hace falta.
     Los loops y los clips cortos vienen de la propia web (data-src). */
  var muxBase = root.getAttribute('data-mux-base') || 'https://stream.mux.com/';
  var muxQuery = root.getAttribute('data-mux-query') || '';
  var hlsWaiting = [];
  function withHls(cb) {
    if (window.Hls) { cb(window.Hls); return; }
    hlsWaiting.push(cb);
    if (hlsWaiting.length > 1) return;
    var s = d.createElement('script');
    /* 23/12/2026: va el hls.js completo, no el "light". Mux manda el audio en una pista aparte, y el light no la lee:
       en Chrome, Edge y Firefox los films se veían pero nunca sonaban, aunque dijera "Sound on". Safari no usa esto. */
    s.src = 'assets/js/hls.min.js';
    s.async = true;
    function done() { var q = hlsWaiting; hlsWaiting = []; q.forEach(function (f) { f(window.Hls || null); }); }
    s.onload = done; s.onerror = done;
    d.head.appendChild(s);
  }
  function loadVideo(el, then) {
    if (el.dataset.loaded) { if (then) then(); return; }
    el.dataset.loaded = '1';
    var id = el.dataset.mux;
    if (!id) {
      if (el.dataset.src && !el.getAttribute('src')) el.setAttribute('src', el.dataset.src);
      if (then) then();
      return;
    }
    var url = muxBase + id + '.m3u8' + (muxQuery ? '?' + muxQuery : '');
    var nativeHls = !!el.canPlayType('application/vnd.apple.mpegurl');
    /* Safari (y todo en el iPhone) lo lee solo y arranca en la mejor calidad. En los demás va hls.js aunque el navegador
       sepa leerlo, porque el lector propio de Chrome arranca en la calidad más baja. */
    var apple = /Apple/.test(navigator.vendor || '');
    var mse = !!(window.MediaSource || window.ManagedMediaSource);
    if (nativeHls && (apple || !mse)) { el.src = url; if (then) then(); return; }
    withHls(function (Hls) {
      if (Hls && Hls.isSupported()) {
        /* Arranca pensando en una buena conexión (4 Mbps) para no empezar borroso; si no da, baja sola. */
        var h = new Hls({ abrEwmaDefaultEstimate: 4000000, capLevelToPlayerSize: true });
        el._hls = h;
        h.on(Hls.Events.MANIFEST_PARSED, function () { if (then) then(); });
        h.loadSource(url);
        h.attachMedia(el);
      } else {
        if (nativeHls) el.src = url;
        else if (el.dataset.src) el.setAttribute('src', el.dataset.src);
        if (then) then();
      }
    });
  }
  /* ---------- Velocidad (14/12/2026, pedido de Manu) ----------
     Al abrir la web solo se baja lo que se ve. Lo de cada proyecto llega cuando hace falta:
     - Los pósters de los clips se ponen recién al abrir su página (antes se bajaban todos de entrada).
     - Cuando alguien apunta a un proyecto (el mouse encima un instante, o el dedo que lo toca), se pide por
       adelantado lo primero que muestra su página (la portada del film o del primer clip): al entrar ya está.
     - En Chrome, Firefox y Edge, el lector de los films de Mux (hls.js) se baja en un rato libre después de abrir, y
       no recién cuando se abre el primer film. Y al apuntar a un proyecto se abren las conexiones con Mux: medido
       ese día con el film de Falconeri a 20 Mbps, el primer frame llega alrededor de medio segundo antes.
       Safari y el iPhone leen los films con su propio lector, que no usa nada de esto: ahí no se hace. */
  function dressPosters(v) {
    $$('video[data-poster]', v).forEach(function (c) { if (!c.getAttribute('poster')) c.setAttribute('poster', c.dataset.poster); });
  }
  var hlsByScript = (function () {
    var probe = d.createElement('video');
    var nativeHls = !!(probe.canPlayType && probe.canPlayType('application/vnd.apple.mpegurl'));
    var apple = /Apple/.test(navigator.vendor || '');
    var mse = !!(window.MediaSource || window.ManagedMediaSource);
    return mse && !(nativeHls && apple);
  })();
  var warmed = {}, warmedMux = {};
  function prewarm(slug) {
    var v = views[slug];
    if (!v || warmed[slug] || !isProject(slug)) return;
    warmed[slug] = 1;
    var first = $('.p-items > *', v);
    if (!first) return;
    var clip = $('video[data-poster]', first), im = $('img', first);
    var src = clip ? clip.dataset.poster : (im ? im.getAttribute('src') : '');
    if (src) { var pre = new Image(); pre.decoding = 'async'; pre.src = src; }
  }
  function warmMux(slug) {
    var v = views[slug];
    var el = v ? $('.p-auto[data-mux]', v) : null;
    if (!el || el.dataset.loaded || !hlsByScript || !window.fetch) return;
    var t = Date.now();
    if (warmedMux[slug] && t - warmedMux[slug] < 15000) return;
    warmedMux[slug] = t;
    var text = function (r) { return r.ok ? r.text() : ''; };
    try {
      /* La lista del film nombra el servidor de las listas; la lista de una calidad, el de los pedazos de video. */
      fetch(muxBase + el.dataset.mux + '.m3u8' + (muxQuery ? '?' + muxQuery : '')).then(text).then(function (m) {
        var one = (m.match(/^https:\/\/\S+/m) || [])[0];
        return one ? fetch(one).then(text) : '';
      }).then(function (pl) {
        var host = (pl.match(/^https:\/\/[^\/\s]+/m) || [])[0];
        if (!host) return;
        var l = d.createElement('link');
        l.rel = 'preconnect'; l.href = host; l.crossOrigin = 'anonymous';
        d.head.appendChild(l);
        setTimeout(function () { if (l.parentNode) l.parentNode.removeChild(l); }, 12000);
      }).catch(function () {});
    } catch (e) {}
  }
  /* ---------- Film primero (14/12/2026, pedido de Manu) ----------
     En el celu con datos, el film tardaba unos 5 segundos en moverse si se tocaba un proyecto apenas abría la web:
     a la vez se bajaban los loops de la portada y las fotos del proyecto, y le sacaban conexión.
     Al abrir un proyecto con film, la conexión es para el film:
     - los loops de la portada que no terminaron de bajar se cortan (al volver a la portada se piden de nuevo);
     - las fotos del proyecto esperan a que el film se mueva. Como mucho 4 segundos, y si la persona empieza a
       recorrer la página, llegan en el momento. En el celu esperan todas (van debajo del film); en la compu, solo
       las que no están en pantalla, para que al lado del film no queden huecos.
     La portada del film nunca espera. */
  var BLANK = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
  var heldView = null, heldTimer = 0, heldOff = null;
  function releaseStills() {
    clearTimeout(heldTimer);
    if (heldOff) { heldOff(); heldOff = null; }
    if (!heldView) return;
    $$('img[data-held]', heldView).forEach(function (im) {
      im.setAttribute('src', im.dataset.held);
      im.removeAttribute('data-held');
    });
    heldView = null;
  }
  function quietHome() {
    rows.forEach(function (r) {
      $$('video', r).forEach(function (v) {
        if (!v.getAttribute('src')) return;
        var whole = false;
        try { whole = v.readyState === 4 && v.duration > 0 && v.buffered.length > 0 && v.buffered.end(v.buffered.length - 1) >= v.duration - 0.3; } catch (e) {}
        if (whole) return;
        v.pause();
        v.removeAttribute('src');
        try { v.load(); } catch (e) {}
      });
    });
    if (typeof pics !== 'undefined') pics.forEach(function (im) { if (!im.ok && !im.complete) im.src = ''; });
  }
  function filmFirst(v, resumed) {
    quietHome();
    var film = $('.p-auto', v);
    if (!film || calm || resumed) return;
    if (film.readyState >= 2 && film.currentTime > 0) return;
    var vw = window.innerWidth, vh = window.innerHeight, n = 0, narrow = !(wide && wide.matches);
    $$('img', v).forEach(function (im) {
      if (im.dataset.held || (im.complete && im.naturalWidth) || im.closest('.play')) return;
      var r = im.getBoundingClientRect();
      if (!narrow && r.width > 0 && r.right > 0 && r.left < vw && r.bottom > 0 && r.top < vh) return;
      im.dataset.held = im.getAttribute('src');
      im.setAttribute('src', BLANK);
      n++;
    });
    if (!n) return;
    heldView = v;
    var free = function () { releaseStills(); };
    var moved = function () { if (film.currentTime > 0) releaseStills(); };
    film.addEventListener('timeupdate', moved);
    v.addEventListener('scroll', free, true);
    v.addEventListener('wheel', free, { passive: true });
    v.addEventListener('touchmove', free, { passive: true });
    heldOff = function () {
      film.removeEventListener('timeupdate', moved);
      v.removeEventListener('scroll', free, true);
      v.removeEventListener('wheel', free);
      v.removeEventListener('touchmove', free);
    };
    heldTimer = setTimeout(releaseStills, 4000);
  }
  function slugOf(a) { var h = a ? a.getAttribute('href') : ''; return h && h.charAt(0) === '#' ? h.slice(1) : ''; }
  $$('.row a[href^="#"], .work-item, .p-nextlink, .p-prevlink, .p-ahead').forEach(function (a) {
    var wait = 0;
    var go = function () { var s = slugOf(a); prewarm(s); warmMux(s); };
    /* Con el mouse, recién si se queda un instante: pasar de largo por la lista no pide nada. */
    a.addEventListener('pointerenter', function (e) {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      clearTimeout(wait); wait = setTimeout(go, 120);
    }, { passive: true });
    a.addEventListener('pointerleave', function () { clearTimeout(wait); }, { passive: true });
    a.addEventListener('touchstart', go, { passive: true });
    a.addEventListener('focus', go);
  });
  (function () {
    if (!hlsByScript || !$('[data-mux]')) return;
    var warm = function () { withHls(function () {}); };
    var later = function () { if (window.requestIdleCallback) requestIdleCallback(warm, { timeout: 4000 }); else setTimeout(warm, 1500); };
    if (d.readyState === 'complete') setTimeout(later, 3000); else window.addEventListener('load', function () { setTimeout(later, 3000); });
  })();

  /* Cada clip arranca cuando aparece en la tira y se frena cuando sale. */
  if ('IntersectionObserver' in window) {
    var clipIO = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        var c = e.target, v = c.closest('.view-project');
        var on = e.isIntersecting && projH() && v && views[current] === v;
        if (on) {
          c.dataset.want = '1';
          loadVideo(c, function () { if (c.dataset.want) { c.muted = true; tryPlay(c); } });
        } else { c.dataset.want = ''; c.pause(); }
      });
    }, { threshold: 0.25 });
    $$('.clip video').forEach(function (c) { clipIO.observe(c); });
  }

  /* ---------- El proyecto de costado (04/12/2026): la tira se mueve con la ruedita, arrastrando o con las flechas ---------- */
  function projH() { return root.getAttribute('data-proj') === 'h'; }
  function scrollerOf(v) { return v ? (wide && wide.matches ? $('.p-stage', v) : $('.p-items', v)) : null; }
  function itemsOf(v) { return $$('.p-items > .play, .p-items figure', v); }
  /* Saca el armado del mosaico de arriba hacia abajo (posiciones y alturas puestas a mano). */
  function unlay(v) {
    $$('.mosaic', v).forEach(function (m) {
      m.classList.remove('set'); m.style.height = '';
      $$('figure', m).forEach(function (f) { f.style.left = ''; f.style.top = ''; f.style.width = ''; f.style.height = ''; });
    });
    var h = $('.project-title', v);
    if (h) { h.style.fontSize = ''; h.style.whiteSpace = ''; }
  }
  function updateReel(v) {
    if (!v || !projH()) return;
    var sc = scrollerOf(v);
    if (!sc) return;
    var items = itemsOf(v), total = items.length;
    var max = sc.scrollWidth - sc.clientWidth;
    var p = max > 0 ? Math.min(1, Math.max(0, sc.scrollLeft / max)) : 0;
    var foot = $('.project-foot', v);
    if (foot) foot.style.setProperty('--p', p.toFixed(4));
    /* La foto "actual" es la que pasa por una línea que va del borde izquierdo (al empezar) al derecho (al terminar). */
    var box = sc.getBoundingClientRect(), focus = box.left + 40 + p * (box.width - 80), at = 0, best = Infinity;
    items.forEach(function (it, k) {
      var r = it.getBoundingClientRect();
      var dist = focus < r.left ? r.left - focus : (focus > r.right ? focus - r.right : 0);
      if (dist < best) { best = dist; at = k; }
    });
    var c = $('.p-count', v);
    if (c && total) c.textContent = pad(at + 1) + ' / ' + pad(total);
  }
  function resetReel(v) {
    if (!v) return;
    [$('.p-stage', v), $('.p-items', v)].forEach(function (sc) { if (sc) sc.scrollLeft = 0; });
  }
  /* Ida y vuelta entre proyectos (14/12/2026, pedido de Manu). lastPos recuerda hasta dónde se movió cada tira. */
  var lastPos = {}, wheelBack = '';
  function prevOf(v) { var a = v ? $('.p-prevlink', v) : null; return a ? a.getAttribute('href').slice(1) : ''; }
  /* Retoma la tira donde había quedado, pero sin dejar asomando el próximo proyecto: si no, saltaría de nuevo. */
  function resumeReel(v, to) {
    if (!(wide && wide.matches) || !projH()) return;
    var go = function () {
      var sc = scrollerOf(v), a = $('.p-ahead', v);
      if (!sc || views[current] !== v) return;
      var end = sc.scrollWidth - sc.clientWidth - (a ? a.getBoundingClientRect().width + 12 : 0);
      sc.scrollLeft = Math.max(0, Math.min(to, end));
      updateReel(v);
    };
    go();
    requestAnimationFrame(function () { requestAnimationFrame(go); });
  }
  $$('.view-project').forEach(function (v) {
    var st = $('.p-stage', v), it = $('.p-items', v);
    [st, it].forEach(function (sc) { if (sc) sc.addEventListener('scroll', function () { updateReel(v); }, { passive: true }); });
    if (!st) return;
    st.addEventListener('scroll', function () { if (views[current] === v && wide && wide.matches) lastPos[v.dataset.view] = st.scrollLeft; }, { passive: true });
    /* La ruedita (de arriba hacia abajo) mueve la tira de costado, como en Massek. */
    st.addEventListener('wheel', function (e) {
      if (!projH() || !(wide && wide.matches)) return;
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      e.preventDefault();
      st.scrollLeft += e.deltaY * (e.deltaMode === 1 ? 32 : 1);
    }, { passive: false });
    /* Arrastrar con el mouse. Si arrastró, el clic no abre el film. */
    var down = false, sx = 0, sl = 0, moved = false;
    st.addEventListener('pointerdown', function (e) {
      if (!projH() || !(wide && wide.matches) || e.pointerType !== 'mouse' || e.button !== 0) return;
      down = true; moved = false; sx = e.clientX; sl = st.scrollLeft;
    });
    window.addEventListener('pointermove', function (e) {
      if (!down) return;
      var dx = e.clientX - sx;
      if (!moved && Math.abs(dx) > 5) { moved = true; st.classList.add('dragging'); }
      if (moved) st.scrollLeft = sl - dx;
    });
    window.addEventListener('pointerup', function () {
      if (!down) return;
      down = false; st.classList.remove('dragging');
      if (moved) setTimeout(function () { moved = false; }, 0);
    });
    st.addEventListener('click', function (e) { if (moved) { e.preventDefault(); e.stopPropagation(); } }, true);
    st.addEventListener('dragstart', function (e) { if (projH()) e.preventDefault(); });
  });
  /* La demo cambia entre "Antes" y "Nuevo" y vuelve a armar la página abierta. */
  window.__projDress = function () {
    var v = views[current];
    if (v && isProject(current)) { resetReel(v); v.scrollTop = 0; }
    dress();
  };
  if (wide && wide.addEventListener) wide.addEventListener('change', dress);
  /* Al final de la tira asoma el próximo proyecto. Si se sigue, la rueda pasa sola a ese proyecto y nunca para
     (pedido de Manu, 05/12/2026). Solo si se llegó moviendo la tira, para que no salte apenas se abre. */
  var openedAt = 0, aheadTimer = null;
  if ('IntersectionObserver' in window) {
    var aheadIO = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        var a = e.target, v = a.closest('.view-project');
        if (!v || !projH() || views[current] !== v) return;
        clearTimeout(aheadTimer);
        if (e.intersectionRatio < 0.6) return;
        var sc = scrollerOf(v);
        if (!sc || sc.scrollLeft < 20 || Date.now() - openedAt < 900) return;
        aheadTimer = setTimeout(function () {
          if (views[current] === v) location.hash = a.getAttribute('href').slice(1);
        }, 450);
      });
    }, { threshold: [0, 0.6] });
    $$('.p-ahead').forEach(function (a) { aheadIO.observe(a); });
  }
  /* Si el próximo proyecto ya asomaba al abrir (tiras cortas, como Cobolli con 2 stills, o pantallas muy anchas),
     el observador de arriba no vuelve a avisar y la vuelta se frenaba ahí. Por eso también se pasa al llegar al final
     de la tira, o si se sigue empujando la ruedita cuando ya no queda tira (13/12/2026). */
  function atEnd(sc) { return sc.scrollLeft >= sc.scrollWidth - sc.clientWidth - 2; }
  function aheadSoon(v) {
    var a = $('.p-ahead', v), sc = scrollerOf(v);
    if (!a || !sc || !projH() || views[current] !== v || Date.now() - openedAt < 900) return;
    clearTimeout(aheadTimer);
    aheadTimer = setTimeout(function () {
      if (views[current] === v && atEnd(sc)) location.hash = a.getAttribute('href').slice(1);
    }, 450);
  }
  $$('.view-project').forEach(function (v) {
    var st = $('.p-stage', v);
    if (!st) return;
    st.addEventListener('scroll', function () {
      if (wide && wide.matches && st.scrollLeft >= 20 && atEnd(st)) aheadSoon(v);
    }, { passive: true });
    var push = 0, pushAt = 0;
    st.addEventListener('wheel', function (e) {
      if (!projH() || !(wide && wide.matches)) return;
      var dx = Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (dx <= 0 || !atEnd(st)) { push = 0; return; }
      var now = Date.now();
      if (now - pushAt > 600) push = 0;
      pushAt = now;
      push += dx * (e.deltaMode === 1 ? 32 : 1);
      if (push > 160) { push = 0; aheadSoon(v); }
    }, { passive: true });
    /* Y para atrás (14/12/2026, pedido de Manu): al principio de la tira, la ruedita hacia atrás vuelve al proyecto
       anterior. Solo cuenta un gesto que empieza con la tira ya quieta en el principio: si se viene volviendo con
       impulso desde el medio, frena ahí y no salta sin querer. */
    var pull = 0, lastWheel = 0, fromStart = false;
    st.addEventListener('wheel', function (e) {
      if (!projH() || !(wide && wide.matches)) return;
      var now = Date.now(), gap = now - lastWheel;
      lastWheel = now;
      if (gap > 200) fromStart = st.scrollLeft <= 2;   /* empieza un gesto nuevo: ¿la tira ya estaba en el principio? */
      if (gap > 700) pull = 0;
      var dx = Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (dx >= 0 || !fromStart || st.scrollLeft > 2 || now - openedAt < 900) { if (dx > 0) pull = 0; return; }
      pull -= dx * (e.deltaMode === 1 ? 32 : 1);
      if (pull > 200) {
        pull = 0; fromStart = false;
        var to = prevOf(v);
        if (to && views[current] === v) { wheelBack = to; location.hash = to; }
      }
    }, { passive: true });
  });

  /* ---------- La sala de cine: solo mientras corre el film ---------- */
  function tryPlay(v) {
    try { var p = v.play(); if (p && p.catch) p.catch(function () {}); } catch (e) {}
  }
  function setSound(on) {
    var b = $('#snd');
    if (!b) return;
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    b.textContent = on ? 'Sound on' : 'Sound off';
  }
  function openCine(src, title, mux) {
    if (!cinema || !film) return;
    lastFocus = d.activeElement;
    cinema.hidden = false;
    main.inert = true; top.inert = true;
    var t = $('#cine-title');
    if (t) t.textContent = title || '';
    if ((film.dataset.mux || '') !== (mux || '') || (!mux && film.getAttribute('src') !== src)) {
      if (film._hls) { film._hls.destroy(); film._hls = null; }
      film.removeAttribute('src');
      film.dataset.loaded = '';
      film.dataset.mux = mux || '';
      film.dataset.src = src || '';
    }
    film.muted = true; setSound(false);
    loadVideo(film, function () { tryPlay(film); });
    autoReel();
    var c = $('#close');
    if (c) c.focus();
  }
  function closeCine() {
    if (!cinema || cinema.hidden) return;
    cinema.hidden = true;
    main.inert = false; top.inert = false;
    if (film) film.pause();
    autoReel();
    if (lastFocus && lastFocus.focus) { try { lastFocus.focus(); } catch (e) {} }
  }
  /* En la página nueva, tocar el film prende o apaga el sonido; en "Antes", lo abre entero en la sala oscura.
     La primera vez que se prende el sonido, el film arranca desde el principio. */
  function soundOf(b, on) {
    var a = b ? $('.p-auto', b) : null;
    if (!a) return;
    if (on) loadVideo(a);
    if (on && !a.dataset.heard) { try { a.currentTime = 0; } catch (e) {} a.dataset.heard = '1'; }
    a.muted = !on;
    a.dataset.sound = on ? '1' : '';
    if (on) tryPlay(a);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    var l = $('.pl-sound', b);
    if (l) l.textContent = on ? 'Sound on' : 'Sound off';
  }
  $$('button.play').forEach(function (b) {
    b.addEventListener('click', function () {
      if (projH()) { var a = $('.p-auto', b); soundOf(b, !!(a && a.muted)); return; }
      openCine(b.dataset.video, b.dataset.title, b.dataset.mux);
    });
  });
  var closeBtn = $('#close'), sndBtn = $('#snd');
  if (closeBtn) closeBtn.addEventListener('click', closeCine);
  if (sndBtn) sndBtn.addEventListener('click', function () {
    film.muted = !film.muted;
    setSound(!film.muted);
    if (!film.muted) tryPlay(film);
  });
  if (film) film.addEventListener('click', function () { if (film.paused) tryPlay(film); else film.pause(); });

  /* ---------- Rutas ---------- */
  var back = 'films'; /* adónde vuelve "Work –" */
  function route() {
    var h = (location.hash || '').slice(1);
    if (h !== 'work') back = h || 'films';
    closeCine();
    releaseStills();
    var k = slugs.indexOf(h);
    if (isProject(h) && views[h]) {
      /* Ida y vuelta (14/12/2026): si se vuelve al proyecto anterior (con "Prev", con la ruedita hacia atrás o con el
         botón de atrás del navegador), la tira se retoma donde había quedado. Si nunca se la movió y se llegó con la
         ruedita, se abre por el final, como si fuera una sola tira larga. En cualquier otro caso arranca del principio. */
      var cameFrom = isProject(current) ? views[current] : null;
      var isBack = !!cameFrom && cameFrom !== views[h] && prevOf(cameFrom) === h;
      var keep = isBack ? (lastPos[h] > 0 ? lastPos[h] : (wheelBack === h ? Infinity : 0)) : 0;
      wheelBack = '';
      if (k >= 0) { i = k; place(); }
      dressPosters(views[h]);
      show(h);
      views[h].scrollTop = 0;
      openedAt = Date.now();
      resetReel(views[h]);
      dress();
      if (keep) resumeReel(views[h], keep);
      filmFirst(views[h], !!keep);
      return;
    }
    if (h.indexOf('stills-') === 0 && views.stills) {
      show('stills');
      views.stills.scrollTop = 0;
      fit();
      var target = d.getElementById('s-' + h.slice(7));
      if (target && target.scrollIntoView) target.scrollIntoView();
      return;
    }
    if (h === 'contact') {
      show('about');
      var c = $('#contact');
      if (c && c.scrollIntoView) c.scrollIntoView();
      return;
    }
    show(views[h] && slugs.indexOf(h) < 0 ? h : 'films');
    if (views[current]) views[current].scrollTop = 0;
    fit();
  }

  /* ---------- Tiras de fotos (stills) ---------- */
  function step(el) { var f = el.firstElementChild; return f ? f.getBoundingClientRect().width + 8 : el.clientWidth; }
  function updateCount(el) {
    var nav = $('.reel-nav[data-for="' + el.id + '"]');
    if (!nav) return;
    var total = el.children.length;
    var at = Math.round(el.scrollLeft / Math.max(1, step(el)));
    if (el.scrollLeft > 0 && el.scrollLeft + el.clientWidth >= el.scrollWidth - 2) at = total - 1;
    at = Math.min(total - 1, Math.max(0, at));
    var c = $('.reel-count', nav);
    if (c) c.textContent = (at + 1) + ' / ' + total;
  }
  /* Las flechas de una tira solo aparecen si hay algo más para ver. */
  function fit() {
    $$('.series .reel-nav').forEach(function (nav) {
      var el = d.getElementById(nav.dataset.for);
      if (el && el.clientWidth) nav.hidden = el.scrollWidth <= el.clientWidth + 2;
    });
  }
  var again = null;
  function settle() { fit(); dress(); }
  window.addEventListener('resize', function () { clearTimeout(again); again = setTimeout(settle, 120); });
  window.addEventListener('load', settle);
  if (d.fonts && d.fonts.ready && d.fonts.ready.then) d.fonts.ready.then(dress);
  $$('.reel-nav').forEach(function (nav) {
    var el = d.getElementById(nav.dataset.for);
    if (!el) return;
    $$('button', nav).forEach(function (b) {
      b.addEventListener('click', function () {
        el.scrollBy({ left: (Number(b.dataset.step) || 1) * step(el), behavior: 'smooth' });
      });
    });
    var tick = null;
    el.addEventListener('scroll', function () {
      if (tick) return;
      tick = setTimeout(function () { tick = null; updateCount(el); }, 80);
    }, { passive: true });
  });

  /* ---------- Work: "Work +" abre la lista; "Work –" la cierra y vuelve adonde estabas ---------- */
  $$('a[data-nav="work"]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      if (current !== 'work') return;
      e.preventDefault();
      location.hash = back === 'work' ? 'films' : back;
    });
  });

  /* ---------- Work: al pasar el mouse por un título, su clip o su foto aparece detrás de los títulos ----------
     (14/12/2026, pedido de Manu: "como Flo, que se vea atrás de las palabras, así no tapa".) Antes era una cajita
     4:3 al lado del cursor (como Massek): tapaba los títulos vecinos y recortaba los clips.
     - Va centrada en el cursor y lo sigue, siempre entera en pantalla y por debajo de la cabecera. De costado lo
       sigue hasta donde llega el título: así el título siempre queda sobre su imagen (en lo de Flo pasa lo mismo,
       porque ahí solo las palabras son link; acá es link todo el renglón, para que no parpadee al bajar por la lista).
     - Cada clip y cada foto con su forma real, sin recortar (16:10, 4:3 o 4:5), todos con un tamaño parecido.
     - Una capa por trabajo: se crea la primera vez que se pasa por su título y aparece cuando ya tiene imagen.
       Al pasar de un título a otro, una se va mientras la otra llega.
     Clip en loop si el trabajo es video; foto si es una serie de fotos. Solo con mouse. */
  var hov = $('.work-hover');
  var hovLayers = {}, hovNow = null, hovAt = null, hovSpan = null, hovTimer = 0;
  var px = 0, py = 0, qx = 0, qy = 0, glide = 0;
  function slide() {
    px += (qx - px) * 0.2; py += (qy - py) * 0.2;
    hov.style.transform = 'translate3d(' + px.toFixed(1) + 'px,' + py.toFixed(1) + 'px,0)';
    glide = (Math.abs(qx - px) > 0.4 || Math.abs(qy - py) > 0.4) ? requestAnimationFrame(slide) : 0;
  }
  /* El tamaño de una capa: todas con la misma superficie, cada una con su forma. Nunca más grande que el lugar
     que queda entre la cabecera y el borde de abajo. */
  function hovShape(L) {
    var vw = window.innerWidth, vh = window.innerHeight, bar = $('.top');
    var top = (bar ? bar.getBoundingClientRect().bottom : 0) + 8;
    var side = Math.max(280, Math.min(vw * 0.38, vh * 0.62, 640));
    var w = side * Math.sqrt(L.ar), h = side / Math.sqrt(L.ar);
    var k = Math.min(1, (vh - top - 12) / h, (vw - 24) / w);
    L.w = Math.round(w * k); L.h = Math.round(h * k); L.top = top;
    L.el.style.width = L.w + 'px'; L.el.style.height = L.h + 'px';
    L.el.style.margin = (-L.h / 2) + 'px 0 0 ' + (-L.w / 2) + 'px';
  }
  /* El centro de la capa va donde está el cursor, sin dejar que se salga de la pantalla. */
  function hovAim(jump) {
    var L = hovNow;
    if (!hovAt || !L || !L.w) return;
    var x = hovSpan ? Math.max(hovSpan[0], Math.min(hovSpan[1], hovAt.x)) : hovAt.x;
    qx = Math.max(12 + L.w / 2, Math.min(window.innerWidth - 12 - L.w / 2, x));
    qy = Math.max(L.top + L.h / 2, Math.min(window.innerHeight - 12 - L.h / 2, hovAt.y));
    if (jump) { px = qx; py = qy; }
    if (!glide) glide = requestAnimationFrame(slide);
  }
  function hovShow(L) {
    hovShape(L);
    hovAim(!hov.classList.contains('on'));
    hov.classList.add('on');
    L.el.classList.add('on');
    if (L.video) tryPlay(L.el);
  }
  /* La capa se va; su clip se frena cuando ya no se ve. */
  function hovRest(L) {
    L.el.classList.remove('on');
    if (L.video) setTimeout(function () { if (hovNow !== L) { try { L.el.pause(); } catch (e) {} } }, 320);
  }
  function hovLayer(a) {
    /* Si la persona pidió menos movimiento, en vez del clip va su frame. */
    var still = a.dataset.kind !== 'video' || calm;
    var src = a.dataset.kind === 'video' && still ? a.dataset.poster : a.dataset.media;
    if (!src) return null;
    if (hovLayers[src]) return hovLayers[src];
    var el = d.createElement(still ? 'img' : 'video');
    /* Hasta que llega la imagen, la capa tiene una forma de prueba y no se ve. */
    var L = { el: el, video: !still, ar: still ? 0.8 : 1.6, w: 0, h: 0, top: 0, ready: false };
    var ready = function () {
      var w = still ? el.naturalWidth : el.videoWidth, h = still ? el.naturalHeight : el.videoHeight;
      if (L.ready || !w || !h) return;
      L.ar = w / h; L.ready = true;
      if (hovNow === L) hovShow(L);
    };
    if (still) {
      el.alt = ''; el.decoding = 'async';
      el.addEventListener('load', ready);
    } else {
      el.muted = true; el.loop = true; el.playsInline = true; el.preload = 'auto';
      el.setAttribute('muted', ''); el.setAttribute('playsinline', ''); el.setAttribute('disablepictureinpicture', '');
      el.addEventListener('loadeddata', ready);
    }
    hov.appendChild(el);
    el.src = src;
    hovLayers[src] = L;
    return L;
  }
  function hideHover() {
    if (!hov) return;
    var L = hovNow;
    hovNow = null;
    if (L) hovRest(L);
    clearTimeout(hovTimer);
    hovTimer = setTimeout(function () { if (!hovNow) hov.classList.remove('on'); }, 320);
  }
  if (hov && window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    $$('.work-item').forEach(function (a) {
      a.addEventListener('mouseenter', function (e) {
        if (wide && !wide.matches) return;   /* en una ventana angosta no hay preview: no se carga nada */
        var L = hovLayer(a), name = $('.work-name', a), words = name && d.createRange ? d.createRange() : null, box = null;
        if (words) { words.selectNodeContents(name); box = words.getBoundingClientRect(); }   /* de dónde a dónde van las letras */
        hovAt = { x: e.clientX, y: e.clientY };
        hovSpan = box && box.width ? [box.left, box.right] : null;
        if (hovNow && hovNow !== L) hovRest(hovNow);
        hovNow = L;
        clearTimeout(hovTimer);
        if (!L) return;
        if (L.ready) { hovShow(L); return; }
        /* Todavía sin imagen: se acomoda bajo el cursor, invisible, y empieza a cargar. Aparece sola cuando está. */
        hovShape(L);
        hovAim(!hov.classList.contains('on'));
        if (L.video) tryPlay(L.el);
      });
      a.addEventListener('mousemove', function (e) {
        hovAt = { x: e.clientX, y: e.clientY };
        if (hovNow) hovAim(false);
      });
      a.addEventListener('mouseleave', hideHover);
    });
  }

  /* ---------- Teclado ---------- */
  d.addEventListener('keydown', function (e) {
    if (cinema && !cinema.hidden) {
      if (e.key === 'Escape') closeCine();
      return;
    }
    var k = slugs.indexOf(current);
    if (k >= 0) {
      if (e.key === 'Escape') location.hash = 'films';
      /* De costado, las flechas mueven la tira; al próximo proyecto se pasa con Next. */
      if (projH() && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
        var sc = scrollerOf(views[current]);
        if (sc) sc.scrollBy({ left: (e.key === 'ArrowRight' ? 1 : -1) * sc.clientWidth * 0.6, behavior: calm ? 'auto' : 'smooth' });
        e.preventDefault();
        return;
      }
      if (e.key === 'ArrowRight') location.hash = slugs[(k + 1) % n];
      if (e.key === 'ArrowLeft') location.hash = slugs[(k - 1 + n) % n];
      return;
    }
    if (isProject(current)) {
      if (e.key === 'Escape') location.hash = 'work';
      return;
    }
    if (current === 'work') {
      if (e.key === 'Escape') location.hash = back === 'work' ? 'films' : back;
      return;
    }
    if (current !== 'films' || gridMode()) return;
    if (e.key === 'ArrowDown' || (sideMode() && e.key === 'ArrowRight')) { spin(1); e.preventDefault(); }
    if (e.key === 'ArrowUp' || (sideMode() && e.key === 'ArrowLeft')) { spin(-1); e.preventDefault(); }
  });

  /* ---------- Copiar el mail ---------- */
  var copy = $('#copy');
  if (copy) {
    var timer = null;
    copy.addEventListener('click', function () {
      try {
        navigator.clipboard.writeText(copy.dataset.copy).then(function () {
          copy.textContent = 'Copied';
          clearTimeout(timer);
          timer = setTimeout(function () { copy.textContent = 'Copy address'; }, 2000);
        }, function () {});
      } catch (e) {}
    });
  }

  /* ---------- Entrada: mi nombre sube, mis frames pasan por dentro de las letras y la página se abre ---------- */
  var intro = $('#intro');
  var reel = intro ? (intro.dataset.reel || '').split(',').filter(Boolean) : [];
  var pics = [];
  var waits = [];
  function loadReel() {
    if (pics.length) return;
    reel.forEach(function (src) {
      var im = new Image();
      im.onload = function () { im.ok = true; };
      im.src = src;
      pics.push(im);
    });
  }
  function playIntro() {
    if (!intro || calm) return;
    waits.forEach(clearTimeout); waits = [];
    function later(fn, ms) { waits.push(setTimeout(fn, ms)); }
    var name = $('.intro-name', intro);
    var spans = $$('.mask > span', intro);
    function clean() { intro.classList.remove('reel'); spans.forEach(function (sp) { sp.style.backgroundImage = ''; }); }
    intro.hidden = false;
    intro.classList.remove('in', 'out');
    clean();
    loadReel();
    /* La portada de costado espera quieta, con el primer proyecto al medio, hasta que la página termina de abrirse
       (3,55 s) y un ratito más; después empieza a girar. */
    stirred = now() + 2750;
    void intro.offsetWidth;
    intro.classList.add('in');
    later(function () {
      var ready = pics.filter(function (p) { return p.ok && p.naturalWidth; });
      if (ready.length < 3) return;
      var n = 0;
      intro.classList.add('reel');
      var tick = function () {
        /* Medidas del armado, sin contar el movimiento: así la imagen calza aunque el nombre siga subiendo. */
        var bw = name.offsetWidth, bh = name.offsetHeight;
        var im = ready[n % ready.length];
        var w = bw, h = w * im.naturalHeight / im.naturalWidth;
        if (h < bh) { h = bh; w = h * im.naturalWidth / im.naturalHeight; }
        spans.forEach(function (sp) {
          sp.style.backgroundImage = 'linear-gradient(rgba(20,20,18,.2),rgba(20,20,18,.2)),url("' + im.src + '")';
          sp.style.backgroundSize = 'auto, ' + w.toFixed(0) + 'px ' + h.toFixed(0) + 'px';
          sp.style.backgroundPosition = '0 0, ' + (name.offsetLeft - sp.offsetLeft + (bw - w) / 2).toFixed(0) + 'px ' + (name.offsetTop - sp.offsetTop + (bh - h) / 2).toFixed(0) + 'px';
        });
        n++;
        if (n < 13) later(tick, n < 4 ? 160 : 100); else later(clean, 110);
      };
      tick();
    }, 880);
    later(function () { intro.classList.add('out'); }, 2700);
    later(function () { intro.hidden = true; }, 3550);
  }
  if (intro) {
    if (calm) {
      intro.hidden = true;
    } else {
      loadReel();
      var started = false;
      var begin = function () {
        if (started || d.visibilityState === 'hidden') return;
        started = true;
        playIntro();
      };
      if (d.fonts && d.fonts.ready && d.fonts.ready.then) d.fonts.ready.then(function () { setTimeout(begin, 250); });
      setTimeout(begin, 1100);
      d.addEventListener('visibilitychange', begin);
    }
    var replayBtn = $('#replay');
    if (replayBtn) replayBtn.addEventListener('click', playIntro);
  }

  /* ---------- El punto que sigue al mouse ---------- */
  var dot = $('#dot');
  if (dot && window.matchMedia && window.matchMedia('(pointer: fine)').matches && !calm) {
    var tx = 0, ty = 0, x = 0, y = 0, live = false;
    var dotLabel = dot.querySelector('span');
    var follow = function () {
      x += (tx - x) * 0.22; y += (ty - y) * 0.22;
      dot.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)';
      if (Math.abs(tx - x) > 0.1 || Math.abs(ty - y) > 0.1) requestAnimationFrame(follow); else live = false;
    };
    var point = function (t) {
      /* Sobre las fotos de la fila del frente, el punto se agranda y dice "Watch": reemplaza al viejo "Open film".
         Sobre el título (que también es link) queda el punto grande de siempre. */
      var lab = t ? t.closest('.row[data-d="0"] .row-frames, .row[data-d="0"] .row-hero') : null;
      var hit = t ? t.closest('a, button, .tile, figure, video') : null;
      /* En Work, el que acompaña al cursor es el preview: el punto queda chiquito. */
      if (hit && hit.closest('.work-item')) hit = null;
      /* En el proyecto de costado, el punto dice "Play" sobre el film y "Drag" sobre la tira. */
      var reel = t && projH() && wide && wide.matches ? t.closest('.view-project .p-stage') : null;
      var over = reel ? (t.closest('.play') ? 'Sound' : (t.closest('.p-ahead') ? 'Next' : (t.closest('figure') ? 'Drag' : ''))) : '';
      if (over) {
        if (dotLabel) dotLabel.textContent = over;
        dot.classList.add('label'); dot.classList.remove('big');
      } else if (lab) {
        var row = lab.closest('.row');
        if (dotLabel && row) dotLabel.textContent = row.dataset.label || 'Watch';
        dot.classList.add('label'); dot.classList.remove('big');
      } else {
        dot.classList.remove('label');
        if (hit) dot.classList.add('big'); else dot.classList.remove('big');
      }
    };
    d.addEventListener('mousemove', function (e) {
      tx = e.clientX; ty = e.clientY;
      if (!dot.classList.contains('on')) { x = tx; y = ty; dot.classList.add('on'); }
      point(e.target && e.target.closest ? e.target : null);
      if (!live) { live = true; requestAnimationFrame(follow); }
    }, { passive: true });
    /* En las portadas que giran solas, los proyectos pasan por abajo del cursor aunque el mouse esté quieto. */
    dotRefresh = function () {
      if (!dot.classList.contains('on') || !d.elementFromPoint) return;
      var under = d.elementFromPoint(tx, ty);
      point(under && under.closest ? under : null);
    };
    d.documentElement.addEventListener('mouseleave', function () { dot.classList.remove('on'); });
  }

  place();
  route();
  window.addEventListener('hashchange', route);
  setTimeout(function () { if (wheel) wheel.classList.add('ready'); }, 80);
})();
