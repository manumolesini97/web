// Genera index.html a partir de content.json.
// Uso:  node build.mjs            → versión para publicar
//       node build.mjs --preview  → versión de revisión (título corto)
import { readFileSync, writeFileSync } from 'node:fs';

const preview = process.argv.includes('--preview');
const here = (p) => new URL(p, import.meta.url);
const source = process.env.CONTENT || './content.json';
const { site, films, stills } = JSON.parse(readFileSync(here(source), 'utf8'));

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const pad = (n) => String(n).padStart(2, '0');
const where = (x) => [x.place, x.year].filter(Boolean).join(' · ');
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

const foot = `<footer class="foot">
<span>All films and photographs © ${esc(site.name)}</span>
<span>Based in London, working worldwide</span>
</footer>`;

// ---------- Portada: la rueda de films ----------
// En la rueda entran hasta 8 frames por film; la página del proyecto los muestra todos.
const rows = films
  .map((f, k) => {
    const strip = f.frames.slice(0, 8);
    return `<article class="row" data-slug="${f.slug}" data-n="${Math.min(3, strip.length)}">
<div class="row-text">
<span class="eyebrow">${[pad(k + 1), where(f)].filter(Boolean).join(' · ')}</span>
<h2 class="title">${esc(f.title)}</h2>
<p class="sub">${esc(f.sub)}</p>
<a class="open" href="#${f.slug}"><span class="ball" aria-hidden="true"></span>Open film ${arrow('right')}</a>
</div>
<a class="row-frames" href="#${f.slug}" tabindex="-1" aria-hidden="true">
${strip.map((p) => img(p, 'frame', true)).join('\n')}
</a>
<button type="button" class="ghost" aria-label="Show ${esc(f.title)}, ${esc(f.sub)}"></button>
</article>`;
  })
  .join('\n\n');

// ---------- La página de cada film: título gigante y mosaico ----------
const projects = films
  .map((f, k) => {
    const before = films[(k - 1 + films.length) % films.length];
    const after = films[(k + 1) % films.length];
    const poster = f.frames[0];
    const hero = f.video
      ? `<button type="button" class="play" data-video="assets/video/${f.video}" data-title="${esc(f.title)}" style="--r:${videoRatio(f).replace('/', ' / ')}" aria-label="Play ${esc(f.title)}, ${esc(f.sub)}">
${poster ? img(poster, '', true) : ''}
<span class="play-label"><span class="ball" aria-hidden="true"></span>Play film</span>
</button>`
      : '';
    const tiles = f.frames
      .slice(f.video ? 1 : 0)
      .map((p) => `<figure style="--r:${(p.w / p.h).toFixed(4)}">${img(p, '', false)}</figure>`)
      .join('\n');
    return `<section class="view view-project" data-view="${f.slug}" aria-labelledby="p-${f.slug}" hidden>
<p class="credits">${esc([f.sub, where(f)].filter(Boolean).join(' · '))}</p>
<h1 class="project-title" id="p-${f.slug}">${esc(f.title)}</h1>
${hero}
<div class="mosaic">
${tiles}
</div>
<div class="project-foot">
<p class="desc">${esc(f.description)}</p>
${f.instagram ? `<a class="more" href="${esc(f.instagram)}">Watch with sound on Instagram ${arrow('right')}</a>` : ''}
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
<span class="eyebrow">${where(s)}</span>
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
      jobTitle: ['Director', 'Photographer'],
      description: site.description,
      image: `${site.url}/assets/img/${site.portrait.src}`,
      email: `mailto:${site.email}`,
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
      '@type': f.video ? 'VideoObject' : 'CreativeWork',
      '@id': `${site.url}/#${f.slug}`,
      url: `${site.url}/#${f.slug}`,
      name: `${f.title}: ${f.sub}`,
      description: `${f.description} Directed by ${site.name}.`,
      ...(f.frames[0] ? { image: `${site.url}/assets/img/${f.frames[0].src}` } : {}),
      ...(f.video && f.frames[0] ? { contentUrl: `${site.url}/assets/video/${f.video}`, thumbnailUrl: `${site.url}/assets/img/${f.frames[0].src}` } : {}),
      dateCreated: f.year,
      ...(f.genre ? { genre: f.genre } : {}),
      ...(f.place ? { locationCreated: { '@type': 'Place', name: f.place } } : {}),
      about: f.about.map((name) => ({ '@type': 'Thing', name })),
      creator: { '@id': person },
      director: { '@id': person },
    })),
    ...stills.map((s) => ({
      '@type': 'ImageGallery',
      '@id': `${site.url}/#stills-${s.slug}`,
      url: `${site.url}/#stills`,
      name: `${s.title}: ${s.sub}`,
      dateCreated: s.year,
      ...(s.onFilm ? { description: 'Photographs shot on film.' } : {}),
      creator: { '@id': person },
    })),
  ],
};

