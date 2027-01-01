# LaTermuX — decisión de arquitectura

Pregunta: ¿CLI, HTML o entorno nativo XFCE4? Y con Rust como base.

## Las tres opciones, en serio

### 1. CLI / TUI pura en Rust (ratatui y amigos)

- A favor: 100 % terminal, arranque instantáneo, se siente "nativo Termux".
- En contra: se pierde justo lo que hace buena a la app — vista Visual,
  editor de ecuaciones con render, zoom del PDF con pellizco, temas con
  color real, vista previa de imágenes, galería de plantillas. El PDF se
  vería en otra app. Sería reescribir todo para una experiencia peor en
  una tablet con pantalla grande y S Pen.
- Veredicto: no como interfaz principal. Sí como comandos extra
  (`compile`, `doctor`), que ya existen.

### 2. GUI nativa para XFCE4 en Rust (GTK4 / egui / iced)

- A favor: ventana de escritorio "de verdad" dentro de Termux:X11.
- En contra: obliga a instalar Termux:X11 + XFCE4 + librerías gráficas;
  el editor de código habría que construirlo casi desde cero (nada se
  acerca a CodeMirror 6 en Rust hoy); el visor PDF dependería de
  poppler/mupdf; compilar GTK en Termux es lento y frágil, y Android
  mata procesos que sostienen CPU (phantom process killer), así que los
  builds largos en el dispositivo son un riesgo real. Y fuera de XFCE4
  la app no abriría.
- Veredicto: no. Mucho costo, peor editor, y ata la app a un escritorio.

### 3. HTML local servido por un binario Rust (elegida)

- Un solo comando, `LaTermuX`, levanta un servidor en `127.0.0.1:8765`
  y abre el navegador: el de Android en Termux pelón
  (`termux-open-url`) o el del escritorio si hay `DISPLAY` (XFCE4,
  `xdg-open`). O sea: funciona en los dos mundos sin X11 obligatorio.
- La interfaz HTML/CSS/JS conserva todo: CodeMirror 6, PDF.js con zoom
  de pellizco, KaTeX, vista Código/Visual, 34 temas XML, plantillas,
  pestañas de proyectos, editor de ecuaciones.
- Rust hace lo que Rust hace bien: proceso, archivos, servidor, detectar
  el TeX nativo y compilar. Sin crates externos (solo std) el build en
  Termux es de segundos y el binario arranca al instante. Ojo: Rust no
  compila más rápido que Go — lo que es veloz es el binario ya compilado;
  por eso cero dependencias pesadas tipo tokio/axum.
- El servidor solo escucha en `127.0.0.1`: nada sale del dispositivo.

## Motor TeX: los dos, con orden de preferencia

- **Incluido (BusyTeX WASM, TeX Live 2026 extra, ~395 MB)**: compila sin
  instalar nada, sin internet, con los paquetes ya conocidos. Es el que
  usa la interfaz hoy.
- **Nativo de Termux** (`pkg install texlive-installer` +
  `termux-install-tl`, varios GB): pdfLaTeX/XeLaTeX/LuaLaTeX reales,
  compilación más rápida, tlmgr/CTAN y shell-escape (minted).
  La integración es automática, sin registrar nada:
  - Motores buscados en PATH y en `$PREFIX/bin/texlive` (aunque el
    shell no haya cargado profile.d).
  - Árboles texmf leídos con `kpsewhich` (TEXMFHOME, TEXMFLOCAL,
    TEXMFROOT, TEXMFDIST) con respaldo a las rutas de Termux.
  - Paquetes de tlmgr leídos de `texlive.tlpdb` en cada consulta:
    un `tlmgr install X` aparece solo en el panel de librerías.
  - Librerías del usuario escaneadas en `~/texmf`, `texmf-local` y las
    rutas `texmf_extra` de `~/.config/LaTermuX/config.toml`; fuentes
    en `~/.fonts`, `~/texmf/fonts` y `$PREFIX/share/fonts`.
  - Compilación nativa desde la interfaz (`POST /api/compile`) y desde
    terminal (`LaTermuX compile`), con orden de búsqueda: rutas extra
    del usuario → TeX de Termux → overlays incluidos como respaldo.
  - `shell_escape` solo si el usuario lo activa en su configuración.
- No se obliga a instalar el nativo: quien quiera velocidad y CTAN lo
  instala, quien no, compila con el incluido.

## Fases

1. **v0.1 (esta base)**: carpeta propia, binario Rust con servidor local,
   comando `LaTermuX`, interfaz completa servida en Termux/XFCE4,
   `doctor`, `paquetes`, `config`, compilación nativa desde terminal y
   desde la interfaz con detección automática de librerías de Termux,
   instalador para Termux.
2. **Proyectos como carpetas reales**: que Rust guarde los proyectos en
   archivos de Termux (p. ej. `~/LaTermuX-proyectos/`) en vez de solo en
   el navegador, con API local para la interfaz. Así se pueden editar
   con otros editores, versionar con git y respaldar fácil.
3. **SyncTeX y log en vivo** en compilación nativa; instalar paquetes
   CTAN desde el panel de librerías (tlmgr con un toque).
4. **Paquete Termux `.deb`** y acceso directo en XFCE4 (`.desktop`), para
   instalar/actualizar como cualquier paquete.

## Reglas de la casa

- Cada app vive en su propia carpeta del repo; LaTermuX es la de Termux
  y no se mezcla con las demás.
- El motor de ~395 MB no va en git: viaja como asset de release y el
  instalador lo coloca en `core/`.
- Mejoras fuera de lo pedido se proponen y se revisan antes de meterlas.
