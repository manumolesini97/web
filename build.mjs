// Genera index.html a partir de content.json.
// Uso:  node build.mjs            → versión para publicar
//       node build.mjs --preview  → versión de revisión (título corto)
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const preview = process.argv.includes('--preview');
const here = (p) => new URL(p, import.meta.url);
const source = process.env.CONTENT || './content.json';
const { site, films: everyFilm, stills: everyStill, workOrder } = JSON.parse(readFileSync(here(source), 'utf8'));
// Proyectos guardados (27/12/2026, pedido de Manu): un film con "hidden": true en content.json no sale en ninguna parte
// de la web (portada, Work, su página, los datos para Google y las AIs) y sus archivos no se publican. Todo lo suyo
// queda en content.json, así volver a mostrarlo es sacar esa línea. Una serie de fotos que iba en la portada después
// de un film guardado pasa a ir después del film anterior que sí se ve.
const hiddenSlugs = new Set(everyFilm.filter((f) => f.hidden).map((f) => f.slug));
const allFilms = everyFilm.filter((f) => !f.hidden);
// Lo mismo con un párrafo de la bio del About (27/12/2026, pedido de Manu): en content.json puede ir como texto o como
// { "text": "...", "hidden": true }. Guardado, no sale en la página; el texto queda ahí para volver a mostrarlo.
const bioParas = (site.bioAbout || site.bio).filter((p) => !(p && p.hidden)).map((p) => (typeof p === 'string' ? p : p.text));
// La etiqueta de arriba de mi mail en el About (site.baseLine) va por partes, con la misma regla: una parte guardada no sale.
const baseLine = (site.baseLine || ['London based.', 'Worldwide reach.']).filter((p) => !(p && p.hidden)).map((p) => (typeof p === 'string' ? p : p.text)).join(' ');
// Mi mail también se puede guardar (31/12/2026, pedido de Manu): con "emailHidden": true en content.json no sale en el About
// (ni la dirección ni "Copy address") ni en los datos para Google y las AIs. La dirección sigue anotada en site.email.
// "Contact", arriba, sigue llevando a ese bloque, donde quedan la etiqueta e Instagram.
const showMail = !site.emailHidden;
const stills = everyStill.map((x) => {
  if (!hiddenSlugs.has(x.homeAfter)) return x;
  const onHome = everyFilm.filter((f) => f.home !== false);
  const before = onHome.slice(0, onHome.findIndex((f) => f.slug === x.homeAfter)).filter((f) => !f.hidden).pop();
  return { ...x, homeAfter: (before || onHome.find((f) => !f.hidden) || {}).slug };
});
// Vista previa (10/12/2026): adentro del artifact de revisión no se puede leer Mux, y el film no arranca.
// Si existe una copia liviana (assets/video/<slug>-preview.mp4, que no va al repositorio), la vista previa usa esa.
// La web real lee siempre de Mux.
const films = preview
  ? allFilms.map((f) => (f.mux && existsSync(here(`./assets/video/${f.slug}-preview.mp4`)) ? { ...f, mux: undefined, video: `${f.slug}-preview.mp4` } : f))
  : allFilms;

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// Los nombres de la línea chica no se parten al cambiar de renglón (13/12/2026): en la portada, "Alexander / Zverev"
// quedaba cortado en dos. El corte cae solo entre nombres (después de la coma, del & o del punto medio).
// La caption de un trabajo puede venir en varios renglones (\n en content.json): cada uno va en su línea, para que
// se lea clarito (Sevilla, 14/12/2026: el film, por qué es personal y los números, uno abajo del otro).
// Las palabras con guion (Al-Andalus, bite-size) no se parten al final del renglón.
const caption = (s) => {
  const rows = esc(s || '').split('\n').map((t) => t.trim()).filter(Boolean)
    .map((t) => t.replace(/[A-Za-zÀ-ÿ0-9]+(?:-[A-Za-zÀ-ÿ0-9]+)+/g, (w) => `<span class="nb">${w}</span>`));
  return rows.length > 1 ? rows.map((t) => `<span class="desc-line">${t}</span>`).join('') : rows.join('');
};
const oneLine = (s) => (s || '').replace(/\s*\n\s*/g, ' ');
const names = (s) => esc(s).split(/(, | &amp; | · )/).map((t, k) => (k % 2 ? t : `<span class="nb">${t}</span>`)).join('');
const pad = (n) => String(n).padStart(2, '0');
// El año no se muestra en ninguna página (decisión de Manu, 04/12/2026): queda solo en los datos para AI.
const img = (p, cls, eager) =>
  `<img${cls ? ` class="${cls}"` : ''} src="assets/img/${p.src}" width="${p.w}" height="${p.h}" alt="${esc(p.alt)}" style="aspect-ratio:${p.w}/${p.h}"${eager ? '' : ' loading="lazy" decoding="async"'}>`;
const arrow = (dir) => {
  const paths = {
    right: 'M2.5 8H13.5M9 3.5L13.5 8L9 12.5',
    left: 'M13.5 8H2.5M7 3.5L2.5 8L7 12.5',
    up: 'M8 13.5V2.5M3.5 7L8 2.5L12.5 7',
    down: 'M8 2.5V13.5M3.5 9L8 13.5L12.5 9',
  };
  return `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="${paths[dir]}"></path></svg>`;
};
const reelNav = (target, count, label) =>
  count > 1
    ? `<div class="reel-nav" data-for="${target}">
<button type="button" class="icon-btn" data-step="-1" aria-label="Previous ${label}">${arrow('left')}</button>
<span class="reel-count" aria-live="polite">1 / ${count}</span>
<button type="button" class="icon-btn" data-step="1" aria-label="Next ${label}">${arrow('right')}</button>
</div>`
    : '';
