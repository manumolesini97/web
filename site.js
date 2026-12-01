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
  var views = {};
  $$('[data-view]').forEach(function (v) { views[v.dataset.view] = v; });
  var current = 'films';
  var cinema = $('#cinema');
  var film = $('#film');
  var main = $('#main');
  var top = $('#top');
  var counter = $('#counter');
  var lastFocus = null;

  /* ---------- La rueda ---------- */
  function place() {
    rows.forEach(function (r, idx) {
      var dist = idx - i;
      if (dist > n / 2) dist -= n;
      if (dist < -n / 2) dist += n;
      var ad = Math.abs(dist);
      r.style.setProperty('--d', String(dist));
      r.style.setProperty('--sc', ad === 0 ? 1 : 0.92);
      r.style.setProperty('--op', ad === 0 ? 1 : (ad === 1 ? 0.34 : 0));
      r.style.setProperty('--gs', ad === 0 ? 0 : 1);
      r.style.visibility = ad <= 1 ? 'visible' : 'hidden';
      r.style.zIndex = String(10 - ad);
      r.style.pointerEvents = ad <= 1 ? 'auto' : 'none';
      r.dataset.d = String(dist);
      if (ad === 0) r.removeAttribute('aria-hidden'); else r.setAttribute('aria-hidden', 'true');
      $$('a.open', r).forEach(function (el) { el.tabIndex = ad === 0 ? 0 : -1; });
      $$('.ghost', r).forEach(function (el) { el.tabIndex = -1; });
    });
    if (counter) counter.textContent = pad(i + 1);
  }

  function go(k) { i = ((k % n) + n) % n; place(); }

  var wheel = $('#wheel');
  var acc = 0, locked = false, lastWheel = 0, lastSpin = 0;
  if (wheel) {
    wheel.addEventListener('wheel', function (e) {
      var now = Date.now();
      var gap = now - lastWheel;
      lastWheel = now;
      if (locked) {
        if (gap > 180 || now - lastSpin > 1400) { locked = false; acc = 0; } else { return; }
      }
      acc += e.deltaY || 0;
      if (Math.abs(acc) < 24) return;
      var dir = acc > 0 ? 1 : -1;
      acc = 0; locked = true; lastSpin = now;
      go(i + dir);
    }, { passive: true });

    var touchY = null;
    wheel.addEventListener('touchstart', function (e) {
      var t = e.touches && e.touches[0];
      touchY = t ? t.clientY : null;
    }, { passive: true });
    wheel.addEventListener('touchend', function (e) {
      var t = e.changedTouches && e.changedTouches[0];
      if (touchY == null || !t) return;
      var dy = touchY - t.clientY;
      touchY = null;
      if (Math.abs(dy) > 40) go(i + (dy > 0 ? 1 : -1));
    }, { passive: true });
  }

  var prev = $('#prev'), next = $('#next');
  if (prev) prev.addEventListener('click', function () { go(i - 1); });
  if (next) next.addEventListener('click', function () { go(i + 1); });
  $$('.ghost').forEach(function (b) {
    b.addEventListener('click', function () { go(slugs.indexOf(b.parentNode.dataset.slug)); });
  });

  /* ---------- Vistas ---------- */
  function show(name) {
    current = name;
    Object.keys(views).forEach(function (k) { views[k].hidden = k !== name; });
    var tab = slugs.indexOf(name) >= 0 ? 'films' : name;
    $$('[data-nav]').forEach(function (a) {
      if (a.dataset.nav === tab) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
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
    var one = 100 * avail / widthOf(text);
    var size, wrap = false;
    if (one >= (narrow ? 58 : 84)) {
      size = Math.min(one, cap);
    } else {
      var widest = Math.max.apply(null, text.split(' ').map(widthOf));
      size = Math.min(100 * avail / widest, cap);
      wrap = true;
    }
    h.removeChild(probe);
    h.style.fontSize = Math.floor(size) + 'px';
    h.style.whiteSpace = wrap ? 'normal' : 'nowrap';
  }

  /* El mosaico: filas justificadas de borde a borde. En pantallas angostas, de a dos. */
  function layMosaic(view) {
    var m = $('.mosaic', view);
    if (!m) return;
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
    if (!v || slugs.indexOf(current) < 0) return;
    fitTitle(v);
    layMosaic(v);
  }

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
  function openCine(src, title) {
    if (!cinema || !film) return;
    lastFocus = d.activeElement;
    cinema.hidden = false;
    main.inert = true; top.inert = true;
    var t = $('#cine-title');
    if (t) t.textContent = title || '';
    if (film.getAttribute('src') !== src) film.setAttribute('src', src);
    film.muted = true; setSound(false);
    tryPlay(film);
    var c = $('#close');
    if (c) c.focus();
  }
  function closeCine() {
    if (!cinema || cinema.hidden) return;
    cinema.hidden = true;
    main.inert = false; top.inert = false;
    if (film) film.pause();
    if (lastFocus && lastFocus.focus) { try { lastFocus.focus(); } catch (e) {} }
  }
  $$('.play').forEach(function (b) {
    b.addEventListener('click', function () { openCine(b.dataset.video, b.dataset.title); });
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
  function route() {
    var h = (location.hash || '').slice(1);
    closeCine();
    var k = slugs.indexOf(h);
    if (k >= 0 && views[h]) {
      i = k; place();
      show(h);
      views[h].scrollTop = 0;
      dress();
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

  /* ---------- Teclado ---------- */
  d.addEventListener('keydown', function (e) {
    if (cinema && !cinema.hidden) {
      if (e.key === 'Escape') closeCine();
      return;
    }
    var k = slugs.indexOf(current);
    if (k >= 0) {
      if (e.key === 'Escape') location.hash = 'films';
      if (e.key === 'ArrowRight') location.hash = slugs[(k + 1) % n];
      if (e.key === 'ArrowLeft') location.hash = slugs[(k - 1 + n) % n];
      return;
    }
    if (current !== 'films') return;
    if (e.key === 'ArrowDown') { go(i + 1); e.preventDefault(); }
    if (e.key === 'ArrowUp') { go(i - 1); e.preventDefault(); }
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

  place();
  route();
  window.addEventListener('hashchange', route);
  setTimeout(function () { if (wheel) wheel.classList.add('ready'); }, 80);
})();
