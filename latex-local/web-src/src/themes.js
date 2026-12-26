// Temas de LaTeX Local: 34 temas famosos (18 oscuros + 16 claros).
// v0.5: paletas corregidas para legibilidad (texto >= 7:1, sintaxis
// >= 4.5:1, comentarios/tenues >= 4.2:1 contra el fondo; ver
// tests/auditar-temas.mjs) sin perder la identidad de cada tema,
// más temas personalizados en XML.
//
// Cada tema define su paleta base; resolveTheme() deriva el conjunto
// completo de variables (UI + sintaxis) que consumen el CSS y CodeMirror.

export const THEMES = [
  // ---------------- Oscuros ----------------
  { id: 'dracula', name: 'Dracula', type: 'oscuro', colors: {
    bg: '#282a36', panel: '#21222c', bar: '#191a21', border: '#44475a',
    text: '#f8f8f2', bright: '#ffffff', muted: '#7d8bb4', accent: '#bd93f9',
    cmd: '#ff79c6', string: '#f1fa8c', number: '#bd93f9', comment: '#7d8bb4',
    selection: '#44475a', green: '#50fa7b', red: '#ff5555', yellow: '#f1fa8c',
    cyan: '#8be9fd', purple: '#bd93f9', orange: '#ffb86c'
  } },
  { id: 'cobalt2', name: 'Cobalt2', type: 'oscuro', colors: {
    bg: '#193549', panel: '#122738', bar: '#0d1f2d', border: '#33526a',
    text: '#ffffff', bright: '#ffffff', muted: '#8ba6b8', accent: '#ffc600',
    cmd: '#ff9d00', string: '#3ad900', number: '#ff638c', comment: '#1f97ff',
    selection: '#2a4a63', green: '#3ad900', red: '#ff5353', yellow: '#ffc600',
    cyan: '#9effff', purple: '#ff628c', orange: '#ff9d00'
  } },
  { id: 'monokai', name: 'Monokai', type: 'oscuro', colors: {
    bg: '#272822', panel: '#1e1f1c', bar: '#171814', border: '#49483e',
    text: '#f8f8f2', bright: '#ffffff', muted: '#8c8979', accent: '#fa4988',
    cmd: '#fa4988', string: '#e6db74', number: '#ae81ff', comment: '#8c8979',
    selection: '#49483e', green: '#a6e22e', red: '#f92d76', yellow: '#e6db74',
    cyan: '#66d9ef', purple: '#ae81ff', orange: '#fd971f'
  } },
  { id: 'one-dark', name: 'One Dark', type: 'oscuro', colors: {
    bg: '#282c34', panel: '#21252b', bar: '#1b1e24', border: '#434956',
    text: '#b1b8c4', bright: '#ffffff', muted: '#888d97', accent: '#61afef',
    cmd: '#c678dd', string: '#98c379', number: '#d19a66', comment: '#888d97',
    selection: '#3e4451', green: '#98c379', red: '#e06c75', yellow: '#e5c07b',
    cyan: '#56b6c2', purple: '#c678dd', orange: '#d19a66'
  } },
  { id: 'tokyo-night', name: 'Tokyo Night', type: 'oscuro', colors: {
    bg: '#1a1b26', panel: '#24242c', bar: '#12121a', border: '#363b53',
    text: '#a9b1d6', bright: '#c0caf5', muted: '#757d9f', accent: '#7aa2f7',
    cmd: '#bb9af7', string: '#9ece6a', number: '#ff9e64', comment: '#757d9f',
    selection: '#283457', green: '#9ece6a', red: '#f7768e', yellow: '#e0af68',
    cyan: '#7dcfff', purple: '#bb9af7', orange: '#ff9e64'
  } },
  { id: 'nord', name: 'Nord', type: 'oscuro', colors: {
    bg: '#2e3440', panel: '#272c36', bar: '#242933', border: '#485162',
    text: '#d8dee9', bright: '#eceff4', muted: '#8d96a9', accent: '#88c0d0',
    cmd: '#81a1c1', string: '#a3be8c', number: '#b590af', comment: '#8d96a9',
    selection: '#434c5e', green: '#a3be8c', red: '#ca7c84', yellow: '#ebcb8b',
    cyan: '#8fbcbb', purple: '#b48ead', orange: '#d18a73'
  } },
  { id: 'night-owl', name: 'Night Owl', type: 'oscuro', colors: {
    bg: '#011627', panel: '#0f1f2f', bar: '#000811', border: '#1d3b53',
    text: '#d6deeb', bright: '#ffffff', muted: '#697d7d', accent: '#82aaff',
    cmd: '#c792ea', string: '#ecc48d', number: '#f78c6c', comment: '#697d7d',
    selection: '#1d3b53', green: '#22da6e', red: '#ef5350', yellow: '#ecc48d',
    cyan: '#7fdbca', purple: '#c792ea', orange: '#f78c6c'
  } },
  { id: 'solarized-dark', name: 'Solarized Dark', type: 'oscuro', colors: {
    bg: '#002b36', panel: '#073642', bar: '#00212b', border: '#104b5a',
    text: '#a8b4b5', bright: '#a8b4b4', muted: '#798b90', accent: '#3694d5',
    cmd: '#859900', string: '#2aa198', number: '#dd629d', comment: '#798b90',
    selection: '#0f4a5a', green: '#859900', red: '#e25451', yellow: '#b58900',
    cyan: '#2aa198', purple: '#797ec9', orange: '#d67147'
  } },
  { id: 'gruvbox-dark', name: 'Gruvbox Dark', type: 'oscuro', colors: {
    bg: '#282828', panel: '#1d2021', bar: '#17191a', border: '#484543',
    text: '#ebdbb2', bright: '#fbf1c7', muted: '#958778', accent: '#83a598',
    cmd: '#fb533f', string: '#b8bb26', number: '#d3869b', comment: '#958778',
    selection: '#5c6962', green: '#b8bb26', red: '#fb4934', yellow: '#fabd2f',
    cyan: '#8ec07c', purple: '#d3869b', orange: '#fe8019'
  } },
  { id: 'catppuccin-mocha', name: 'Catppuccin Mocha', type: 'oscuro', colors: {
    bg: '#1e1e2e', panel: '#181825', bar: '#11111b', border: '#3d3e4e',
    text: '#cdd6f4', bright: '#ffffff', muted: '#7d8094', accent: '#89b4fa',
    cmd: '#cba6f7', string: '#a6e3a1', number: '#fab387', comment: '#7d8094',
    selection: '#313244', green: '#a6e3a1', red: '#f38ba8', yellow: '#f9e2af',
    cyan: '#94e2d5', purple: '#cba6f7', orange: '#fab387'
  } },
  { id: 'synthwave-84', name: 'SynthWave 84', type: 'oscuro', colors: {
    bg: '#262335', panel: '#241b2f', bar: '#1e1729', border: '#495495',
    text: '#f0eff1', bright: '#ffffff', muted: '#848bbd', accent: '#f936b1',
    cmd: '#f936b1', string: '#72f1b8', number: '#fede5d', comment: '#848bbd',
    selection: '#463465', green: '#72f1b8', red: '#fe4450', yellow: '#fede5d',
    cyan: '#36f9f6', purple: '#b893ce', orange: '#f97e72'
  } },
  { id: 'palenight', name: 'Palenight', type: 'oscuro', colors: {
    bg: '#292d3e', panel: '#1b1e2b', bar: '#171a26', border: '#454a61',
    text: '#b3b9d5', bright: '#e8eaf6', muted: '#888eac', accent: '#82aaff',
    cmd: '#c792ea', string: '#c3e88d', number: '#f78c6c', comment: '#888eac',
    selection: '#576d9f', green: '#c3e88d', red: '#f07178', yellow: '#ffcb6b',
    cyan: '#89ddff', purple: '#c792ea', orange: '#f78c6c'
  } },
  { id: 'ayu-dark', name: 'Ayu Dark', type: 'oscuro', colors: {
    bg: '#0a0e14', panel: '#1c1e25', bar: '#05070a', border: '#2f343f',
    text: '#b3b1ad', bright: '#f2f0ea', muted: '#6f767e', accent: '#ffb454',
    cmd: '#ff8f40', string: '#aad94c', number: '#d2a6ff', comment: '#6f767e',
    selection: '#846540', green: '#aad94c', red: '#f07178', yellow: '#ffb454',
    cyan: '#95e6cb', purple: '#d2a6ff', orange: '#ff8f40'
  } },
  { id: 'everforest-dark', name: 'Everforest Dark', type: 'oscuro', colors: {
    bg: '#2d353b', panel: '#272e33', bar: '#232a2e', border: '#475257',
    text: '#d3c6aa', bright: '#ede6d6', muted: '#8c9990', accent: '#a7c080',
    cmd: '#e67e80', string: '#a7c080', number: '#e69875', comment: '#8c9990',
    selection: '#3d484d', green: '#a7c080', red: '#e67e80', yellow: '#dbbc7f',
    cyan: '#83c092', purple: '#d699b6', orange: '#e69875'
  } },
  { id: 'kanagawa', name: 'Kanagawa', type: 'oscuro', colors: {
    bg: '#1f1f28', panel: '#16161d', bar: '#121218', border: '#3e3e4d',
    text: '#dcd7ba', bright: '#f2ecbc', muted: '#82827a', accent: '#7e9cd8',
    cmd: '#957fb8', string: '#98bb6c', number: '#ffa066', comment: '#82827a',
    selection: '#2d4f67', green: '#98bb6c', red: '#ff5d62', yellow: '#e6c384',
    cyan: '#7aa89f', purple: '#957fb8', orange: '#ffa066'
  } },
  { id: 'rose-pine', name: 'Rosé Pine', type: 'oscuro', colors: {
    bg: '#191724', panel: '#1f1d2e', bar: '#0e0d14', border: '#3a384c',
    text: '#e0def4', bright: '#ffffff', muted: '#7c7992', accent: '#c4a7e7',
    cmd: '#ebbcba', string: '#f6c177', number: '#eb6f92', comment: '#7c7992',
    selection: '#6d5e88', green: '#9ccfd8', red: '#eb6f92', yellow: '#f6c177',
    cyan: '#9ccfd8', purple: '#c4a7e7', orange: '#f6c177'
  } },
  { id: 'github-dark', name: 'GitHub Dark', type: 'oscuro', colors: {
    bg: '#0d1117', panel: '#161b22', bar: '#010409', border: '#30363d',
    text: '#e6edf3', bright: '#ffffff', muted: '#7d8590', accent: '#2f81f7',
    cmd: '#ff7b72', string: '#a5d6ff', number: '#79c0ff', comment: '#8b949e',
    selection: '#1f6feb', green: '#3fb950', red: '#f85149', yellow: '#d29922',
    cyan: '#79c0ff', purple: '#d2a8ff', orange: '#ffa657'
  } },
  { id: 'catppuccin-frappe', name: 'Catppuccin Frappé', type: 'oscuro', colors: {
    bg: '#303446', panel: '#292c3c', bar: '#232634', border: '#4d5163',
    text: '#c6d0f5', bright: '#ffffff', muted: '#8f97b0', accent: '#8caaee',
    cmd: '#ca9ee6', string: '#a6d189', number: '#ef9f76', comment: '#8f97b0',
    selection: '#414559', green: '#a6d189', red: '#e78284', yellow: '#e5c890',
    cyan: '#81c8be', purple: '#ca9ee6', orange: '#ef9f76'
  } },
  // ---------------- Claros ----------------
  { id: 'github-light', name: 'GitHub Light', type: 'claro', colors: {
    bg: '#ffffff', panel: '#e7e9eb', bar: '#eaeef2', border: '#cad0d7',
    text: '#1f2328', bright: '#010409', muted: '#656d76', accent: '#0969da',
    cmd: '#cf222e', string: '#0a3069', number: '#0550ae', comment: '#6a737d',
    selection: '#7eb5ee', green: '#1a7f37', red: '#cf222e', yellow: '#9a6700',
    cyan: '#0550ae', purple: '#8250df', orange: '#bc4c00'
  } },
  { id: 'one-light', name: 'One Light', type: 'claro', colors: {
    bg: '#fafafa', panel: '#f0f0f0', bar: '#e5e5e6', border: '#cbcbcc',
    text: '#383a42', bright: '#1a1a1a', muted: '#78787d', accent: '#3b6edd',
    cmd: '#a626a4', string: '#408140', number: '#986801', comment: '#78787d',
    selection: '#9bb4eb', green: '#458b44', red: '#d35044', yellow: '#a67201',
    cyan: '#017bb0', purple: '#a626a4', orange: '#be5400'
  } },
  { id: 'solarized-light', name: 'Solarized Light', type: 'claro', colors: {
    bg: '#fdf6e3', panel: '#eee8d5', bar: '#e6dfc8', border: '#cfc8b1',
    text: '#47565c', bright: '#46575c', muted: '#6e7878', accent: '#2076b3',
    cmd: '#697800', string: '#217e77', number: '#ca347d', comment: '#6e7878',
    selection: '#94bed4', green: '#718100', red: '#dc322f', yellow: '#997400',
    cyan: '#217e77', purple: '#6c71c4', orange: '#c44915'
  } },
  { id: 'catppuccin-latte', name: 'Catppuccin Latte', type: 'claro', colors: {
    bg: '#eff1f5', panel: '#e6e9ef', bar: '#dce0e8', border: '#c0c3cd',
    text: '#4c4f69', bright: '#24273a', muted: '#707281', accent: '#1d64ef',
    cmd: '#8839ef', string: '#327d22', number: '#bc4a08', comment: '#707281',
    selection: '#ccd0da', green: '#368624', red: '#d20f39', yellow: '#a56916',
    cyan: '#137a80', purple: '#8839ef', orange: '#bc4a08'
  } },
  { id: 'gruvbox-light', name: 'Gruvbox Light', type: 'claro', colors: {
    bg: '#fbf1c7', panel: '#f2e5bc', bar: '#ebdbb2', border: '#d2c19f',
    text: '#3c3836', bright: '#282828', muted: '#7d7064', accent: '#076678',
    cmd: '#9d0006', string: '#75700e', number: '#8f3f71', comment: '#7d7064',
    selection: '#84a698', green: '#79740e', red: '#9d0006', yellow: '#a26a12',
    cyan: '#417957', purple: '#8f3f71', orange: '#af3a03'
  } },
  { id: 'ayu-light', name: 'Ayu Light', type: 'claro', colors: {
    bg: '#fafafa', panel: '#e4e5e6', bar: '#ececed', border: '#cbcbcc',
    text: '#52575b', bright: '#24292e', muted: '#75797d', accent: '#a36610',
    cmd: '#ab602a', string: '#5f7e00', number: '#8765a9', comment: '#75797d',
    selection: '#ecc48b', green: '#658700', red: '#f51818', yellow: '#af6d11',
    cyan: '#338067', purple: '#916cb5', orange: '#ab602a'
  } },
  { id: 'light-owl', name: 'Light Owl', type: 'claro', colors: {
    bg: '#fbfbfb', panel: '#f0f0f0', bar: '#e8e8e8', border: '#cccccc',
    text: '#403f53', bright: '#1d1d27', muted: '#747987', accent: '#4571ce',
    cmd: '#994cc3', string: '#b15a59', number: '#aa0982', comment: '#747987',
    selection: '#9cb0dc', green: '#088d67', red: '#de3d3b', yellow: '#9a7801',
    cyan: '#0a8186', purple: '#994cc3', orange: '#907001'
  } },
  { id: 'tokyo-night-light', name: 'Tokyo Night Light', type: 'claro', colors: {
    bg: '#e1e2e7', panel: '#d5d6db', bar: '#c9cad1', border: '#adb6d7',
    text: '#343b58', bright: '#1f2335', muted: '#636887', accent: '#2564b9',
    cmd: '#7e46c9', string: '#526d35', number: '#9c5100', comment: '#636887',
    selection: '#b7c1e3', green: '#587539', red: '#cf2456', yellow: '#86683b',
    cyan: '#006d92', purple: '#884bd8', orange: '#9c5100'
  } },
  { id: 'quiet-light', name: 'Quiet Light', type: 'claro', colors: {
    bg: '#f5f5f5', panel: '#e0e0e0', bar: '#e4e4e4', border: '#c7c7c7',
    text: '#333333', bright: '#1a1a1a', muted: '#757575', accent: '#705697',
    cmd: '#705697', string: '#3e7f24', number: '#aa5d00', comment: '#757575',
    selection: '#b0a4c1', green: '#428826', red: '#aa3731', yellow: '#aa5d00',
    cyan: '#4172b2', purple: '#705697', orange: '#aa5d00'
  } },
  { id: 'material-light', name: 'Material Light', type: 'claro', colors: {
    bg: '#fafafa', panel: '#eeeeee', bar: '#e0e0e0', border: '#cbcbcb',
    text: '#445963', bright: '#263238', muted: '#6c7a82', accent: '#2a7f84',
    cmd: '#7c4dff', string: '#627c3c', number: '#bd5336', comment: '#6c7a82',
    selection: '#95c9cd', green: '#698540', red: '#e53935', yellow: '#a2731c',
    cyan: '#2a7f84', purple: '#7c4dff', orange: '#bd5336'
  } },
  { id: 'rose-pine-dawn', name: 'Rosé Pine Dawn', type: 'claro', colors: {
    bg: '#faf4ed', panel: '#f0ebe4', bar: '#f2e9e1', border: '#cac6c5',
    text: '#534f74', bright: '#225970', muted: '#777382', accent: '#7b6991',
    cmd: '#a45a6f', string: '#986622', number: '#9e5f5d', comment: '#777382',
    selection: '#c6b7c8', green: '#286983', red: '#af6177', yellow: '#a36d24',
    cyan: '#467881', purple: '#85709c', orange: '#9e5f5d'
  } },
  { id: 'everforest-light', name: 'Everforest Light', type: 'claro', colors: {
    bg: '#fdf6e3', panel: '#e5e2cc', bar: '#efebd4', border: '#ccc8b5',
    text: '#4a565c', bright: '#2d353b', muted: '#6f786e', accent: '#6a7801',
    cmd: '#c64442', string: '#6a7801', number: '#946a00', comment: '#6f786e',
    selection: '#bdc36d', green: '#718101', red: '#d44946', yellow: '#9e7200',
    cyan: '#287f5f', purple: '#b85799', orange: '#b05a1b'
  } },
  { id: 'kanagawa-lotus', name: 'Kanagawa Lotus', type: 'claro', colors: {
    bg: '#f2ecbc', panel: '#e7dba0', bar: '#dcd5ac', border: '#bcbdc3',
    text: '#4c4c5b', bright: '#43436c', muted: '#706f68', accent: '#4d699b',
    cmd: '#624c83', string: '#5b7140', number: '#a25600', comment: '#706f68',
    selection: '#d5cea3', green: '#627945', red: '#c84053', yellow: '#77713f',
    cyan: '#51706b', purple: '#ac5774', orange: '#a25600'
  } },
  { id: 'flexoki-light', name: 'Flexoki Light', type: 'claro', colors: {
    bg: '#fffcf0', panel: '#f2f0e5', bar: '#e6e4d9', border: '#cfcdc4',
    text: '#100f0f', bright: '#100f0f', muted: '#6f6e69', accent: '#205ea6',
    cmd: '#af3029', string: '#647e0b', number: '#bc5215', comment: '#6f6e69',
    selection: '#8da8c2', green: '#66800b', red: '#af3029', yellow: '#9e7701',
    cyan: '#24817a', purple: '#5e409d', orange: '#bc5215'
  } },
  { id: 'modus-operandi', name: 'Modus Operandi', type: 'claro', colors: {
    bg: '#ffffff', panel: '#f2f2f2', bar: '#e8e8e8', border: '#c4c4c4',
    text: '#000000', bright: '#000000', muted: '#595959', accent: '#0031a9',
    cmd: '#5317ac', string: '#00538b', number: '#0000b0', comment: '#595959',
    selection: '#c1d5f5', green: '#005e00', red: '#a60000', yellow: '#813e00',
    cyan: '#00538b', purple: '#5317ac', orange: '#813e00'
  } },
  { id: 'papercolor-light', name: 'PaperColor Light', type: 'claro', colors: {
    bg: '#eeeeee', panel: '#e4e4e4', bar: '#dadada', border: '#c1c1c1',
    text: '#444444', bright: '#1c1c1c', muted: '#717171', accent: '#005f87',
    cmd: '#d6005e', string: '#007e00', number: '#a45900', comment: '#717171',
    selection: '#d0d0d0', green: '#008700', red: '#d70000', yellow: '#917000',
    cyan: '#007598', purple: '#8700af', orange: '#b24f00'
  } },
];