const videoRatio = (f) => f.videoRatio || '4/3';
// Un video puede venir de Mux (data-mux, los films) o de acá (data-src, los loops y los clips cortos).
const vidAttrs = (v) => [v.mux ? `data-mux="${esc(v.mux)}"` : '', v.video ? `data-src="assets/video/${v.video}"` : ''].filter(Boolean).join(' ');
// Mi nombre: serif angosta en mayúsculas, con la inicial de cada palabra en itálica (las M M, que también son mi monograma).
const wordmark = (name) => name.split(' ').map((w) => `<i>${esc(w.charAt(0))}</i>${esc(w.slice(1))}`).join(' ');

// "Based in London, working worldwide" salió del pie (13/12/2026, pedido mío): dónde estoy basada se dice una sola vez,
// en el About, como etiqueta arriba de mi mail ("London based. Worldwide reach.").
const foot = `<footer class="foot">
<span>All films and photographs © ${esc(site.name)}</span>
</footer>`;

// ---------- La cinta: quién soy, dónde trabajo y para qué estoy disponible ----------
// Salió de la portada (13/12/2026, pedido mío). Se dibuja solo si content.json trae "ticker": hoy no lo trae.
const tape = site.ticker
  ? [...site.ticker.map((t) => `<span>${esc(t)}</span>`), site.status ? `<span><b>${esc(site.status)}</b></span>` : ''].join('')
  : '';
// La cinta es corta: se repite para que llene el ancho y gire sin cortes.
const ticker = tape
  ? `<div class="ticker" role="note" aria-label="${esc([...site.ticker, site.status].filter(Boolean).join('. '))}">
<div class="ticker-run" aria-hidden="true"><div class="ticker-half">${tape.repeat(4)}</div><div class="ticker-half">${tape.repeat(4)}</div></div>
</div>`
  : '';

// ---------- Portada: la rueda de films ----------
// En la rueda entran hasta 8 frames por film; la página del proyecto los muestra todos.
const crops = ['4 / 5', '4 / 3'];
// Los trabajos con home: false no entran en la rueda: viven en More work, con su página propia.
const homeFilms = films.filter((f) => f.home !== false);
// Series de fotos en la rueda (04/12/2026, en prueba): entran después del film que dice su homeAfter.
const homeStills = stills.filter((x) => x.homeAfter);
const wheelItems = [];
homeFilms.forEach((f) => {
  wheelItems.push({ kind: 'film', f });
  homeStills.filter((x) => x.homeAfter === f.slug).forEach((x) => wheelItems.push({ kind: 'still', s: x }));
});
// El frame que se mueve en las variantes nuevas de la portada: el primer loop del film (si no hay, su primer frame).
const heroOf = (f) => {
  const keys = f.loops ? Object.keys(f.loops).map(Number).filter((k) => f.frames[k]).sort((a, b) => a - b) : [];
  const k = keys.length ? keys[0] : 0;
  // homePoster (opcional): el primer cuadro del loop, ya en 16:10, para que el póster de la portada no salte ni se recorte mal
  // (Cobolli es vertical: el recorte al centro de su póster dejaba un torso sin cabeza; 13/12/2026).
  return { loop: keys.length ? f.loops[String(k)] : null, poster: f.homePoster || f.frames[k] };
};
// Velocidad (14/12/2026): las fotos que la portada muestra de a dos se ven a 150-240 px de ancho, pero se bajaban a
// 1600 px (unos 400 KB cada una). Si existe "<nombre>-sm.jpg" (720 px de ancho, unos 70 KB), la portada usa esa.
// La página del proyecto sigue usando la grande.
const small = (p) => {
  const sm = p.src.replace(/\.jpg$/, '-sm.jpg');
  return sm !== p.src && existsSync(here(`./assets/img/${sm}`)) ? { ...p, src: sm, w: 720, h: Math.round((p.h * 720) / p.w) } : p;
};
// La entrada (mi nombre con mis frames pasando por dentro de las letras) usaba 13 fotos grandes: 3,6 MB que se
// pedían en el primer segundo, antes que la portada. Si existe "<nombre>-reel.jpg" (960 px de ancho), usa esa:
// cada frame se ve una décima de segundo y solo a través de las letras. Si falta alguna, avisa y usa la grande.
const reelOf = (src) => {
  const sm = src.replace(/\.jpg$/, '-reel.jpg');
  if (sm !== src && existsSync(here(`./assets/img/${sm}`))) return sm;
  console.warn(`Aviso: falta la versión chica para la entrada de ${src} (se usa la grande)`);
  return src;
};
const mediaOf = (p, loop) => (loop
  ? `<video muted loop playsinline disablepictureinpicture preload="none" poster="assets/img/${p.src}" data-src="assets/video/${loop}" aria-label="${esc(p.alt)}"></video>`
  : `<img src="assets/img/${p.src}" width="${p.w}" height="${p.h}" alt="${esc(p.alt)}">`);
