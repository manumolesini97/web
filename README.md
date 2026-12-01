# manumolesini.com

La web de Manu Molesini, directora y fotógrafa. Código a medida, sin plantillas.

## Cómo está armada

- `content.json`: todo el contenido (films, stills, bio, contacto). Es el único archivo que se toca para sumar o cambiar una pieza.
- `build.mjs`: genera `index.html` a partir de `content.json`, con los datos para buscadores y AIs.
- `site.css` y `site.js`: el diseño y el movimiento.
- `assets/img` y `assets/video`: las imágenes y los videos.

## Sumar una pieza

1. Copiar las imágenes a `assets/img` (y el video a `assets/video`).
2. Agregar la pieza en `content.json`.
3. Correr `node build.mjs`.

Para la versión de revisión, con el selector de tipografía: `node build.mjs --preview`.

## Diseño

Clara por fuera, como una galería. Al abrir un film, la pantalla se oscurece como una sala de cine.
