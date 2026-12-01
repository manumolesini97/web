(function () {
  'use strict';

  var d = document;
  var root = d.documentElement;
  function $(s, r) { return (r || d).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || d).querySelectorAll(s)); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }

  var rows = $$('.row');
  var n = rows.length;
  var i = 0;
  var slugs = rows.map(function (r) { return r.dataset.slug; });
  var views = { films: $('#v-films'), stills: $('#v-stills'), about: $('#v-about') };
  var current = 'films';
  var cinema = $('#cinema');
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
      r.style.setProperty('--ty', (dist * 116) + '%');
      r.style.setProperty('--rx', (-dist * 34) + 'deg');
      r.style.setProperty('--sc', ad === 0 ? 1 : 0.94);
      r.style.setProperty('--op', ad === 0 ? 1 : (ad === 1 ? 0.3 : 0));
      r.style.setProperty('--gs', ad === 0 ? 0 : 1);
      r.style.visibility = ad <= 1 ? 'visible' : 'hidden';
      r.style.zIndex = String(10 - ad);
      r.style.pointerEvents = ad <= 1 ? 'auto' : 'none';
      r.dataset.d = String(dist);
      if (ad === 0) r.removeAttribute('aria-hidden'); else r.setAttribute('aria-hidden', 'true');
      $$('a.open, .ghost', r).forEach(function (el) { el.tabIndex = ad === 0 && el.className !== 'ghost' ? 0 : -1; });
      var v = $('video', r);
      if (v) { if (ad === 0 && cinema.hidden) { tryPlay(v); } else { v.pause(); } }
    });
    if (counter) counter.textContent = pad(i + 1);
  }

  function go(k) { i = ((k % n) + n) % n; place(); }

  function tryPlay(v) {
    try { var p = v.play(); if (p && p.catch) p.catch(function () {}); } catch (e) {}
  }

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

  /* ---------- Vistas y sala de cine ---------- */
  function show(name) {
    current = name;
    Object.keys(views).forEach(function (k) { if (views[k]) views[k].hidden = k !== name; });
    $$('[data-nav]').forEach(function (a) {
      if (a.dataset.nav === name) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
  }

  function openCine(slug) {
    if (cinema.hidden) lastFocus = d.activeElement;
    cinema.hidden = false;
    main.inert = true; top.inert = true;
    $$('.cine', cinema).forEach(function (a) {
      var on = a.dataset.slug === slug;
      a.hidden = !on;
      var v = $('video', a);
      if (on) {
        var reel = $('.reel', a);
        if (reel) { reel.scrollLeft = 0; updateCount(reel); }
        if (v) { v.muted = true; setSound(a, false); tryPlay(v); }
      } else if (v) { v.pause(); }
    });
    rows.forEach(function (r) { var v = $('video', r); if (v) v.pause(); });
    var c = $('#close');
    if (c) c.focus();
  }

  function closeCine() {
    if (cinema.hidden) return;
    cinema.hidden = true;
    main.inert = false; top.inert = false;
    $$('video', cinema).forEach(function (v) { v.pause(); });
    place();
    if (lastFocus && lastFocus.focus) { try { lastFocus.focus(); } catch (e) {} }
  }

  function setSound(article, on) {
    var b = $('.snd', article);
    if (!b) return;
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    b.textContent = on ? 'Sound on' : 'Sound off';
  }
  $$('.snd').forEach(function (b) {
    b.addEventListener('click', function () {
      var a = b.closest('.cine');
      var v = a && $('video', a);
      if (!v) return;
      v.muted = !v.muted;
      setSound(a, !v.muted);
      if (!v.muted) tryPlay(v);
    });
  });

  function route() {
    var h = (location.hash || '').slice(1);
    var k = slugs.indexOf(h);
    if (k >= 0) { show('films'); i = k; place(); openCine(h); return; }
    closeCine();
    if (h === 'contact') {
      show('about');
      var c = $('#contact');
      if (c && c.scrollIntoView) c.scrollIntoView();
      return;
    }
    show(views[h] ? h : 'films');
    if (views[current]) views[current].scrollTop = 0;
    fit();
  }

  /* ---------- Tiras de imágenes (frames y stills) ---------- */
  function step(el) { var f = el.firstElementChild; return f ? f.getBoundingClientRect().width + 8 : el.clientWidth; }
  function updateCount(el) {
    var nav = $('.reel-nav[data-for="' + el.id + '"]');
    if (!nav) return;
    var total = el.children.length;
    var isReel = el.classList.contains('reel');
    var at = Math.round(el.scrollLeft / Math.max(1, isReel ? el.clientWidth : step(el)));
    if (!isReel && el.scrollLeft > 0 && el.scrollLeft + el.clientWidth >= el.scrollWidth - 2) at = total - 1;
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
  window.addEventListener('resize', fit);
  window.addEventListener('load', fit);
  $$('.reel-nav').forEach(function (nav) {
    var el = d.getElementById(nav.dataset.for);
    if (!el) return;
    $$('button', nav).forEach(function (b) {
      b.addEventListener('click', function () {
        var dir = Number(b.dataset.step) || 1;
        var by = el.classList.contains('reel') ? el.clientWidth : step(el);
        el.scrollBy({ left: dir * by, behavior: 'smooth' });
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
    if (!cinema.hidden) {
      if (e.key === 'Escape') { location.hash = 'films'; return; }
      var reel = $('.cine:not([hidden]) .reel', cinema);
      if (reel && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
        reel.scrollBy({ left: (e.key === 'ArrowRight' ? 1 : -1) * reel.clientWidth, behavior: 'smooth' });
        e.preventDefault();
      }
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

  /* ---------- Vista previa: comparar tipografías ---------- */
  function setType(t) {
    root.dataset.type = t;
    $$('[data-type-set]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.typeSet === t ? 'true' : 'false'); });
  }
  var pv = $$('[data-type-set]');
  if (pv.length) {
    try { var saved = localStorage.getItem('mm-type'); if (saved === 'serif' || saved === 'sans') setType(saved); } catch (e) {}
    pv.forEach(function (b) {
      b.addEventListener('click', function () {
        setType(b.dataset.typeSet);
        try { localStorage.setItem('mm-type', b.dataset.typeSet); } catch (e) {}
      });
    });
  }

  place();
  route();
  window.addEventListener('hashchange', route);
})();