const rows = wheelItems
  .map((it, k) => {
    if (it.kind === 'still') {
      // Una serie de fotos: en "Hoy", su tira; en las variantes nuevas, dos fotos 4:5 que ocupan lo mismo que un frame.
      const x = it.s;
      const strip = x.photos.slice(0, 8);
      // Velocidad (14/12/2026): la tira de la portada vieja ("Hoy") ya no se ve en ninguna portada (site.css la esconde),
      // pero sus fotos se bajaban igual al abrir la web: 29 fotos, 11,9 MB que nadie veía. Ya no se escriben.
      const tiles = '';
      const pair = x.photos.slice(0, 2).map((p) => `<span class="pair-cell">${mediaOf(small(p), null)}</span>`).join('');
      return `<article class="row row-photos" data-slug="stills-${x.slug}" data-n="${Math.min(3, strip.length)}" data-label="View">
<div class="row-text">
<span class="eyebrow"><span class="num">${pad(k + 1)}</span>${[x.onFilm ? 'Photographs · Shot on film' : 'Photographs', x.place].filter(Boolean).map((t) => ` · ${esc(t)}`).join('')}</span>
<h2 class="title"><a href="#stills-${x.slug}">${esc(x.title)}</a></h2>
${x.sub ? `<p class="sub">${names(x.sub)}</p>` : ''}
</div>
<a class="row-frames" href="#stills-${x.slug}" tabindex="-1" aria-hidden="true">
${tiles}
</a>
<a class="row-hero" href="#stills-${x.slug}" tabindex="-1" aria-hidden="true"><span class="hero-pair">${pair}</span></a>
<button type="button" class="ghost" aria-label="Show ${esc([x.title, x.sub].filter(Boolean).join(', '))}"></button>
</article>`;
    }
    const f = it.f;
    const strip = f.frames.slice(0, 8);
    const tiles = ''; // la tira vieja ya no se escribe (ver arriba, en las series de fotos)
    const hero = heroOf(f);
    // Material 4:5 (Lacoste, 12/12/2026, elección de Manu): dos 4:5 juntos en el lugar del frame, como las series de fotos,
    // para que se vean completos y la fila siga alineada. Cada uno puede ser un loop (con su póster 4:5) o una foto.
    const heroCell = f.homePair
      ? `<span class="hero-pair">${f.homePair.map((p) => `<span class="pair-cell">${mediaOf(small(p), p.loop)}</span>`).join('')}</span>`
      : `<span class="hero-one">${mediaOf(hero.poster, hero.loop)}</span>`;
    // Sin "Open film": el título es el link, y en la compu el punto que sigue al mouse dice "Watch".
    // Arriba del título va qué es el proyecto: Film, Film + Photographs o Photographs.
    // Las piezas personales lo dicen primero, como Samba (04/12/2026): "Personal · Film + Photographs".
    return `<article class="row" data-slug="${f.slug}" data-n="${Math.min(3, strip.length)}" data-label="Watch">
<div class="row-text">
<span class="eyebrow"><span class="num">${pad(k + 1)}</span>${[f.personal ? 'Personal' : '', f.photos || (f.items || []).some((c) => !c.video) ? 'Film + Photographs' : 'Film', f.place].filter(Boolean).map((t) => ` · ${esc(t)}`).join('')}</span>
<h2 class="title"><a href="#${f.slug}">${esc(f.title)}</a></h2>
${f.sub ? `<p class="sub">${names(f.sub)}</p>` : ''}
</div>
<a class="row-frames" href="#${f.slug}" tabindex="-1" aria-hidden="true">
${tiles}
</a>
<a class="row-hero" href="#${f.slug}" tabindex="-1" aria-hidden="true">${heroCell}</a>
<button type="button" class="ghost" aria-label="Show ${esc([f.title, f.sub].filter(Boolean).join(', '))}"></button>
</article>`;
  })
  .join('\n\n');

// ---------- La vuelta entre proyectos ----------
// Ida y vuelta (14/12/2026, pedido de Manu): antes solo se podía ir para adelante. Cada página lleva también "Prev",
// al proyecto anterior de la vuelta, y en la compu la ruedita hacia atrás, al principio de la tira, vuelve al anterior
// (site.js). Así, si alguien se pasa de proyecto sin querer, vuelve con un gesto y sigue donde estaba.
// Al final de cada página asoma el próximo proyecto, en el orden de la portada, y la vuelta nunca para (05/12/2026).
// Cada parada tiene su dirección, su título y la foto con la que asoma en "Next". Las series de fotos de la portada
// son una parada más (13/12/2026, pedido de Manu: que al pasar de un proyecto al otro también se vean las fotos 35mm).
const stop = (it) => (it.kind === 'film'
  ? { slug: it.f.slug, title: it.f.title, pic: it.f.frames[0] }
  : { slug: `stills-${it.s.slug}`, title: it.s.title, pic: it.s.photos[0] });
const loop = wheelItems.map(stop);
const around = (slug) => {
  const at = loop.findIndex((s) => s.slug === slug);
  return at < 0 ? null : { before: loop[(at - 1 + loop.length) % loop.length], after: loop[(at + 1) % loop.length] };
};
// Los trabajos que no están en la portada (solo en Work +) siguen el orden de la lista: uno lleva al siguiente y el
// último vuelve al primero de la portada. Desde el 14/12/2026 entran también las series de fotos que no están en la
// portada (Tennis), que ahora tienen su página de costado como todos: Radisson, Tennis, Tsitsipas y de vuelta a Stella.
const everyStop = [
  ...films.map((f) => ({ key: f.slug, ...stop({ kind: 'film', f }) })),
  ...stills.map((s) => ({ key: s.slug, ...stop({ kind: 'still', s }) })),
];
const offWheel = (s) => !loop.some((l) => l.slug === s.slug);
const tail = (workOrder || []).map((key) => everyStop.find((s) => s.key === key)).filter((s) => s && offWheel(s));
everyStop.forEach((s) => { if (offWheel(s) && !tail.includes(s)) tail.push(s); });
const near = (slug) => {
  const on = around(slug);
  if (on) return on;
  const at = tail.findIndex((s) => s.slug === slug);
  return { before: at > 0 ? tail[at - 1] : loop[loop.length - 1], after: at < tail.length - 1 ? tail[at + 1] : loop[0] };
};