const og = films[1] && films[1].frames[0] ? films[1].frames[0].src : site.portrait.src;
const title = preview ? 'Manu Molesini Web' : site.title;

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(site.description)}">
<link rel="canonical" href="${site.url}/">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(site.name)}, ${esc(site.role)}">
<meta property="og:description" content="${esc(site.description)}">
<meta property="og:url" content="${site.url}/">
<meta property="og:image" content="${site.url}/assets/img/${og}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#F5F2EB">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Schibsted+Grotesk:wght@400;500;600;700&amp;display=swap">
<link rel="stylesheet" href="site.css">
<script type="application/ld+json">${JSON.stringify(ld)}</script>
</head>
<body>
<div class="app" id="app">
<header class="top" id="top">
<a class="mark" href="#films">${esc(site.name)}</a>
<nav aria-label="Main">
<a href="#films" data-nav="films" aria-current="page">Films</a>
<a href="#stills" data-nav="stills">Stills</a>
<a href="#about" data-nav="about">About</a>
<a href="#contact"><span class="ball" aria-hidden="true"></span>Contact</a>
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
<div class="ctl">
<span class="count" aria-live="polite">Films <span id="counter">01</span> / ${pad(films.length)}</span>
<button type="button" class="icon-btn" id="prev" aria-label="Previous film">${arrow('up')}</button>
<button type="button" class="icon-btn" id="next" aria-label="Next film">${arrow('down')}</button>
</div>
</div>
</section>

${projects}

<section class="view view-stills" data-view="stills" aria-label="Stills" hidden>
<div class="page-head">
<h1 class="page-title">Stills</h1>
</div>

${series}

${foot}
</section>

<section class="view view-about" data-view="about" aria-label="About" hidden>
<div class="about-hero">
<div class="portrait">${img(site.portrait, '', false)}</div>
<div class="about-id">
<span class="eyebrow">About</span>
<h1 class="about-name">Manu<br>Molesini</h1>
<span class="about-role">${esc(site.role)} · ${esc(site.base)}</span>
</div>
</div>
<div class="about-cols">
<div class="col col-bio">
<h2>Biography</h2>
${site.bio.map((p) => `<p>${esc(p)}</p>`).join('\n')}
</div>
<div class="col col-names">
<h2>Selected work with</h2>
<p class="names">${site.names.map(esc).join(' / ')}</p>
</div>
<div class="col col-contact" id="contact">
<h2>Contact</h2>
<a class="mail" href="mailto:${site.email}">${site.email}</a>
<button type="button" class="pill-btn" id="copy" data-copy="${site.email}">Copy address</button>
<a class="ig" href="${site.instagram}">Instagram ${esc(site.instagramHandle)}</a>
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
</div>
<script src="site.js"></script>
</body>
</html>
`;

writeFileSync(here('./index.html'), html);
console.log(`index.html listo (${preview ? 'vista previa' : 'para publicar'}): ${films.length} films, ${stills.length} series de stills`);
