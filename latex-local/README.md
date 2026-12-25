# LaTeX Local v0.3 para Android

Editor y compilador de LaTeX **100 % local** en tu celular o tablet Android, estilo Overleaf/VS Code, pero **sin servidor y sin internet**: todo compila en el dispositivo. La app ni siquiera tiene permiso de INTERNET.

## Qué incluye

- **Motores TeX Live 2026** (BusyTeX en WebAssembly): pdfLaTeX, XeLaTeX y LuaLaTeX, con BibTeX, Biber y makeindex automáticos.
- **Paquete texlive-extra ya instalado** en el APK: TikZ/PGF, Beamer, BibLaTeX, tcolorbox, geometry, hyperref, amsmath, booktabs, siunitx, listings, xcolor, graphicx, circuitikz, chemfig, glossaries y cientos de paquetes más, listos sin descargar nada.
- **Español de fábrica**: babel en español incluido (acentos, «Tabla», fechas en español).
- **Editor CodeMirror 6**: resaltado LaTeX, numeración de líneas, autocompletado de comandos, entornos, `\ref` y `\cite`, buscar/reemplazar, pestañas y autoguardado.
- **Visor PDF integrado** (PDF.js): páginas con scroll, zoom y contador de página, más guardar/abrir/compartir el PDF.
- **Archivos del dispositivo**: abrir e importar `.tex`, `.bib`, `.sty`, `.cls`, imágenes, fuentes y proyectos `.zip` completos; exportar el proyecto en ZIP.
- **20 temas famosos**: 10 oscuros (Dracula, Cobalt2, Monokai, One Dark, Tokyo Night, Nord, Night Owl, Solarized Dark, Gruvbox Dark, Catppuccin Mocha) y 10 claros (GitHub Light, One Light, Solarized Light, Catppuccin Latte, Gruvbox Light, Ayu Light, Light Owl, Tokyo Night Light, Quiet Light, Material Light).
- **Temas personalizados XML**: importar/exportar temas `.xml` y crear el tuyo con editor de colores.
- **Celular y tablet**: en tablet, explorador | editor | PDF en panel dividido; en celular, navegación inferior (Archivos, Editor, PDF, Herramientas, Temas) con Compilar siempre visible.
- **Herramientas**: paleta de 95 símbolos, generador visual de tablas y matrices, insertar figura/cita/referencia, 7 plantillas (artículo, informe/tesis, Beamer, carta, CV, examen, tarea), esquema del documento, contador de palabras y paleta de comandos (Ctrl+K).

## Descarga e instalación

Descarga `latex-local-v0.3.apk` (~281 MB, incluye los paquetes TeX) e instálalo en Android 8.0 o superior. Al ser una app fuera de Play Store, Android pedirá permitir la instalación desde esa fuente. Actualiza sobre versiones anteriores sin perder tus documentos.

SHA-256 del APK: `4ed7898f3dc712cfc0044abfc37d424b491b3f1688de4afb11e649c4f41156dc`

## Limitaciones conocidas

- Todavía no hay gestor de paquetes CTAN: compila con texlive-extra + babel-español incluidos.
- Sin shell-escape: `minted`/pygmentize no funciona; usa `listings`.
- Sin SyncTeX ni separación silábica española fina por ahora.
- Firma de depuración (debug), no apta para Play Store.

## Licencia

El motor texlyre-busytex/BusyTeX es AGPL-3.0; el código fuente de la app va adjunto en `latex-local-v0.3-fuente.zip`. CodeMirror 6, PDF.js y fflate son MIT/Apache-2.0. Los paquetes TeX Live conservan sus licencias (LPPL y otras).

Hecha por diversión y para uso propio, con ayuda de IA.