// ---------- La página de cada film: título gigante y mosaico ----------
const projects = films
  .map((f, k) => {
    // El orden sigue la línea de la portada y vuelve a empezar (05/12/2026, pedido de Manu: que la rueda nunca pare).
    // Los que van solo en More work siguen el orden de la lista.
    // Desde el 13/12/2026 (pedido de Manu) la vuelta también pasa por las series de fotos de la portada (35mm).
    const { before, after } = near(f.slug);
    const ahead = after.pic;
    // poster (opcional): el primer frame real del film, para que no salte al arrancar. Si está, todos los frames son stills.
    const poster = f.poster || f.frames[0];
    const hasFilm = Boolean(f.video || f.mux);
    const label = esc([f.title, f.sub].filter(Boolean).join(', '));
    // Sin sonido (Stella Artois, 06/12/2026: los videos no tienen audio): el film no es un botón y no lleva "Sound off".
    const hero = !hasFilm
      ? ''
      : f.silent
        ? `<figure class="play is-silent" style="--r:${videoRatio(f).replace('/', ' / ')}" aria-label="${label}">
${poster ? img(poster, '', false) : ''}
<video class="p-auto" muted loop playsinline preload="none" ${vidAttrs(f)} aria-hidden="true"></video>
</figure>`
        : `<button type="button" class="play"${f.video ? ` data-video="assets/video/${f.video}"` : ''}${f.mux ? ` data-mux="${esc(f.mux)}"` : ''} data-title="${esc(f.title)}" style="--r:${videoRatio(f).replace('/', ' / ')}" aria-label="Play ${label}">
${poster ? img(poster, '', false) : ''}
<video class="p-auto" muted loop playsinline preload="none" ${vidAttrs(f)} aria-hidden="true"></video>
<span class="play-label"><span class="ball" aria-hidden="true"></span><span class="pl-play">Play film</span><span class="pl-sound">Sound off</span></span>
</button>`;
    // Varios videos en un mismo proyecto (Stella Artois: 4 clips cortos, 06/12/2026): van en la tira, uno atrás del otro,
    // y cada uno arranca solo, en mudo, cuando aparece.
    const clips = (f.clips || [])
      .map((c) => `<figure class="clip" style="--r:${(c.w / c.h).toFixed(4)}">
<video muted loop playsinline disablepictureinpicture preload="none"${c.poster ? ` data-poster="assets/img/${c.poster}"` : ''} ${vidAttrs(c)} aria-label="${esc(c.alt || f.title)}"></video>
</figure>`)
      .join('\n');
    // Con clips (Stella), el primer frame es solo el póster para "Next" y la entrada: no se repite en la tira.
    const tiles = f.frames
      .slice(!f.poster && (hasFilm || (f.clips || []).length) ? 1 : 0)
      .map((p) => `<figure style="--r:${(p.w / p.h).toFixed(4)}">${img(p, '', false)}</figure>`)
      .join('\n');
    // Fotos y clips intercalados, en el orden que elige Manu (Lacoste, 12/12/2026): si el proyecto trae "items",
    // la tira es esa lista tal cual (un item con video es un clip en mudo; sin video, una foto) y reemplaza al resto.
    const items = (f.items || [])
      .map((c) => (c.video
        ? `<figure class="clip" style="--r:${(c.w / c.h).toFixed(4)}">
<video muted loop playsinline disablepictureinpicture preload="none"${c.poster ? ` data-poster="assets/img/${c.poster}"` : ''} ${vidAttrs(c)} aria-label="${esc(c.alt || f.title)}"></video>
</figure>`
        : `<figure style="--r:${(c.w / c.h).toFixed(4)}">${img(c, '', false)}</figure>`))
      .join('\n');
    const shots = f.photos
      ? `<div class="photos-head">
<h2 class="title">Photographs</h2>
${f.photosSub ? `<p class="sub">${esc(f.photosSub)}</p>` : ''}
${f.photosOnFilm ? '<span class="tag">Shot on film</span>' : ''}
</div>
<div class="mosaic">
${f.photos.map((p) => `<figure style="--r:${(p.w / p.h).toFixed(4)}">${img(p, '', false)}</figure>`).join('\n')}
</div>`
      : '';
    // De costado (04/12/2026, mezcla de Henrik y Massek, ajustada por Manu): la tira de Massek con los films primero
    // y después las fotos, todo junto; el título y la descripción abajo, como Henrik. En "Antes" se lee de arriba hacia abajo.
    return `<section class="view view-project" data-view="${f.slug}" aria-labelledby="p-${f.slug}" hidden>
<div class="p-stage">
<div class="p-open">
<p class="credits">${esc([f.sub, f.place].filter(Boolean).join(' · '))}</p>
<h1 class="project-title" id="p-${f.slug}">${f.titleLines ? f.titleLines.map((t) => `<span class="line">${esc(t)}</span>`).join(' ') : esc(f.title)}</h1>
</div>
<div class="p-items">
${f.items ? items : `${hero}
${clips}
<div class="mosaic">
${tiles}
</div>
${shots}`}
<a class="p-ahead" href="#${after.slug}" style="--r:${ahead ? (ahead.w / ahead.h).toFixed(4) : '1.6'}" aria-label="Next project: ${esc(after.title)}">${ahead ? img(ahead, '', false) : ''}<span class="p-ahead-t">Next — ${esc(after.title)}</span></a>
</div>
</div>
<div class="project-foot">
<div class="p-info">
<p class="p-title">${esc(f.title)}</p>
${f.photosSub || f.sub ? `<p class="p-cred">${names(f.photosSub || f.sub)}</p>` : ''}
<p class="p-kind">${esc([f.type, f.photosOnFilm ? 'Shot on film' : '', f.place].filter(Boolean).join(' · '))}</p>
</div>
<p class="desc">${caption(f.description)}</p>
<div class="p-side">
${f.instagram ? `<a class="more" href="${esc(f.instagram)}">Watch with sound on Instagram ${arrow('right')}</a>` : ''}
<span class="p-count" aria-hidden="true"></span>
<a class="p-nextlink" href="#${after.slug}"><span>Next — ${esc(after.title)}</span>${arrow('right')}</a>
<a class="p-prevlink" href="#${before.slug}">${arrow('left')}<span>Prev — ${esc(before.title)}</span></a>
</div>
<span class="p-progress" aria-hidden="true"><i></i></span>
</div>
<nav class="pager" aria-label="More films">
<a href="#${before.slug}">${arrow('left')}<span>${esc(before.title)}</span></a>
<a href="#${after.slug}"><span>${esc(after.title)}</span>${arrow('right')}</a>
</nav>
${foot}
</section>`;
  })
  .join('\n\n');

