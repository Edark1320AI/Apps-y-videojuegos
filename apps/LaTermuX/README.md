# LaTermuX

Editor y compilador de LaTeX **para Termux**, tipo Overleaf pero 100 % local:
sin servidor externo, sin cuenta y sin internet para compilar.

Se usa con un solo comando en la terminal:

```bash
LaTermuX
```

Eso levanta un servidor local en `http://127.0.0.1:8765/` y abre la interfaz
en el navegador. Si estás en XFCE4 abre el navegador del escritorio; si estás
en Termux pelón, el navegador de Android. `Ctrl+C` detiene el servidor.
Presionar el comando otra vez solo reabre el navegador, no duplica servidores.

Descargas: ver [DESCARGAS.md](DESCARGAS.md) — release especial propia de
esta app y releases por versión.

## Qué trae

- Editor CodeMirror 6 con resaltado LaTeX, autocompletado, búsqueda y
  pestañas de archivos.
- Varios proyectos abiertos a la vez en pestañas, cada uno con su PDF,
  zoom y modo guardados.
- Menú superior estilo Overleaf (Archivo/Editar/Insertar/Ver/Formato/Ayuda)
  y barra de formato.
- Vista **Código / Visual**: la visual muestra el documento formateado y al
  tocar un bloque salta a su línea de código, sin reescribir el `.tex`.
- Visor PDF con zoom de pellizco centrado en los dedos y desplazamiento.
- 12 plantillas, incluida Artículo IEEE.
- 34 temas + temas personalizados en XML (importar/exportar).
- Editor visual de ecuaciones y catálogo de 350 símbolos
  griegos/latinos/matemáticos/físicos.
- Importar `.tex`, `.bib`, imágenes y proyectos `.zip`; exportar ZIP y PDF.
- Motores pdfLaTeX, XeLaTeX y LuaLaTeX, BibTeX/Biber y babel en español.

## Cómo está hecho

- **Rust** es la base: el binario `LaTermuX` (servidor local, diagnóstico y
  compilación desde terminal). Solo usa la biblioteca estándar, cero crates,
  para que compile rápido en Termux y arranque al instante.
- **HTML/CSS/JS** es la interfaz (CodeMirror 6, PDF.js, KaTeX), servida por
  el propio binario en `127.0.0.1`. Funciona igual en Termux y dentro de
  XFCE4, sin depender de Termux:X11.
- **Motor TeX, dos fuentes de librerías**:
  1. **Base incluida**: BusyTeX, TeX Live 2026 extra en WebAssembly
     (pdfLaTeX/XeLaTeX/LuaLaTeX, BibTeX, Biber, babel español, IEEEtran).
     Compila sin instalar nada más, sin internet.
  2. **TeX nativo de Termux**: si lo instalas, LaTermuX lo detecta solo
     —motores en `$PREFIX/bin/texlive`, paquetes de `tlmgr`, tu
     `~/texmf`, `texmf-local`, fuentes y rutas extra de tu configuración—
     y todo eso aparece automáticamente en la app y se usa al compilar.
     Es más rápido y habilita CTAN completo y shell-escape (minted).
  En Ajustes → **Librerías LaTeX** eliges Automático (Termux si existe,
  si no incluidas), Nativo o Solo incluidas. El panel **Librerías de
  Termux** muestra qué detectó. Orden de búsqueda al compilar nativo:
  tus rutas extra → TeX de Termux (tlmgr/`~/texmf`) → overlays incluidos
  como respaldo.

La decisión completa CLI vs HTML vs XFCE4 está en
[docs/ARQUITECTURA.md](docs/ARQUITECTURA.md).

## Instalar en Termux

```bash
pkg install git rust
git clone https://github.com/Edark1320AI/Apps-y-videojuegos.git
cd Apps-y-videojuegos/apps/LaTermuX
bash scripts/install-termux.sh
LaTermuX
```

El instalador compila el binario en Rust, lo deja como comando `LaTermuX`
en `$PREFIX/bin` y copia la interfaz y el motor a
`$PREFIX/share/LaTermuX`. El motor TeX incluido (~395 MB) y los binarios de la interfaz no viven
en git: el instalador los toma de `core/`/`web/vendor/` si ya están, o
los descarga del asset `latermux-datos.zip` de la release.

Opcional, motor nativo de Termux (varios GB, compilación más rápida).
Al instalarlo, LaTermuX lo integra solo, sin configurar nada:

```bash
pkg install texlive-installer
termux-install-tl
LaTermuX paquetes   # debe listar motores, paquetes tlmgr y tus librerías
```

Añadir librerías tuyas a Termux (aparecen solas en LaTermuX):

```bash
tlmgr install algorithm2e          # paquete de CTAN
mkdir -p ~/texmf/tex/latex         # o tu propio .sty/.cls
cp mipaquete.sty ~/texmf/tex/latex/
LaTermuX config --crear            # preferencias y rutas extra (opcional)
```

La configuración vive en `~/.config/LaTermuX/config.toml`
(ver `config.example.toml`): motor preferido, `shell_escape`,
`texmf_extra` con carpetas de librerías y puerto.

## Comandos

```bash
LaTermuX                     # abre la interfaz
LaTermuX --no-open           # solo servidor, sin abrir navegador
LaTermuX --port 9000         # otro puerto
LaTermuX doctor              # revisa motor, navegador y archivos
LaTermuX paquetes            # librerías incluidas + Termux + tuyas
LaTermuX config --crear      # crea tu configuración
LaTermuX compile doc.tex     # compila con el TeX nativo
LaTermuX compile doc.tex --engine xelatex
```

## Estructura

```text
apps/LaTermuX/
├── Cargo.toml            # binario Rust, cero dependencias
├── src/main.rs           # servidor local + CLI + doctor + compile
├── web/                  # interfaz lista para servir (HTML/CSS/JS)
├── web-src/              # fuente de la interfaz (CodeMirror, PDF.js…)
├── core/busytex/         # motor TeX incluido (no va en git, ~395 MB)
├── texmf-local/          # babel español, IEEEtran
├── temas/                # temas XML
├── config.example.toml   # ejemplo de configuración del usuario
├── scripts/install-termux.sh
└── docs/ARQUITECTURA.md
```

## Licencias de terceros

BusyTeX/texlyre-busytex es AGPL-3.0. CodeMirror 6, PDF.js y KaTeX conservan
sus licencias en `web/vendor/`.
