# manumolesini.com

La web de Manu Molesini, directora y fotógrafa. Código a medida, sin plantillas.

## Cómo está armada

- `content.json`: todo el contenido (films, stills, bio, contacto). Es el único archivo que se toca para sumar o cambiar una pieza.
- `build.mjs`: genera `index.html` a partir de `content.json`, con los datos para buscadores y AIs.
- `site.css` y `site.js`: el diseño y el movimiento.
- `assets/img` y `assets/video`: las imágenes, los loops de la portada y los films.
- `assets/fonts`: las fuentes, servidas desde la propia web (sin Google Fonts). Licencias en `assets/fonts/licenses`.

## Sumar una pieza

1. Copiar las imágenes a `assets/img` (y el film y sus loops a `assets/video`).
2. Agregar la pieza en `content.json`.
3. Correr `node build.mjs`.

`node build.mjs --preview` arma la misma web con un título de revisión.

## Diseño

Clara por fuera, como una galería, con la rueda de films en la portada. Cada proyecto se abre de costado: el film arranca solo, en mudo, y al terminar pasa al proyecto siguiente.

## Fuentes

Noto Serif Display (el nombre), Schibsted Grotesk (títulos y textos), Cormorant Garamond (la bio) y Aspekta (el mail). Todas con licencia SIL Open Font License 1.1.