// ---------- Las series de fotos: su página de costado, igual que la de un film (13/12/2026) ----------
// Se abre con la misma dirección de siempre (#stills-35mm) y entra en la vuelta entre proyectos.
// Desde el 14/12/2026 (OK de Manu) también Tennis, que no está en la portada: antes abría en la página vieja de
// Stills, con el título gigante, la cola de 35mm arriba y sin lugar para la caption.
const stillPages = stills
  .map((x) => {
    const slug = `stills-${x.slug}`;
    const { before, after } = near(slug);
    const ahead = after.pic;
    return `<section class="view view-project" data-view="${slug}" aria-labelledby="p-${slug}" hidden>
<div class="p-stage">
<div class="p-open">
<p class="credits">${esc([x.sub, x.place].filter(Boolean).join(' · '))}</p>
<h1 class="project-title" id="p-${slug}">${esc(x.title)}</h1>
</div>
<div class="p-items">
${x.photos.map((p) => `<figure style="--r:${(p.w / p.h).toFixed(4)}">${img(p, '', false)}</figure>`).join('\n')}
<a class="p-ahead" href="#${after.slug}" style="--r:${ahead ? (ahead.w / ahead.h).toFixed(4) : '1.6'}" aria-label="Next project: ${esc(after.title)}">${ahead ? img(ahead, '', false) : ''}<span class="p-ahead-t">Next — ${esc(after.title)}</span></a>
</div>
</div>
<div class="project-foot">
<div class="p-info">
<p class="p-title">${esc(x.title)}</p>
${x.sub ? `<p class="p-cred">${names(x.sub)}</p>` : ''}
<p class="p-kind">${esc([x.type || (x.onFilm ? 'Photographs · Shot on film' : 'Photographs'), x.place].filter(Boolean).join(' · '))}</p>
</div>
<p class="desc">${caption(x.description)}</p>
<div class="p-side">
<span class="p-count" aria-hidden="true"></span>
<a class="p-nextlink" href="#${after.slug}"><span>Next — ${esc(after.title)}</span>${arrow('right')}</a>
<a class="p-prevlink" href="#${before.slug}">${arrow('left')}<span>Prev — ${esc(before.title)}</span></a>
</div>
<span class="p-progress" aria-hidden="true"><i></i></span>
</div>
<nav class="pager" aria-label="More films">
<a href="#${before.slug}">${arrow('left')}<span>${esc(before.title)}</span></a>
<a href="#${after.slug}"><span>${esc(after.title)}</span>${arrow('right')}</a>
</nav>
${foot}
</section>`;
  })
  .join('\n\n');

// ---------- Stills ----------
const series = stills
  .map((s) => {
    const id = `strip-${s.slug}`;
    return `<section class="series" aria-labelledby="s-${s.slug}">
<div class="series-text">
<span class="eyebrow">${esc(s.place || '')}</span>
<h2 class="title" id="s-${s.slug}">${esc(s.title)}</h2>
<p class="sub">${esc(s.sub)}</p>
${s.onFilm ? '<span class="tag">Shot on film</span>' : ''}
${reelNav(id, s.photos.length, 'photograph')}
</div>
<div class="strip" id="${id}" tabindex="0" aria-label="Photographs: ${esc(s.title)}">
${s.photos.map((p) => `<figure>${img(p, '', false)}</figure>`).join('\n')}
</div>
</section>`;
  })
  .join('\n\n');

// ---------- More work: la lista de todo, con el tipo de cada trabajo ----------
// Work (04/12/2026): negra y numerada como el índice de Henrik. Con el año al final de cada fila y lo más nuevo primero
// (05/12/2026, pedido de Manu: que se vea lo más nuevo; en la portada sigue sin año). Al pasar el mouse por un título,
// su preview sigue al cursor (como Massek): un clip en loop si es video, una foto si es una serie de fotos.
// Desde el 14/12/2026 (pedido de Manu, como en la lista de Flo) ese clip o esa foto va detrás de los títulos, centrado
// en el cursor y con su forma real: site.js arma las capas dentro de .work-hover.
const clipOf = (f) => (f.loops && (f.loops['0'] || Object.values(f.loops)[0])) || f.video;
const everything = [
  ...films.map((f) => ({
    slug: f.slug, href: `#${f.slug}`, title: f.title, list: f.listTitle, sub: f.sub, type: f.type || f.genre || 'Film', pic: f.frames[0], year: f.year,
    kind: clipOf(f) ? 'video' : 'photo', media: clipOf(f) ? `assets/video/${clipOf(f)}` : `assets/img/${f.frames[0].src}`,
  })),
  ...stills.map((x) => ({
    slug: x.slug, href: `#stills-${x.slug}`, title: x.title, sub: x.sub, type: x.type || 'Photographs', pic: x.photos[0], year: x.year,
    kind: 'photo', media: `assets/img/${x.photos[0].src}`,
  })),
];
// El orden de la lista (14/12/2026, decisión de Manu): el de workOrder, tal cual. Es mi propio orden para esta página
// (a la tarde lo cambié: ya no copia a la portada), pensado para el dibujo de la lista: los títulos largos arriba,
// los cortos al medio y otra vez largos abajo, así queda uniforme, como un reloj de arena. Primero moda y marcas,
// después tenis, hospitality y lo personal. Antes iba lo más nuevo primero, por año; pero el año ya no se ve.
const ordered = (workOrder || everything.map((e) => e.slug)).map((slug) => everything.find((e) => e.slug === slug)).filter(Boolean);
// Los nombres de "Selected clients & talent" llevan a su trabajo (14/12/2026, idea de Cami, OK de Manu): site.nameLinks
// dice a qué página va cada nombre (el slug de un film, o stills-<slug> para una serie de fotos). Un nombre sin trabajo
// en la web (Oakberry), o con su trabajo guardado, queda como texto. Si un destino no existe, el armado se frena: mejor eso que un link muerto.
const nameLink = (n) => {
  const to = (site.nameLinks || {})[n];
  if (!to || hiddenSlugs.has(to)) return esc(n);
  const hit = everything.find((e) => e.href === `#${to}`);
  if (!hit) throw new Error(`nameLinks: "${n}" apunta a "${to}", que no existe`);
  return `<a href="#${to}" aria-label="${esc(n === hit.title ? n : `${n}: ${hit.title}`)}">${esc(n)}</a>`;
};
// Work, más limpia (14/12/2026, pedido de Manu): en la página se ve solo el título de cada trabajo. El talento o
// cliente, el tipo y el año siguen acá, en el código, para los lectores de pantalla y las AIs (site.css los esconde).
// --wn, en la sección, le dice a site.css cuántos trabajos hay, para repartirlos en el alto de la pantalla.
// listTitle (opcional, en content.json): el título como va en esta lista cuando solo no alcanza. Radisson Collection lleva
// acá su ciudad, "Radisson Collection Riyadh" (14/12/2026, OK de Manu): en su página la ciudad sigue siendo la línea de abajo.
const workList = ordered
  .map(
    (e, k) => `<li><a class="work-item" href="${e.href}" data-kind="${e.kind}" data-media="${e.media}" data-poster="assets/img/${e.pic.src}">
<span class="work-num" aria-hidden="true">${pad(k + 1)}</span>
<span class="work-name">${esc(e.list || e.title)}</span>
<span class="work-sub">${esc(e.list ? '' : e.sub || '')}</span>
<span class="work-type">${esc(e.type)}</span>
<span class="work-year">${esc(e.year || '')}</span>
</a></li>`
  )
  .join('\n');

