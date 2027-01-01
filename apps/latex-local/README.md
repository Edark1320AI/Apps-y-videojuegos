# LaTeX Local v0.8 para Android

**v0.8:** interfaz estilo Overleaf con menú Archivo/Editar/Insertar/Ver/Formato/Ayuda, barra de formato con atajos, conmutador Código/Visual y plantilla Artículo IEEE, sin perder las pestañas de proyectos. Los APK se compilan con GitHub Actions firmados con la llave fija y están en Releases. Notas: [docs/notas-v0.8.md](docs/notas-v0.8.md).

Editor y compilador de LaTeX **100 % local** en tu celular o tablet Android, estilo Overleaf/VS Code, pero **sin servidor y sin internet**: todo compila en el dispositivo. La app ni siquiera tiene permiso de INTERNET.

## Novedades de la v0.5

- **Zoom con los dedos en el PDF**: pellizca con dos dedos para acercar y alejar, arrastra para moverte por la página con inercia y haz doble toque para alternar entre ajuste de ancho y 200 %. Al soltar, la página se vuelve a renderizar nítida. Los botones −/+/Ajustar siguen ahí y sincronizados.
- **34 temas, mejorados y nuevos**: los 20 anteriores fueron reauditados para que el código y la interfaz se lean mejor (contraste y sintaxis cuidados tema por tema). Nuevos oscuros: SynthWave 84, Palenight, Ayu Dark, Everforest Dark, Kanagawa, Rosé Pine, GitHub Dark y Catppuccin Frappé. Nuevos claros: Rosé Pine Dawn, Everforest Light, Kanagawa Lotus, Flexoki Light, Modus Operandi y PaperColor Light. Selector con buscador y vista previa fiel.
- **Temas XML**: cada tema tiene su archivo `.xml` en la carpeta `apps/latex-local/temas/` de este repositorio, listo para importar; también puedes exportar el tuyo y crear temas personalizados con el editor de colores.
- **Paneles redimensionables**: arrastra los divisores para hacer más ancho o angosto el PDF de la derecha, el panel lateral de archivos/configuración y el registro inferior. Recuerda tus tamaños y con doble toque vuelve al tamaño por defecto.
- **Barra rápida de botones** sobre el editor: deshacer, rehacer, negrita, cursiva, subrayado, sección, listas, ecuación, fracción, figura, tabla, cita, referencia, enlace, nota, comentar, buscar y compilar.
- **Editor visual de ecuaciones**: arma la ecuación con plantillas y mírala renderizada tal como quedará en el PDF, antes de insertarla. Pega LaTeX y velo renderizado, copia el LaTeX, insértala como `$...$`, `\[...\]` o ecuación numerada, y edita ecuaciones que ya estén en tu documento.
- **Catálogo de 350 símbolos** de matemáticas y física con buscador: alfabeto griego completo en minúsculas y mayúsculas con variantes, latín matemático (`\mathbb`, `\mathcal`, `\mathfrak`…), integrales con límites (definida, doble, triple, de contorno), sumas y productorias con límites, límites, derivadas, constantes de física como `\hbar`, `k_B` y `\mu_0`, operadores, relaciones y funciones.

## Qué incluye además

- Pantalla de inicio con **tus proyectos** y **11 plantillas** en español: artículo científico, libro, recetario, presentación Beamer, documento en blanco, artículo, informe/tesis, carta, CV, examen y tarea.
- **Motores TeX Live 2026**: pdfLaTeX, XeLaTeX y LuaLaTeX, con BibTeX, Biber y makeindex automáticos.
- **Paquete texlive-extra ya instalado**: TikZ, Beamer, BibLaTeX, tcolorbox, amsmath, amssymb, array, booktabs, tabularx, multirow, xcolor y cientos de paquetes más, sin descargar nada.
- **Babel en español**, editor CodeMirror 6 con autocompletado, visor PDF integrado, importar imágenes y archivos del dispositivo, proyectos `.zip`, y diseño para celular y tablet.

## Descarga e instalación

Descarga `latex-local-v0.8.apk` (~282 MB, incluye los paquetes TeX) desde la
[release especial de esta app](https://github.com/Edark1320AI/Apps-y-videojuegos/releases/tag/latex-local-especial)
o desde la [release v0.8](https://github.com/Edark1320AI/Apps-y-videojuegos/releases/tag/latex-local-v0.8),
e instálalo en Android 8.0 o superior. Al ser una app fuera de Play Store,
Android pedirá permitir la instalación desde esa fuente. El APK está firmado
con la llave fija de siempre, así que actualiza encima de la v0.7/v0.8 sin
desinstalar y sin perder tus proyectos. Todas las descargas están en
[DESCARGAS.md](DESCARGAS.md).

SHA-256 del APK v0.8: `54ccc3d1ceedd2261f03af386f484f16312b11900cc1d0108354c17c48244f7f`

## Limitaciones conocidas

- Todavía no hay gestor de paquetes CTAN: compila con texlive-extra + babel-español incluidos.
- Sin shell-escape: `minted`/pygmentize no funciona; usa `listings`.
- Sin SyncTeX ni separación silábica española fina por ahora.
- Los proyectos viven en el almacenamiento de la app: exporta ZIP de respaldo de los importantes.
- Firma de depuración (debug), no apta para Play Store.

## Licencia

El motor texlyre-busytex/BusyTeX es AGPL-3.0; el código fuente de la app va adjunto en `latex-local-v0.5-fuente.zip` y en la carpeta `apps/latex-local/` de este repositorio. CodeMirror 6, PDF.js, KaTeX y fflate son MIT/Apache-2.0. Los paquetes TeX Live conservan sus licencias (LPPL y otras).

Hecha por diversión y para uso propio, con ayuda de IA.