// Claves de color editables/exportables (nombre en XML -> clave interna)
export const COLOR_KEYS = [
  ['fondo', 'bg', 'Fondo'],
  ['panel', 'panel', 'Paneles'],
  ['barra', 'bar', 'Barra superior'],
  ['borde', 'border', 'Bordes'],
  ['texto', 'text', 'Texto'],
  ['texto-fuerte', 'bright', 'Texto fuerte'],
  ['tenue', 'muted', 'Texto tenue'],
  ['acento', 'accent', 'Acento'],
  ['seleccion', 'selection', 'Selección'],
  ['comando', 'cmd', 'Comandos LaTeX'],
  ['cadena', 'string', 'Cadenas / argumentos'],
  ['numero', 'number', 'Números / matemáticas'],
  ['comentario', 'comment', 'Comentarios'],
  ['verde', 'green', 'Verde (éxito)'],
  ['rojo', 'red', 'Rojo (error)'],
  ['amarillo', 'yellow', 'Amarillo (aviso)'],
  ['cian', 'cyan', 'Cian'],
  ['morado', 'purple', 'Morado'],
  ['naranja', 'orange', 'Naranja'],
];

const hexToRgb = hex => {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex).trim());
  if (!m) return [0, 0, 0];
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
export const isHexColor = s => /^#[0-9a-f]{6}$/i.test(String(s).trim());
export function mix(a, b, t) {
  const ca = hexToRgb(a), cb = hexToRgb(b);
  const c = ca.map((v, i) => Math.round(v + (cb[i] - v) * t));
  return '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');
}
export function withAlpha(hex, alpha) {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${alpha})`;
}
function luminance(hex) {
  const [r, g, b] = hexToRgb(hex).map(v => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export const contrastText = hex => luminance(hex) > 0.35 ? '#111111' : '#ffffff';

// Conjunto completo de variables a partir de la paleta base.
// v0.5: jerarquía de superficies más marcada (fondo < panel < tarjeta),
// selección y línea activa más visibles, barra de estado con contraste
// garantizado y colores derivados para tarjetas/entradas/pestañas.
export function resolveTheme(theme) {
  const c = theme.colors;
  const dark = theme.type === 'oscuro';
  const status = dark ? mix(c.accent, c.bar, 0.42) : mix(c.accent, '#000000', 0.08);
  const card = dark ? mix(c.panel, c.bg, 0.25) : mix(c.panel, '#ffffff', 0.45);
  return {
    ...c,
    type: theme.type,
    panelAlt: mix(c.panel, c.bg, 0.45),
    card,
    cardHover: mix(card, c.accent, dark ? 0.10 : 0.07),
    input: dark ? mix(c.bg, '#000000', 0.18) : mix(c.bg, '#ffffff', 0.6),
    chip: mix(c.panel, c.accent, dark ? 0.16 : 0.12),
    tabActive: c.bg,
    hover: mix(c.panel, c.accent, dark ? 0.16 : 0.10),
    accentText: contrastText(c.accent),
    greenText: contrastText(c.green),
    ok: c.green,
    error: c.red,
    warn: c.yellow,
    status,
    statusText: contrastText(status),
    editorBg: c.bg,
    editorText: c.text,
    cursor: c.accent,
    activeLine: withAlpha(c.accent, dark ? 0.11 : 0.09),
    gutterBg: mix(c.bg, c.panel, 0.55),
    gutterText: c.muted,
    gutterActive: mix(c.panel, c.accent, 0.22),
    arg: c.cyan,
    math: c.orange,
    bracket: c.muted,
    pdfChrome: mix(c.panel, c.bg, 0.35),
    homeGlow: withAlpha(c.accent, dark ? 0.16 : 0.12),
    shadow: dark ? 'rgba(0,0,0,.55)' : 'rgba(31,35,40,.20)',
  };
}

// Aplica el tema a las variables CSS de toda la interfaz.
export function applyThemeToCss(theme) {
  const v = resolveTheme(theme);
  const root = document.documentElement;
  root.dataset.theme = theme.id;
  root.dataset.themeType = theme.type;
  const vars = {
    '--bg': v.bg, '--bg2': v.panel, '--bg3': v.panelAlt, '--activity': v.bar,
    '--topbar': v.bar, '--border': v.border, '--border-soft': mix(v.border, v.bg, 0.38),
    '--card': v.card, '--card-hover': v.cardHover, '--input': v.input,
    '--chip': v.chip, '--tab-active': v.tabActive, '--home-glow': v.homeGlow,
    '--text': v.text, '--text-bright': v.bright, '--muted': v.muted,
    '--accent': v.accent, '--accent-text': v.accentText,
    '--green': v.green, '--green-hover': mix(v.green, '#ffffff', 0.14),
    '--green-text': v.greenText,
    '--sel': v.selection, '--hover': v.hover, '--err': v.error, '--ok': v.ok,
    '--warn': v.warn, '--status': v.status, '--status-text': v.statusText,
    '--editor-bg': v.editorBg, '--cursor': v.cursor, '--active-line': v.activeLine,
    '--gutter-bg': v.gutterBg, '--gutter-text': v.gutterText,
    '--pdf-chrome': v.pdfChrome, '--shadow': v.shadow,
    '--cmd': v.cmd, '--arg': v.arg, '--comment': v.comment, '--math': v.math,
    '--string': v.string, '--number': v.number,
  };
  for (const [k, val] of Object.entries(vars)) root.style.setProperty(k, val);
  return v;
}

// ---------- XML de temas ----------
const escapeXml = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
  .replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function themeToXml(theme) {
  const lines = COLOR_KEYS.map(([xmlName, key]) =>
    `  <color nombre="${xmlName}">${theme.colors[key]}</color>`);
  return `<?xml version="1.0" encoding="UTF-8"?>