// ---------- Datos para buscadores y AIs ----------
const person = `${site.url}/#person`;
const ld = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Person',
      '@id': person,
      name: site.name,
      url: site.url,
      // 15/12/2026: suma DP, como en su About ("director, DP and photographer").
      jobTitle: ['Director', 'Director of Photography', 'Photographer'],
      // Para las AIs, la bio completa (04/12/2026): la visible es corta (menos es más) y lo demás vive acá.
      description: site.aiAbout || site.description,
      image: `${site.url}/assets/img/${site.portrait.src}`,
      ...(showMail ? { email: `mailto:${site.email}` } : {}),
      sameAs: [site.instagram],
      workLocation: [{ '@type': 'Place', name: 'London' }],
      knowsLanguage: site.languages,
      knowsAbout: site.knowsAbout,
    },
    {
      '@type': 'WebSite',
      '@id': `${site.url}/#website`,
      url: site.url,
      name: site.name,
      description: site.description,
      inLanguage: 'en',
      about: { '@id': person },
    },
    ...films.map((f) => ({
      '@type': f.video || f.mux ? 'VideoObject' : 'CreativeWork',
      '@id': `${site.url}/#${f.slug}`,
      url: `${site.url}/#${f.slug}`,
      // aiName: cuando la línea chica es una etiqueta y no parte del nombre (Sevilla: "Personal Project", 13/12/2026),
      // los datos para Google y las AIs llevan el título exacto del film, sin la etiqueta.
      name: f.aiName || [f.title, f.sub].filter(Boolean).join(': '),
      // aiTitle: el nombre con el que la pieza circuló (el título del reel), para que Google y las AIs la reconozcan (Sevilla, 13/12/2026).
      ...(f.aiTitle ? { alternateName: f.aiTitle } : {}),
      // "Filmed by" cuando filmé pero no dirigí al talento (Serena, 04/12/2026).
      // aiDescription, aiBrand y aiKeywords: datos que no se ven, solo para Google y las AIs (Aleena, 09/12/2026: Manu quiere ser discreta).
      description: `${oneLine(f.aiDescription || f.description)} ${f.creditVerb || 'Directed'} by ${site.name}.`,
      ...(f.aiBrand
        ? { sponsor: { '@type': 'Organization', name: f.aiBrand.name, ...(f.aiBrand.url ? { url: f.aiBrand.url } : {}), ...(f.aiBrand.city ? { address: { '@type': 'PostalAddress', addressLocality: f.aiBrand.city, addressCountry: f.aiBrand.country } } : {}) } }
        : {}),
      ...(f.aiKeywords ? { keywords: f.aiKeywords.join(', ') } : {}),
      // aiTalent: el talento con su Instagram, solo para Google y las AIs (Aleena, 09/12/2026).
      ...(f.aiTalent
        ? { actor: f.aiTalent.map((t) => ({ '@type': 'Person', name: t.name || `@${t.handle}`, ...(t.name ? { alternateName: `@${t.handle}` } : {}), sameAs: `https://www.instagram.com/${t.handle}/` })) }
        : {}),
      ...(f.frames[0] ? { image: `${site.url}/assets/img/${f.frames[0].src}` } : {}),
      ...((f.video || f.mux) && f.frames[0]
        ? {
          contentUrl: f.mux ? `https://stream.mux.com/${f.mux}.m3u8` : `${site.url}/assets/video/${f.video}`,
          thumbnailUrl: `${site.url}/assets/img/${f.frames[0].src}`,
        }
        : {}),
      // El año que se ve es el de publicación; si se filmó antes, va aparte (Sevilla: filmado en 12/2025, publicado en 2026).
      dateCreated: f.created || f.year || undefined,
      // published: la fecha exacta de publicación, si se sabe (Sevilla: el reel salió el 28/01/2026).
      ...(f.published ? { datePublished: f.published, uploadDate: f.published } : f.created && f.year ? { datePublished: f.year } : {}),
      // aiStats: el alcance en redes con los números exactos y la fecha en que se leyeron (asOf). En la página, si va, va el número redondo (Sevilla, 13/12/2026).
      ...(f.aiStats
        ? {
          interactionStatistic: [['WatchAction', f.aiStats.views], ['LikeAction', f.aiStats.likes], ['CommentAction', f.aiStats.comments], ['BookmarkAction', f.aiStats.saves]]
            .filter(([, n]) => n)
            .map(([type, n]) => ({ '@type': 'InteractionCounter', interactionType: { '@type': type }, userInteractionCount: n, interactionService: { '@type': 'WebSite', name: f.aiStats.platform, url: 'https://www.instagram.com/' } })),
        }
        : {}),
      ...(f.instagram ? { sameAs: f.instagram } : {}),
      ...(f.genre ? { genre: f.genre } : {}),
      // aiPlaces: el lugar exacto, solo para Google y las AIs; en la página va general o no va (Aleena, 09/12/2026).
      ...(f.aiPlaces ? { locationCreated: f.aiPlaces.map((name) => ({ '@type': 'Place', name })) } : f.place ? { locationCreated: { '@type': 'Place', name: f.place } } : {}),
      about: f.about.map((name) => ({ '@type': 'Thing', name })),
      creator: { '@id': person },
      director: { '@id': person },
    })),
    ...stills.map((s) => ({
      '@type': 'ImageGallery',
      '@id': `${site.url}/#stills-${s.slug}`,
      url: `${site.url}/#stills-${s.slug}`,
      name: `${s.title}: ${s.sub}`,
      dateCreated: s.year || undefined,
      // aiDescription: la caption para Google y las AIs, con las palabras que la gente busca ("celebrity") y quién es
      // quién. En la página va la caption corta, con mi palabra de industria, "talent" (14/12/2026).
      ...(s.aiDescription || s.description ? { description: oneLine(s.aiDescription || s.description) } : s.onFilm ? { description: 'Photographs shot on film.' } : {}),
      creator: { '@id': person },
    })),
  ],
};

