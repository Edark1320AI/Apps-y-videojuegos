# Apps y videojuegos

Apps que creo, diseño, restauro o porto por hobby, con ayuda de IA, solo por diversión y para uso propio.

## LaTeX Local para Android

Editor y compilador de LaTeX **100 % local** en celular y tablet Android, estilo Overleaf/VS Code, pero **sin servidor y sin internet**: todo compila en el dispositivo y la app ni siquiera tiene permiso de INTERNET.

Descarga el APK desde la sección **Releases** de este repositorio.

### Qué incluye

- **Motores TeX Live 2026** (BusyTeX en WebAssembly): pdfLaTeX, XeLaTeX y LuaLaTeX, con BibTeX, Biber y makeindex automáticos.
- **Paquete texlive-extra ya instalado** en el APK: TikZ/PGF, Beamer, BibLaTeX, tcolorbox, geometry, hyperref, amsmath, booktabs, siunitx, listings, xcolor, graphicx, circuitikz, chemfig, glossaries y cientos de paquetes más.
- **Español de fábrica**: babel en español incluido.
- **Editor CodeMirror 6**: resaltado LaTeX, numeración, autocompletado de comandos, `\ref` y `\cite`, buscar/reemplazar, pestañas y autoguardado.
- **Visor PDF integrado** (PDF.js) con scroll, zoom y guardar/abrir/compartir.
- **Archivos del dispositivo**: importar `.tex`, `.bib`, imágenes, fuentes y proyectos `.zip`; exportar el proyecto en ZIP.
- **20 temas famosos**: 10 oscuros (Dracula, Cobalt2, Monokai, One Dark, Tokyo Night, Nord, Night Owl, Solarized Dark, Gruvbox Dark, Catppuccin Mocha) y 10 claros (GitHub Light, One Light, Solarized Light, Catppuccin Latte, Gruvbox Light, Ayu Light, Light Owl, Tokyo Night Light, Quiet Light, Material Light), más temas personalizados importables/exportables en XML.
- **Celular y tablet**: panel dividido en tablet; navegación inferior en celular.
- **Herramientas**: paleta de símbolos, generador de tablas y matrices, 7 plantillas (artículo, tesis, Beamer, carta, CV, examen, tarea), esquema del documento, contador de palabras y paleta de comandos.

### Limitaciones conocidas

Sin gestor de paquetes CTAN todavía, sin shell-escape (`minted` no; usar `listings`), sin SyncTeX por ahora y firma de depuración (no Play Store).

### Licencia

El motor texlyre-busytex/BusyTeX es AGPL-3.0; el código fuente de la app se adjunta en cada release. CodeMirror 6, PDF.js y fflate son MIT/Apache-2.0. Los paquetes TeX Live conservan sus licencias (LPPL y otras).
