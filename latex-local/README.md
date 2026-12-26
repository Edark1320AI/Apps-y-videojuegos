# LaTeX Local v0.4 para Android

Editor y compilador de LaTeX **100 % local** en tu celular o tablet Android, estilo Overleaf/VS Code, pero **sin servidor y sin internet**: todo compila en el dispositivo. La app ni siquiera tiene permiso de INTERNET.

## Novedades de la v0.4

- **Pantalla de inicio**: al abrir la app ves tus proyectos y las plantillas. Buscador, botón Nuevo proyecto e Importar, todo en un solo lugar.
- **Múltiples proyectos**: crea, abre, renombra, duplica, exporta en ZIP y borra proyectos. Tu documento de versiones anteriores se migra automáticamente y aparece en el inicio.
- **Plantillas nuevas**:
  - **Artículo científico**: resumen, palabras clave, metodología, resultados con tabla y figura, discusión y referencias BibLaTeX.
  - **Libro**: portada, índice y capítulos en archivos separados.
  - **Recetario**: portada, índice y recetas con ingredientes, preparación, tiempos y porciones en cajas de colores.
  - **Presentación Beamer** de diapositivas y **documento en blanco**, destacadas en el inicio.
  - Se mantienen Artículo, Informe/Tesis, Carta, CV, Examen y Tarea. En total **11 plantillas** en español.
- **Imágenes del dispositivo**: importa fotos y gráficos, míralos con miniatura en el explorador e insértalos como figura con vista previa; compilan con `\includegraphics` sin internet.

## Qué incluye

- **Motores TeX Live 2026** (BusyTeX en WebAssembly): pdfLaTeX, XeLaTeX y LuaLaTeX, con BibTeX, Biber y makeindex automáticos.
- **Paquete texlive-extra ya instalado** en el APK: TikZ/PGF, Beamer, BibLaTeX, tcolorbox, amsmath, amssymb, array, booktabs, tabularx, multirow, xcolor, geometry, hyperref, siunitx, listings, graphicx, circuitikz, chemfig, glossaries y cientos de paquetes más.
- **Español de fábrica**: babel en español incluido.
- **Editor CodeMirror 6**: resaltado LaTeX, numeración, autocompletado de comandos, `\ref` y `\cite`, buscar/reemplazar, pestañas y autoguardado.
- **Visor PDF integrado** (PDF.js) con scroll, zoom y guardar/abrir/compartir.
- **Archivos del dispositivo**: importar `.tex`, `.bib`, `.sty`, `.cls`, imágenes, fuentes y proyectos `.zip`; exportar cada proyecto en ZIP.
- **20 temas famosos** (10 oscuros desde Dracula y Cobalt2, 10 claros) y **temas personalizados XML** importables/exportables.
- **Celular y tablet**: panel dividido en tablet; navegación inferior en celular.
- **Herramientas**: paleta de símbolos, generador de tablas y matrices, insertar figura/cita/referencia, esquema del documento, contador de palabras y paleta de comandos (Ctrl+K).

## Descarga e instalación

Descarga `latex-local-v0.4.apk` (~281 MB, incluye los paquetes TeX) e instálalo en Android 8.0 o superior. Al ser una app fuera de Play Store, Android pedirá permitir la instalación desde esa fuente. Actualiza sobre versiones anteriores sin perder tus proyectos.

SHA-256 del APK: `4496da69608ba3a14b8fe4818a9434862c50953e9e0df938885179e82667d09a`

## Limitaciones conocidas

- Todavía no hay gestor de paquetes CTAN: compila con texlive-extra + babel-español incluidos.
- Sin shell-escape: `minted`/pygmentize no funciona; usa `listings`.
- Sin SyncTeX ni separación silábica española fina por ahora.
- Los proyectos viven en el almacenamiento de la app: exporta ZIP de respaldo de los importantes.
- Firma de depuración (debug), no apta para Play Store.

## Licencia

El motor texlyre-busytex/BusyTeX es AGPL-3.0; el código fuente de la app va adjunto en `latex-local-v0.4-fuente.zip` y en la carpeta `latex-local/` de este repositorio. CodeMirror 6, PDF.js y fflate son MIT/Apache-2.0. Los paquetes TeX Live conservan sus licencias (LPPL y otras).

Hecha por diversión y para uso propio, con ayuda de IA.