// El contador de visitas (19/12/2026): Cloudflare Web Analytics, sin cookies. Va solo en la web publicada, no en la
// vista previa, para que mis pruebas no cuenten como visitas.
const beacon = !preview && site.analytics && site.analytics.cloudflareToken
  ? `<script type="module" src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='${JSON.stringify({ token: site.analytics.cloudflareToken })}'></script>\n`
  : '';
const og = films[0] && films[0].frames[0] ? films[0].frames[0].src : site.portrait.src;
const title = preview ? 'Manu Molesini Web' : site.title;
// Dónde están los films de Mux. rendition_order=desc: arranca en la mejor calidad (la calidad manda, Manu, 06/12/2026).
const muxAttrs = films.some((f) => f.mux || (f.clips || []).some((c) => c.mux))
  ? ` data-mux-base="${esc(site.muxBase || 'https://stream.mux.com/')}" data-mux-query="${esc(site.muxQuery ?? 'rendition_order=desc')}"`
  : '';

const html = `<!DOCTYPE html>
<html lang="en" data-home="a" data-hometest="b" data-titles="2" data-dens="b" data-comp="1" data-proj="h"${muxAttrs}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(site.description)}">
<link rel="canonical" href="${site.url}/">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(site.title)}">
<meta property="og:description" content="${esc(site.description)}">
<meta property="og:url" content="${site.url}/">
<meta property="og:image" content="${site.url}/assets/img/${og}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#FFFFFF">
<link rel="icon" href="favicon.ico" sizes="32x32">
<link rel="icon" href="assets/icons/favicon.svg" type="image/svg+xml">
<link rel="icon" href="assets/icons/favicon-96.png" type="image/png" sizes="96x96">
<link rel="apple-touch-icon" href="assets/icons/apple-touch-icon.png">
${preview ? '' : '<link rel="preconnect" href="https://stream.mux.com" crossorigin>\n'}<link rel="preload" href="assets/fonts/schibsted-grotesk-400-700.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="assets/fonts/noto-serif-display-condensed-400.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="site.css">
<script type="application/ld+json">${JSON.stringify(ld)}</script>
</head>
<body>
<div class="app" id="app">
<div class="intro" id="intro" aria-hidden="true" data-reel="${[...homeFilms.map((f) => f.frames[0]), ...homeFilms.slice(0, 5).map((f) => f.frames[1])].filter(Boolean).map((p) => `assets/img/${reelOf(p.src)}`).join(',')}"><div class="intro-name"><span class="mask"><span>${wordmark("Manu")}</span></span><span class="mask"><span>${wordmark("Molesini")}</span></span></div></div>
<header class="top" id="top">
<a class="mark" href="#films">${wordmark(site.name)}</a>
<nav aria-label="Main">
<!-- Menú como el de Henrik (04/12/2026): Work + abre la lista de todos mis trabajos; abierta, dice Work – y la cierra. -->
<a href="#work" data-nav="work" class="nav-work">Work<span class="plus" aria-hidden="true"></span></a>
<a href="#about" data-nav="about">About</a>
<a href="#contact" data-nav="contact">Contact</a>
</nav>
</header>

<main id="main">

<section class="view view-films" data-view="films" aria-label="Films">
<h1 class="sr-only">${esc(site.name)}, director and photographer</h1>
<p class="sr-only">${esc(site.description)}</p>
<div class="wheel" id="wheel">

${rows}

</div>
<div class="bar">
<span class="hint"><span class="hint-mouse">Scroll to spin · Click to open</span><span class="hint-touch">Swipe to spin · Tap to open</span></span>
${ticker}
<div class="ctl">
<span class="count" aria-live="polite">${homeStills.length ? 'Work' : 'Films'} <span id="counter">01</span> / ${pad(wheelItems.length)}</span>
<button type="button" class="icon-btn" id="prev" aria-label="Previous film">${arrow('up')}</button>
<button type="button" class="icon-btn" id="next" aria-label="Next film">${arrow('down')}</button>
</div>
</div>
</section>

${projects}

${stillPages}

<section class="view view-stills" data-view="stills" aria-label="Stills" hidden>
<div class="page-head">
<h1 class="page-title">Stills</h1>
</div>

${series}

${foot}
</section>

<section class="view view-work" data-view="work" aria-label="Work" style="--wn:${ordered.length}" hidden>
<h1 class="sr-only">Work</h1>
<div class="work">
<ul class="work-list">
${workList}
</ul>
</div>
<div class="work-hover" aria-hidden="true"></div>
${foot}
</section>

<section class="view view-about" data-view="about" aria-label="About" hidden>
<div class="ab2${site.aboutStrip || site.aboutPolaroids || site.aboutPhotos ? ' no-photo' : ''}">
${site.aboutStrip || site.aboutPolaroids || site.aboutPhotos ? '' : site.aboutPhoto ? `<!-- Una sola foto: el desierto (04/12/2026). Sin marco va limpia; con frame "polaroid", con el marco de Labbet. -->\n<figure class="ab2-photo ab2-${site.aboutPhoto.frame === 'polaroid' ? 'pola' : 'plain'}">${img(site.aboutPhoto, '', false)}</figure>` : site.portraitPrint ? `<figure class="ab2-photo ab2-print">${img(site.portraitPrint, '', false)}</figure>` : `<figure class="ab2-photo">${img(site.portrait, '', false)}</figure>`}
<div class="ab2-text">
<!-- Mi nombre grande salió del About (04/12/2026, pedido mío): ya estaba en el logo de arriba y al empezar la bio. Queda oculto, para Google y las AIs. -->
<h1 class="sr-only">${esc(site.name)}</h1>
${site.aboutPhotos ? `<!-- Mis fotos en una tirita horizontal, arriba de todo en el About (04/12/2026, pedido mío). -->\n<div class="ab2-row">${site.aboutPhotos.map((p) => `<figure class="ab2-row-photo">${img(p, '', false)}</figure>`).join('')}</div>` : site.aboutPolaroids ? `<!-- Mis polaroids reales (Labbet), chicas, derechas y en hilerita, como la tira de Henrik (04/12/2026). -->\n<div class="polas">${site.aboutPolaroids.map((p) => `<figure class="pola">${img(p, '', false)}</figure>`).join('')}</div>` : site.aboutStrip ? `<figure class="ab2-strip">${img(site.aboutStrip, '', false)}</figure>` : ''}
<!-- La bio abre directo con mi nombre (13/12/2026, pedido mío). Antes tenía arriba "Director & Photographer." y "London based. Worldwide reach.":
     mis roles ya están en la primera frase de la bio, y dónde estoy basada pasó abajo, como etiqueta de mi mail. -->
<!-- En content.json, una virgulilla (~) dentro de la bio es un espacio que no corta el renglón: ejemplo, "really~are" (14/12/2026; el 15/12 esa frase cambió y hoy no hay ninguna). -->
<div class="ab2-bio">
${bioParas.map((p) => `<p>${esc(p).replace(/~/g, '&nbsp;').replace(/(\w+)-(\w+)/g, '<span class="nb">$1-$2</span>').replace(/“([^”]*)”/g, '<em class="q">“$1”</em>')}</p>`).join('\n')}
</div>
</div>
</div>
${
  site.clients
    ? `<div class="ab3-block ab3-clients">
