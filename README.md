# Apps y videojuegos

Apps que creo, diseño, restauro o porto por hobby, con ayuda de IA, solo por diversión y para uso propio.

Cada app vive en su propia carpeta con su README y su código fuente. Los APK y binarios descargables están en la sección **Releases**, con etiquetas por app y versión (por ejemplo `latex-local-v0.8`).

## Apps

| App | Carpeta | Descripción | Descarga |
| --- | --- | --- | --- |
| **LaTeX Local** | [`latex-local/`](latex-local/) | Editor y compilador de LaTeX 100 % local para Android (celular y tablet), estilo Overleaf/VS Code, sin servidor ni internet: pantalla de inicio con proyectos y 11 plantillas (artículo científico, libro, recetario, presentación Beamer y más), TeX Live 2026 con pdfLaTeX/XeLaTeX/LuaLaTeX, paquete extra incluido, babel en español, imágenes del dispositivo, 34 temas famosos mejorados, zoom con los dedos en el PDF, paneles redimensionables, editor visual de ecuaciones con 350 símbolos de matemáticas y física, y temas XML personalizados. | [Releases](https://github.com/Edark1320AI/Apps-y-videojuegos/releases) |
| **LaTermuX** | [`LaTermuX/`](LaTermuX/) | Editor y compilador de LaTeX para **Termux** (app separada de LaTeX Local): un solo comando `LaTermuX` abre la interfaz local en el navegador de Android o de XFCE4. Base en Rust sin dependencias + HTML/CSS/JS (CodeMirror 6, PDF.js, KaTeX), librerías incluidas TeX Live 2026 extra y, si instalas el TeX nativo en Termux, integración automática de paquetes tlmgr, tu `~/texmf`, fuentes y configuración. | [Releases](https://github.com/Edark1320AI/Apps-y-videojuegos/releases) |

## Organización

- Una carpeta por app: `nombre-de-la-app/` con su `README.md`, código fuente y documentación.
- Una release por versión, etiquetada `nombre-de-la-app-vX.Y`, con el APK y el código fuente adjuntos.