<!-- Tema de LaTeX Local. Importa este archivo desde Temas > Importar XML. -->
<tema nombre="${escapeXml(theme.name)}" tipo="${theme.type}">
${lines.join('\n')}
</tema>
`;
}

// Analiza un XML de tema. Devuelve {name,type,colors} o lanza Error con
// mensaje en español. Acepta el formato documentado y tolera espacios,
// mayúsculas en etiquetas y colores #rgb.
export function themeFromXml(xmlText) {
  const doc = new DOMParser().parseFromString(xmlText, 'application/xml');
  if (doc.querySelector('parsererror')) throw new Error('El XML no es válido (error de sintaxis).');
  const root = doc.documentElement;
  if (!root || root.tagName.toLowerCase() !== 'tema') {
    throw new Error('El archivo debe tener un elemento raíz <tema>.');
  }
  const name = (root.getAttribute('nombre') || root.getAttribute('name') || 'Tema importado').trim();
  let type = (root.getAttribute('tipo') || root.getAttribute('type') || '').trim().toLowerCase();
  const byXmlName = new Map(COLOR_KEYS.map(([xmlName, key]) => [xmlName, key]));
  // Alias en inglés por si el tema viene de otra herramienta
  const aliases = { background: 'bg', foreground: 'text', accent: 'accent', comment: 'comment',
    string: 'string', number: 'number', keyword: 'cmd', command: 'cmd', selection: 'selection',
    border: 'border', panel: 'panel', muted: 'muted' };
  const colors = {};
  const invalid = [];
  for (const el of root.getElementsByTagName('color')) {
    const rawName = (el.getAttribute('nombre') || el.getAttribute('name') || '').trim().toLowerCase();
    const key = byXmlName.get(rawName) || aliases[rawName];
    if (!key) continue;
    let value = (el.textContent || el.getAttribute('valor') || el.getAttribute('value') || '').trim();
    if (/^#[0-9a-f]{3}$/i.test(value)) {
      value = '#' + [...value.slice(1)].map(ch => ch + ch).join('');
    }
    if (!isHexColor(value)) { invalid.push(`${rawName}: «${value}»`); continue; }
    colors[key] = value.toLowerCase();
  }
  if (invalid.length) throw new Error('Colores no válidos (usa #rrggbb): ' + invalid.join(', '));
  const required = ['bg', 'panel', 'text', 'accent'];
  const missing = required.filter(k => !colors[k]);
  if (missing.length) {
    const names = missing.map(k => COLOR_KEYS.find(([, key]) => key === k)?.[0] || k);
    throw new Error('Faltan colores obligatorios: ' + names.join(', '));
  }
  // Completar el resto derivando de la paleta recibida
  const base = { ...colors };
  const fill = (key, value) => { if (!colors[key]) colors[key] = value; };
  fill('bar', mix(base.panel, base.bg, 0.5));
  fill('border', mix(base.panel, base.text, 0.22));
  fill('bright', base.text);
  fill('muted', mix(base.text, base.bg, 0.45));
  fill('selection', mix(base.accent, base.bg, 0.72));
  fill('cmd', base.accent);
  fill('string', base.green || '#98c379');
  fill('number', base.orange || '#d19a66');
  fill('comment', colors.muted);
  fill('green', '#50fa7b'); fill('red', '#ff5555'); fill('yellow', '#f1fa8c');
  fill('cyan', base.accent); fill('purple', base.cmd); fill('orange', colors.number);
  if (type !== 'oscuro' && type !== 'claro') {
    type = luminance(colors.bg) < 0.35 ? 'oscuro' : 'claro';
  }
  return { name: name || 'Tema importado', type, colors };
}