<h2>Selected clients &amp; talent</h2>
<!-- Como el Info de Henrik (09/12/2026, pedido mío): una línea clara y quieta, marcas primero y después talento. Reemplaza la tirita que corría. -->
<ul class="names-line">${[...site.clients, ...(site.talent || [])].map((n) => `<li>${nameLink(n)}</li>`).join('\n')}</ul>
</div>`
    : ''
}
<div class="ab3-block ab3-contact" id="contact">
<h2 class="sr-only">Contact</h2>
<!-- Dónde estoy basada, como etiqueta arriba de mi mail (13/12/2026, elegido por mí). Mismo estilo que "Selected clients & talent".
     Antes iba arriba de la bio, pegada a "her home is the world", y se repetía en el pie. -->
<p class="ab3-base">${esc(baseLine)}</p>
<!-- El mail, en Aspekta (la letra del mail de Samba), al 75 % del tamaño del de Massek (04/12/2026). -->
${showMail ? `<a class="ab3-mail" href="mailto:${site.email}">${site.email}</a>` : ''}
<div class="ab3-actions">
${showMail ? `<button type="button" class="pill-btn" id="copy" data-copy="${site.email}">Copy address</button>` : ''}
<a class="ig" href="${site.instagram}">Instagram</a>
</div>
</div>
${foot}
</section>

</main>

<div class="cinema" id="cinema" role="dialog" aria-modal="true" aria-label="Film player" hidden>
<div class="cine-top">
<span class="mark" id="cine-title"></span>
<div class="cine-ctl">
<button type="button" class="text-btn" id="snd" aria-pressed="false">Sound off</button>
<button type="button" class="text-btn" id="close">Close</button>
</div>
</div>
<div class="stage"><video id="film" playsinline loop></video></div>
</div>
<div class="dot" id="dot" aria-hidden="true"><span>Watch</span></div>
</div>
<script src="site.js"></script>
${beacon}</body>
</html>
`;

writeFileSync(here('./index.html'), html);
console.log(`index.html listo (${preview ? 'vista previa' : 'para publicar'}): ${homeFilms.length} films en la portada, ${films.length - homeFilms.length} solo en More work, ${stills.length} series de stills`);
