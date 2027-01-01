# Apps mías

Repositorio personal donde desarrollo y guardo mis aplicaciones y juegos. Cada
proyecto vive en su propia carpeta, agrupado según su tipo, para mantener el
código organizado y fácil de encontrar.

Los binarios descargables (APK y paquetes) no van dentro de las carpetas,
porque pesan cientos de MB: están en la sección **Releases**. Cada app o juego
tiene su **release especial** propia, enlazada desde el `DESCARGAS.md` de su
subcarpeta, y además una release por versión.

## Rutas

- [`apps/`](apps/) — aplicaciones, cada una en su propia carpeta.
- [`juegos/`](juegos/) — juegos, cada uno en su propia carpeta.
- [`.github/workflows/`](.github/workflows/) — automatización de compilación
  y publicación. Esta carpeta se queda en la raíz: GitHub solo la reconoce ahí.

## Apps

| App | Carpeta | Descripción | Descarga |
| --- | --- | --- | --- |
| **LaTeX Local** | [`apps/latex-local/`](apps/latex-local/) | Editor y compilador de LaTeX 100 % local para Android (celular y tablet), estilo Overleaf/VS Code, sin servidor ni internet: pantalla de inicio con proyectos y plantillas (artículo científico, libro, recetario, presentación Beamer, Artículo IEEE y más), TeX Live 2026 con pdfLaTeX/XeLaTeX/LuaLaTeX, paquete extra incluido, babel en español, imágenes del dispositivo, 34 temas, zoom con los dedos en el PDF, paneles redimensionables, editor visual de ecuaciones con 350 símbolos de matemáticas y física, y temas XML personalizados. | [Release especial](https://github.com/Edark1320AI/Apps-y-videojuegos/releases/tag/latex-local-especial) |
| **LaTermuX** | [`apps/LaTermuX/`](apps/LaTermuX/) | Editor y compilador de LaTeX para **Termux** (app separada de LaTeX Local): un solo comando `LaTermuX` abre la interfaz local en el navegador de Android o de XFCE4. Base en Rust sin dependencias + HTML/CSS/JS (CodeMirror 6, PDF.js, KaTeX), librerías incluidas TeX Live 2026 extra y, si instalas el TeX nativo en Termux, integración automática de paquetes tlmgr, tu `~/texmf`, fuentes y configuración. | [Release especial](https://github.com/Edark1320AI/Apps-y-videojuegos/releases/tag/latermux-especial) |

## Juegos

Todavía no hay juegos publicados en el repo. Cuando haya, cada uno vivirá en
`juegos/<nombre-del-juego>/` con su README, su código y su `DESCARGAS.md`
enlazando a su release especial. Ver [`juegos/README.md`](juegos/README.md).

## Organización

- Una carpeta por proyecto: `apps/<app>/` o `juegos/<juego>/`, con su
  `README.md`, su código fuente, su documentación y su `DESCARGAS.md`.
- Una **release especial** por proyecto, etiquetada `<proyecto>-especial`,
  con los archivos descargables de la versión actual. Es la que se enlaza
  desde la subcarpeta del proyecto.
- Una release por versión, etiquetada `<proyecto>-vX.Y`, con el binario y el
  código fuente adjuntos. Las versiones anteriores se conservan tal cual.
- La firma de cada APK se respeta: las releases especiales llevan el mismo
  archivo ya firmado de su versión, sin recompilar, para que actualice encima
  sin perder datos.
