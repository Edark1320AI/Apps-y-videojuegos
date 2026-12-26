// Auditoría de contraste de temas: ratios WCAG de texto y sintaxis
// contra el fondo del editor. Falla (exit 1) si el texto principal
// baja de 4.5:1. Uso: node tests/auditar-temas.mjs
import { THEMES, resolveTheme } from '../web-src/src/themes.js';

const hexToRgb = hex => {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
function luminance(hex) {
  const [r, g, b] = hexToRgb(hex).map(v => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a, b) {
  const la = luminance(a), lb = luminance(b);
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

const KEYS = [
  ['texto', c => c.text], ['tenue', c => c.muted], ['acento', c => c.accent],
  ['comando', c => c.cmd], ['argumento', c => c.cyan], ['cadena', c => c.string],
  ['numero', c => c.number], ['comentario', c => c.comment], ['math', c => resolveTheme({ colors: c, type: 'oscuro' }).math],
];
let failures = 0;
const dark = THEMES.filter(t => t.type === 'oscuro').length;
const light = THEMES.filter(t => t.type === 'claro').length;
console.log(`Temas: ${THEMES.length} (${dark} oscuros, ${light} claros)`);
console.log('tema'.padEnd(22), KEYS.map(([k]) => k.padStart(10)).join(''), '  texto/panel');
for (const theme of THEMES) {
  const c = theme.colors;
  const ratios = KEYS.map(([, get]) => contrast(get(c), c.bg));
  const textPanel = contrast(c.text, c.panel);
  const flag = ratios[0] < 4.5 ? '  <-- FALLO texto < 4.5' : '';
  if (ratios[0] < 4.5) failures++;
  console.log(theme.name.padEnd(22),
    ratios.map(r => r.toFixed(2).padStart(10)).join(''),
    textPanel.toFixed(2).padStart(11), flag);
  const weak = KEYS.filter(([, get], i) => i > 0 && ratios[i] < 3)
    .map(([k], i) => k);
  if (weak.length) console.log('   débil (<3:1):', weak.join(', '));
}
if (THEMES.length < 30) { console.log(`FALLO: se esperaban >=30 temas, hay ${THEMES.length}`); failures++; }
console.log(failures ? `AUDITORÍA: ${failures} fallo(s)` : 'AUDITORÍA OK');
process.exit(failures ? 1 : 0);
