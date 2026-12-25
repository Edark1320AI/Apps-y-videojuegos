// Temas de LaTeX Local: 20 temas famosos (10 oscuros + 10 claros) con
// paletas fieles a los originales, más temas personalizados en XML.
//
// Cada tema define su paleta base; resolveTheme() deriva el conjunto
// completo de variables (UI + sintaxis) que consumen el CSS y CodeMirror.

export const THEMES = [
  // ---------------- Oscuros ----------------
  { id: 'dracula', name: 'Dracula', type: 'oscuro', colors: {
    bg: '#282a36', panel: '#21222c', bar: '#191a21', border: '#44475a',
    text: '#f8f8f2', bright: '#ffffff', muted: '#6272a4', accent: '#bd93f9',
    cmd: '#ff79c6', string: '#f1fa8c', number: '#bd93f9', comment: '#6272a4',
    selection: '#44475a', green: '#50fa7b', red: '#ff5555', yellow: '#f1fa8c',
    cyan: '#8be9fd', purple: '#bd93f9', orange: '#ffb86c' } },
  { id: 'cobalt2', name: 'Cobalt2', type: 'oscuro', colors: {
    bg: '#193549', panel: '#122738', bar: '#0d1f2d', border: '#2a4a63',
    text: '#ffffff', bright: '#ffffff', muted: '#8ba6b8', accent: '#ffc600',
    cmd: '#ff9d00', string: '#3ad900', number: '#ff628c', comment: '#0088ff',
    selection: '#2a4a63', green: '#3ad900', red: '#ff0000', yellow: '#ffc600',
    cyan: '#9effff', purple: '#ff628c', orange: '#ff9d00' } },
  { id: 'monokai', name: 'Monokai', type: 'oscuro', colors: {
    bg: '#272822', panel: '#1e1f1c', bar: '#171814', border: '#49483e',
    text: '#f8f8f2', bright: '#ffffff', muted: '#75715e', accent: '#f92672',
    cmd: '#f92672', string: '#e6db74', number: '#ae81ff', comment: '#75715e',
    selection: '#49483e', green: '#a6e22e', red: '#f92672', yellow: '#e6db74',
    cyan: '#66d9ef', purple: '#ae81ff', orange: '#fd971f' } },
  { id: 'one-dark', name: 'One Dark', type: 'oscuro', colors: {
    bg: '#282c34', panel: '#21252b', bar: '#1b1e24', border: '#3e4451',
    text: '#abb2bf', bright: '#ffffff', muted: '#5c6370', accent: '#61afef',
    cmd: '#c678dd', string: '#98c379', number: '#d19a66', comment: '#5c6370',
    selection: '#3e4451', green: '#98c379', red: '#e06c75', yellow: '#e5c07b',
    cyan: '#56b6c2', purple: '#c678dd', orange: '#d19a66' } },
  { id: 'tokyo-night', name: 'Tokyo Night', type: 'oscuro', colors: {
    bg: '#1a1b26', panel: '#16161e', bar: '#12121a', border: '#2f354d',
    text: '#a9b1d6', bright: '#c0caf5', muted: '#565f89', accent: '#7aa2f7',
    cmd: '#bb9af7', string: '#9ece6a', number: '#ff9e64', comment: '#565f89',
    selection: '#283457', green: '#9ece6a', red: '#f7768e', yellow: '#e0af68',
    cyan: '#7dcfff', purple: '#bb9af7', orange: '#ff9e64' } },
  { id: 'nord', name: 'Nord', type: 'oscuro', colors: {
    bg: '#2e3440', panel: '#272c36', bar: '#242933', border: '#434c5e',
    text: '#d8dee9', bright: '#eceff4', muted: '#616e88', accent: '#88c0d0',
    cmd: '#81a1c1', string: '#a3be8c', number: '#b48ead', comment: '#616e88',
    selection: '#434c5e', green: '#a3be8c', red: '#bf616a', yellow: '#ebcb8b',
    cyan: '#8fbcbb', purple: '#b48ead', orange: '#d08770' } },
  { id: 'night-owl', name: 'Night Owl', type: 'oscuro', colors: {
    bg: '#011627', panel: '#001122', bar: '#000d1a', border: '#1d3b53',
    text: '#d6deeb', bright: '#ffffff', muted: '#637777', accent: '#82aaff',
    cmd: '#c792ea', string: '#ecc48d', number: '#f78c6c', comment: '#637777',
    selection: '#1d3b53', green: '#22da6e', red: '#ef5350', yellow: '#ecc48d',
    cyan: '#7fdbca', purple: '#c792ea', orange: '#f78c6c' } },
  { id: 'solarized-dark', name: 'Solarized Dark', type: 'oscuro', colors: {
    bg: '#002b36', panel: '#073642', bar: '#00212b', border: '#0f4a5a',
    text: '#839496', bright: '#93a1a1', muted: '#586e75', accent: '#268bd2',
    cmd: '#859900', string: '#2aa198', number: '#d33682', comment: '#586e75',
    selection: '#0f4a5a', green: '#859900', red: '#dc322f', yellow: '#b58900',
    cyan: '#2aa198', purple: '#6c71c4', orange: '#cb4b16' } },
  { id: 'gruvbox-dark', name: 'Gruvbox Dark', type: 'oscuro', colors: {
    bg: '#282828', panel: '#1d2021', bar: '#17191a', border: '#3c3836',
    text: '#ebdbb2', bright: '#fbf1c7', muted: '#928374', accent: '#83a598',
    cmd: '#fb4934', string: '#b8bb26', number: '#d3869b', comment: '#928374',
    selection: '#3c3836', green: '#b8bb26', red: '#fb4934', yellow: '#fabd2f',
    cyan: '#8ec07c', purple: '#d3869b', orange: '#fe8019' } },
  { id: 'catppuccin-mocha', name: 'Catppuccin Mocha', type: 'oscuro', colors: {
    bg: '#1e1e2e', panel: '#181825', bar: '#11111b', border: '#313244',
    text: '#cdd6f4', bright: '#ffffff', muted: '#6c7086', accent: '#89b4fa',
    cmd: '#cba6f7', string: '#a6e3a1', number: '#fab387', comment: '#6c7086',
    selection: '#313244', green: '#a6e3a1', red: '#f38ba8', yellow: '#f9e2af',
    cyan: '#94e2d5', purple: '#cba6f7', orange: '#fab387' } },

  // ---------------- Claros ----------------
  { id: 'github-light', name: 'GitHub Light', type: 'claro', colors: {
    bg: '#ffffff', panel: '#f6f8fa', bar: '#eaeef2', border: '#d0d7de',
    text: '#1f2328', bright: '#010409', muted: '#656d76', accent: '#0969da',
    cmd: '#cf222e', string: '#0a3069', number: '#0550ae', comment: '#6a737d',
    selection: '#ddf4ff', green: '#1a7f37', red: '#cf222e', yellow: '#9a6700',
    cyan: '#0550ae', purple: '#8250df', orange: '#bc4c00' } },
  { id: 'one-light', name: 'One Light', type: 'claro', colors: {
    bg: '#fafafa', panel: '#f0f0f0', bar: '#e5e5e6', border: '#dbdbdc',
    text: '#383a42', bright: '#1a1a1a', muted: '#a0a1a7', accent: '#4078f2',
    cmd: '#a626a4', string: '#50a14f', number: '#986801', comment: '#a0a1a7',
    selection: '#e5e5e6', green: '#50a14f', red: '#e45649', yellow: '#c18401',
    cyan: '#0184bc', purple: '#a626a4', orange: '#d75f00' } },
  { id: 'solarized-light', name: 'Solarized Light', type: 'claro', colors: {
    bg: '#fdf6e3', panel: '#eee8d5', bar: '#e6dfc8', border: '#d8d0b8',
    text: '#657b83', bright: '#586e75', muted: '#93a1a1', accent: '#268bd2',
    cmd: '#859900', string: '#2aa198', number: '#d33682', comment: '#93a1a1',
    selection: '#eee8d5', green: '#859900', red: '#dc322f', yellow: '#b58900',
    cyan: '#2aa198', purple: '#6c71c4', orange: '#cb4b16' } },
  { id: 'catppuccin-latte', name: 'Catppuccin Latte', type: 'claro', colors: {
    bg: '#eff1f5', panel: '#e6e9ef', bar: '#dce0e8', border: '#ccd0da',
    text: '#4c4f69', bright: '#24273a', muted: '#8c8fa1', accent: '#1e66f5',
    cmd: '#8839ef', string: '#40a02b', number: '#fe640b', comment: '#8c8fa1',
    selection: '#ccd0da', green: '#40a02b', red: '#d20f39', yellow: '#df8e1d',
    cyan: '#179299', purple: '#8839ef', orange: '#fe640b' } },
  { id: 'gruvbox-light', name: 'Gruvbox Light', type: 'claro', colors: {
    bg: '#fbf1c7', panel: '#f2e5bc', bar: '#ebdbb2', border: '#d5c4a1',
    text: '#3c3836', bright: '#282828', muted: '#928374', accent: '#076678',
    cmd: '#9d0006', string: '#79740e', number: '#8f3f71', comment: '#928374',
    selection: '#ebdbb2', green: '#79740e', red: '#9d0006', yellow: '#b57614',
    cyan: '#427b58', purple: '#8f3f71', orange: '#af3a03' } },
  { id: 'ayu-light', name: 'Ayu Light', type: 'claro', colors: {
    bg: '#fafafa', panel: '#f3f4f5', bar: '#ececed', border: '#e0e1e2',
    text: '#5c6166', bright: '#24292e', muted: '#abb0b6', accent: '#f29718',
    cmd: '#fa8d3e', string: '#86b300', number: '#a37acc', comment: '#abb0b6',
    selection: '#e7e8e9', green: '#86b300', red: '#f51818', yellow: '#f29718',
    cyan: '#4cbf99', purple: '#a37acc', orange: '#fa8d3e' } },
  { id: 'light-owl', name: 'Light Owl', type: 'claro', colors: {
    bg: '#fbfbfb', panel: '#f0f0f0', bar: '#e8e8e8', border: '#dcdcdc',
    text: '#403f53', bright: '#1d1d27', muted: '#989fb1', accent: '#4876d6',
    cmd: '#994cc3', string: '#c96765', number: '#aa0982', comment: '#989fb1',
    selection: '#e0e0e0', green: '#08916a', red: '#de3d3b', yellow: '#daaa01',
    cyan: '#0c969b', purple: '#994cc3', orange: '#daaa01' } },
  { id: 'tokyo-night-light', name: 'Tokyo Night Light', type: 'claro', colors: {
    bg: '#e1e2e7', panel: '#d5d6db', bar: '#c9cad1', border: '#b7c1e3',
    text: '#343b58', bright: '#1f2335', muted: '#848cb5', accent: '#2e7de9',
    cmd: '#9854f1', string: '#587539', number: '#b15c00', comment: '#848cb5',
    selection: '#b7c1e3', green: '#587539', red: '#f52a65', yellow: '#8c6c3e',
    cyan: '#007197', purple: '#9854f1', orange: '#b15c00' } },
  { id: 'quiet-light', name: 'Quiet Light', type: 'claro', colors: {
    bg: '#f5f5f5', panel: '#eeeeee', bar: '#e4e4e4', border: '#d8d8d8',
    text: '#333333', bright: '#1a1a1a', muted: '#aaaaaa', accent: '#705697',
    cmd: '#705697', string: '#448c27', number: '#aa5d00', comment: '#aaaaaa',
    selection: '#e4e4e4', green: '#448c27', red: '#aa3731', yellow: '#aa5d00',
    cyan: '#4b83cd', purple: '#705697', orange: '#aa5d00' } },
  { id: 'material-light', name: 'Material Light', type: 'claro', colors: {
    bg: '#fafafa', panel: '#eeeeee', bar: '#e0e0e0', border: '#d6d6d6',
    text: '#546e7a', bright: '#263238', muted: '#90a4ae', accent: '#39adb5',
    cmd: '#7c4dff', string: '#91b859', number: '#f76d47', comment: '#90a4ae',
    selection: '#e0e0e0', green: '#91b859', red: '#e53935', yellow: '#ffb62c',
    cyan: '#39adb5', purple: '#7c4dff', orange: '#f76d47' } },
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
export function resolveTheme(theme) {
  const c = theme.colors;
  const dark = theme.type === 'oscuro';
  return {
    ...c,
    type: theme.type,
    panelAlt: mix(c.panel, c.bg, 0.45),
    hover: mix(c.panel, c.accent, dark ? 0.14 : 0.10),
    accentText: contrastText(c.accent),
    greenText: contrastText(c.green),
    ok: c.green,
    error: c.red,
    warn: c.yellow,
    status: dark ? mix(c.accent, c.bar, 0.35) : c.accent,
    statusText: contrastText(dark ? mix(c.accent, c.bar, 0.35) : c.accent),
    editorBg: c.bg,
    editorText: c.text,
    cursor: c.accent,
    activeLine: withAlpha(c.accent, dark ? 0.07 : 0.06),
    gutterBg: c.bg,
    gutterText: c.muted,
    gutterActive: mix(c.panel, c.accent, 0.18),
    arg: c.cyan,
    math: c.orange,
    bracket: c.muted,
    pdfChrome: mix(c.panel, c.bg, 0.3),
    shadow: dark ? 'rgba(0,0,0,.5)' : 'rgba(31,35,40,.18)',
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
    '--topbar': v.bar, '--border': v.border, '--border-soft': mix(v.border, v.bg, 0.5),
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
