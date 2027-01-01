# LaTeX Local para Android — arquitectura y decisiones

Proyecto iniciado el 2026-12-25 a petición de Edark: editor y compilador de
LaTeX tipo Overleaf, pero 100% local en Android (Tab S10 Ultra), con las
librerías ya instaladas.

## La restricción que manda: tamaño

- TeX Live completo (`scheme-full`) instalado: ~8–9 GB; sin documentación ni
  código fuente: ~4.3 GB. No es viable como un solo APK razonable.
- Ruta elegida: motor WebAssembly **BusyTeX / texlyre-busytex 1.4.1**
  (TeX Live 2026, AGPL-3.0): pdfLaTeX, XeLaTeX, LuaLaTeX, BibTeX, Biber,
  makeindex, SyncTeX, multipasada. Corre dentro de un WebView, sin ejecutar
  binarios nativos (evita la restricción W^X de Android 10+ para apps con
  targetSdk >= 29) y sin servidor.
- Paquetes de datos verificados localmente (descargados el 2026-12-25):
  - `texlive-basic.data` 89 MiB — scheme-basic + xetex/luatex/latex/fontutils
  - `texlive-recommended.data` 192 MiB — basic + fontsrecommended +
    latexrecommended
  - `texlive-extra.data` 326 MiB — recommended + **latexextra** (incluye a
    los anteriores; no cargar los tres)
  - `busytex.wasm` 32 MiB, Biber ~30 MiB
  - APK estimado con extra+biber: **~292 MB comprimido** (medido con zip
    deflate nivel 6 sobre los assets reales).
- Verificado que extra trae: TikZ/PGF, Beamer, BibLaTeX, tcolorbox, minted,
  fontawesome5, geometry, hyperref, amsmath, booktabs, siunitx, listings,
  xcolor, graphicx, csquotes, microtype, titlesec, fancyhdr, enumitem,
  tabularx, chemfig, circuitikz, glossaries, todonotes.
- **No trae** (hay que agregarlo): `babel-spanish` (`spanish.ldf`),
  hyphenation en español, `collection-langspanish`, `algorithm2e` y demás de
  collection-mathscience, `collection-fontsextra` (fuentes extra, enorme),
  clases de revistas/congresos fuera de latexextra.
- Estrategia de paquetes: bundle extra incluido offline + gestor que descarga
  paquetes CTAN faltantes una vez, los cachea en el dispositivo y después
  compila sin internet. Capa propia inicial: español (babel + hyphenation).

## Prueba real del motor (2026-12-25)

Documento con geometry, amsmath, booktabs, xcolor, graphicx, hyperref, TikZ,
tcolorbox[most], BibTeX y rerun, precargando `texlive-extra`, en Chrome
headless en esta VM:

- Inicialización (carga de 326 MiB de datos): ~17.9 s
- Compilación (con BibTeX + segunda pasada): ~5.5 s
- Resultado: éxito, PDF 1.7 de 138 031 bytes, SyncTeX generado.
- Scripts reproducibles: `engine-test/test.html`, `engine-test/run-test.mjs`.

En la Tab S10 Ultra se espera mejor CPU; el costo grande es la carga fría
del paquete de datos al abrir la app (el worker se mantiene vivo entre
compilaciones).

## Arquitectura de la app

- Shell Android nativo mínimo (Java, WebView) + UI web offline empaquetada
  en assets, servida como `https://appassets.androidplatform.net/` vía
  interceptación de peticiones (MIME correctos, COOP/COEP si aplica).
- Editor: CodeMirror 6 empaquetado local (sin CDN), resaltado LaTeX,
  autocompletado de comandos/entornos, snippets, búsqueda/reemplazo,
  pestañas multifichero, árbol de proyecto, plantillas en español.
- Proyectos: almacenamiento en el dispositivo (SAF/almacenamiento de la app),
  importar/exportar ZIP, imágenes y fuentes .ttf/.otf del usuario.
- Compilación: worker BusyTeX persistente; selector de motor; BibTeX/Biber/
  makeindex automáticos según el proyecto; log con errores clicables
  (archivo:línea); visor PDF con PDF.js + SyncTeX ida y vuelta.
