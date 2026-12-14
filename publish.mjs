// La versión pública de la web: solo lo que el navegador necesita.
// Lee index.html, site.css y site.js (ya armados con build.mjs), les quita los comentarios y copia a dist/
// únicamente los archivos que esas tres piezas nombran, más las licencias. Lo que queda en dist/ es lo que se publica.
//
//   node publish.mjs                      arma dist/
//   node publish.mjs --html <in> <out>    solo quita los comentarios de un HTML (para la vista previa)
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync, copyFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as acorn from 'acorn';

const root = dirname(fileURLToPath(import.meta.url));
const here = (p) => join(root, p);
const tidy = (s) => s.replace(/[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n').replace(/^\n+/, '');

// JavaScript: el parser dice dónde empieza y dónde termina cada comentario; se quitan esos tramos y nada más.
// Después se comprueba que el programa sea exactamente el mismo.
const parseJs = (src, onComment) => acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'script', onComment });
const shape = (node) => JSON.stringify(node, (k, v) => (k === 'start' || k === 'end' || k === 'loc' || k === 'range' ? undefined : v));
export function stripJs(src) {
  const spans = [];
  const before = parseJs(src, (block, text, start, end) => spans.push([start, end]));
  let out = src;
  for (const [a, b] of spans.reverse()) {
    const alone = /(^|\n)[ \t]*$/.test(out.slice(0, a)) && /^[ \t]*(\n|$)/.test(out.slice(b));
    out = out.slice(0, a) + (alone ? '' : ' ') + out.slice(b);
  }
  out = tidy(out);
  let left = 0;
  const after = parseJs(out, () => { left++; });
  if (left) throw new Error('site.js: quedaron comentarios');
  if (shape(before) !== shape(after)) throw new Error('site.js: el programa cambió al quitar los comentarios');
  return out;
}

// CSS: los comentarios son /* ... */; lo que está entre comillas no se toca.
export function stripCss(src) {
  let out = '', i = 0, quote = '';
  while (i < src.length) {
    const c = src[i];
    if (quote) {
      out += c;
      if (c === '\\') { out += src[i + 1] ?? ''; i += 2; continue; }
      if (c === quote) quote = '';
      i++;
    } else if (c === '"' || c === "'") { quote = c; out += c; i++; }
    else if (c === '/' && src[i + 1] === '*') {
      const end = src.indexOf('*/', i + 2);
      if (end < 0) throw new Error('site.css: un comentario sin cerrar');
      i = end + 2;
    } else { out += c; i++; }
  }
  if (quote) throw new Error('site.css: una comilla sin cerrar');
  return tidy(out);
}

// HTML: los comentarios <!-- ... -->, salvo lo que esté dentro de <script> o <style>.
export function stripHtml(src) {
  return tidy(src.split(/(<script\b[\s\S]*?<\/script>|<style\b[\s\S]*?<\/style>)/i)
    .map((part, k) => (k % 2 ? part : part.replace(/<!--[\s\S]*?-->/g, ''))).join(''));
}

const args = process.argv.slice(2);
if (args[0] === '--html') {
  writeFileSync(args[2], stripHtml(readFileSync(args[1], 'utf8')));
  console.log(`${args[2]}: sin comentarios`);
} else {
  const out = here('dist');
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  const pieces = {
    'index.html': stripHtml(readFileSync(here('index.html'), 'utf8')),
    'site.css': stripCss(readFileSync(here('site.css'), 'utf8')),
    'site.js': stripJs(readFileSync(here('site.js'), 'utf8')),
  };
  for (const [name, text] of Object.entries(pieces)) writeFileSync(join(out, name), text);
  writeFileSync(join(out, '.nojekyll'), '');
  // El ícono de la pestaña (15/12/2026): los navegadores también lo piden solos en /favicon.ico, así que va en la raíz.
  if (existsSync(here('favicon.ico'))) copyFileSync(here('favicon.ico'), join(out, 'favicon.ico'));

  // Los archivos que la web nombra (imágenes, videos, fuentes y el lector de los films), y las licencias.
  const named = new Set();
  for (const text of Object.values(pieces)) for (const m of text.matchAll(/assets\/[A-Za-z0-9_.\/-]+\.[a-z0-9]+/g)) named.add(m[0]);
  const walk = (dir) => readdirSync(dir).flatMap((f) => { const p = join(dir, f); return statSync(p).isDirectory() ? walk(p) : [relative(root, p).split('\\').join('/')]; });
  const all = walk(here('assets'));
  for (const f of all) if (/\/licenses\//.test(f)) named.add(f);
  const missing = [...named].filter((f) => !existsSync(here(f)));
  if (missing.length) throw new Error(`La web nombra archivos que no existen: ${missing.join(', ')}`);
  let bytes = 0;
  for (const f of [...named].sort()) {
    mkdirSync(dirname(join(out, f)), { recursive: true });
    copyFileSync(here(f), join(out, f));
    bytes += statSync(here(f)).size;
  }
  const left = all.filter((f) => !named.has(f));
  console.log(`dist/ lista: ${named.size} archivos de assets (${(bytes / 1e6).toFixed(1)} MB) + index.html, site.css, site.js`);
  console.log(`No se publican (la web no los nombra): ${left.length} archivos`);
  if (args.includes('--list')) for (const f of left) console.log('  ' + f);
}