- Paquetes: gestor con catálogo CTAN, descarga bajo demanda con caché
  persistente, indicador de espacio, modo 100% offline tras la descarga.
- Limitaciones conocidas del enfoque WASM: sin shell-escape nativo (minted
  necesita pygmentize: usar listings o handler JS de resaltado), sin
  gnuplot/epstopdf externos, más lento que TeX nativo en documentos enormes,
  consumo de RAM alto al precargar extra.

## Alternativas descartadas (por ahora)

- TeX Live nativo ARM64 tipo Termux dentro del APK: máxima compatibilidad y
  velocidad, pero binarios como `lib*.so`, decenas de herramientas, Perl,
  scripts, mantenimiento enorme y problemas de empaquetado/Play.
- SwiftLaTeX: pdfTeX/XeTeX WASM, sin release desde 2022 y paquetes de
  TeX Live 2019.
- Compilación en servidor: viola el requisito "local".

## Licencia

texlyre-busytex y su build son AGPL-3.0. Para uso personal no hay problema;
si la app se publica, el código debe publicarse bajo AGPL-3.0 y respetar las
licencias de los paquetes de TeX Live (LPPL y otras).

## Gestor CTAN bajo demanda (diseño verificado 2026-12-25)

Decisión de Edark (2026-12-25): **extra incluido + paquetes CTAN bajo
demanda** con caché offline.

Datos medidos contra CTAN (`mirror.ctan.org/systems/texlive/tlnet`):

- `tlpkg/texlive.tlpdb.xz`: 2.1 MB, 8,373 paquetes, 195,865 runfiles.
  El índice archivo→paquete cabe de sobra en la app y se puede actualizar.
- Cada paquete: `archive/<nombre>.tar.xz` con `containersize` y
  `containerchecksum` (SHA-512) en la tlpdb para verificar integridad.
- `babel-spanish.tar.xz`: 8,892 bytes (`spanish.ldf` 26,965 B +
  `romanidx.sty` 5,391 B). `hyphen-spanish`: 16,428 bytes.
  `algorithm2e`: 32,872 bytes. Los paquetes típicos son KB, no MB.
- Compilación con `\usepackage[spanish,es-tabla]{babel}` verificada en
  pdfLaTeX (PDF 80,742 B) y XeLaTeX (13,915 B) inyectando los dos archivos
  como `additionalFiles` (`engine-test/run-spanish.mjs`). La separación
  silábica española queda para v0.2 (posible regeneración de formato o
  carga dinámica según motor).

Flujo del gestor:

1. Al compilar, el pipeline ya reporta paquetes no resueltos
   (`tex_packages_not_resolved`) y el motor expone
   `writeTexliveRemoteFiles()` / `kpse_remote_register(name, format, data)`
   y `remoteEndpoint` para archivos bajo demanda.
2. La app busca el archivo faltante en el índice tlpdb local, descarga el
   `.tar.xz` del espejo CTAN, verifica SHA-512, extrae solo runfiles
   (sin doc/src) y los guarda en almacenamiento de la app.
3. Antes de compilar registra los archivos cacheados en el motor; sin
   internet usa solo la caché y avisa qué falta.
4. UI: lista de paquetes instalados/descargados, espacio usado, borrar
   caché, buscar paquete, instalar colecciones (p.ej. langspanish,
   mathscience, fontsextra) con tamaño estimado desde la tlpdb.
5. Seguridad: solo espejos CTAN HTTPS, verificación de checksum, nada de
   ejecutar código descargado (solo archivos TeX/fuentes), sin shell-escape.

## Fases

1. v0.1: APK instalable, editor básico, compilar offline con extra, PDF/log.
2. v0.2: capa español (babel+hyphenation), multifichero, plantillas,
   importar/exportar ZIP, guardar/compartir PDF.
3. v0.3: CodeMirror 6 completo, PDF.js + SyncTeX, errores clicables.
4. v0.4: gestor de paquetes CTAN con caché offline, fuentes del usuario.
5. v1.0: pulido tablet (S Pen, teclado físico, atajos), ajustes, temas.
