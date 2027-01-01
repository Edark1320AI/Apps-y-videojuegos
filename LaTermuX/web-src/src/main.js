// LaTermuX v0.1 — interfaz estilo Overleaf (menú Archivo/Editar/Insertar/
// Ver/Formato/Ayuda, barra de formato, Código/Visual) sin perder las
// pestañas de proyectos, el zoom del PDF ni los paneles redimensionables.
// herramientas, celular y tablet, compilación 100% local.
import { EditorView, basicSetup } from 'codemirror';
import { EditorState, Compartment } from '@codemirror/state';
import { keymap } from '@codemirror/view';
import { indentWithTab, toggleComment, copyLineDown, undo, redo } from '@codemirror/commands';
import { openSearchPanel } from '@codemirror/search';
import katex from 'katex';
import { StreamLanguage, indentUnit, syntaxHighlighting, HighlightStyle } from '@codemirror/language';
import { tags as t } from '@lezer/highlight';
import { stex } from '@codemirror/legacy-modes/mode/stex';
import { autocompletion, closeBrackets, closeBracketsKeymap } from '@codemirror/autocomplete';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import { unzipSync, zipSync, strToU8 } from 'fflate';
import { BusyTexRunner, PdfLatex, XeLatex, LuaLatex } from 'texlyre-busytex';
import { THEMES, COLOR_KEYS, resolveTheme, applyThemeToCss, themeToXml, themeFromXml, isHexColor } from './themes.js';
import { TEMPLATES } from './templates.js';
import { MATH_CATALOG, MATH_CATALOG_COUNT } from './symbols.js';

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL('vendor/pdf.worker.min.mjs', location.href).href;

const ASSET_BASE = location.pathname.includes('/assets/www/') ? '/assets' : '';
const BUSYTEX = `${ASSET_BASE}/core/busytex`;
const $ = id => document.getElementById(id);

const TEMPLATE = String.raw`\documentclass[11pt]{article}
\usepackage[utf8]{inputenc}
\usepackage[T1]{fontenc}
\usepackage[spanish,es-tabla]{babel}
\usepackage[margin=2.2cm]{geometry}
\usepackage{amsmath,amssymb,booktabs,xcolor,graphicx,hyperref}
\usepackage{tikz}
\usetikzlibrary{babel} % necesario: babel-español activa < > y rompe flechas TikZ
\usepackage[most]{tcolorbox}

\title{Mi documento en \LaTeX{} local}
\author{Edark}
\date{\today}

\begin{document}
\maketitle

\section{Introducción}
Este documento se compiló \textbf{100\,\% en este dispositivo}, sin
servidor y sin internet, con pdfLaTeX y los paquetes de TeX Live extra
(TikZ, tcolorbox, booktabs, hyperref\ldots) y babel en español.
Acentos y signos: á é í ó ú ñ ¡¿

\begin{tcolorbox}[colback=blue!5,colframe=blue!60!black,title=Resultado]
La integral $\int_0^1 x^2\,dx = \frac{1}{3}$ y la identidad
$e^{i\pi}+1=0$.
\end{tcolorbox}

\begin{center}
\begin{tikzpicture}[scale=1.1]
  \draw[->] (-0.2,0) -- (3.4,0) node[right]{$x$};
  \draw[->] (0,-0.2) -- (0,2.4) node[above]{$y$};
  \draw[thick,blue,domain=0:3,samples=60] plot (\x,{0.25*\x*\x});
  \node at (2.4,0.5) {$y=\frac{x^2}{4}$};
\end{tikzpicture}
\end{center}

\begin{table}[h]
\centering
\begin{tabular}{lcr}
\toprule
Paquete & Uso & Estado\\
\midrule
TikZ & Gráficos & OK\\
tcolorbox & Cajas & OK\\
booktabs & Tablas & OK\\
\bottomrule
\end{tabular}
\caption{Paquetes incluidos en la app}
\end{table}

Como se cita en \cite{knuth1984}.
\bibliographystyle{plain}
\bibliography{refs}

\end{document}
`;

const BIB_TEMPLATE = `@book{knuth1984,
  author    = {Donald E. Knuth},
  title     = {The TeXbook},
  publisher = {Addison-Wesley},
  year      = {1984}
}
`;

// ---------- Estado del proyecto ----------
// files: Map<path, {path, kind:'text'|'binary', text?, data?:Uint8Array, dirty}>
const TEXT_EXT = new Set(['tex','bib','sty','cls','bst','txt','md','ltx','def','cfg','ldf','tikz','pgf','csv','json','xml','html','css','js']);
const BIN_EXT = new Set(['png','jpg','jpeg','gif','pdf','eps','svg','ttf','otf','woff','woff2','bmp','webp']);
const extOf = p => (p.split('.').pop() || '').toLowerCase();
const baseOf = p => p.split('/').pop();
const dirOf = p => p.includes('/') ? p.slice(0, p.lastIndexOf('/')) : '';

const state = {
  files: new Map(),
  openTabs: [],
  activePath: null,
  mainPath: 'main.tex',
  projectName: 'mi-documento',
  engine: 'pdflatex',
  fontSize: 14,
  wordWrap: false,
  tabSize: 2,
  layout: 'split',
  collapsed: new Set(),
  themeId: 'dracula',
  customThemes: [],
  mobileView: 'editor',
  projectId: null,
  templateId: null,
  templateName: 'Proyecto',
  projectCreatedAt: null,
  projectModifiedAt: null,
  projects: [],
  openProjects: [], // ids de proyectos abiertos en pestañas del espacio de trabajo
  editorMode: 'codigo', // 'codigo' | 'visual' (por proyecto, en su sesión)
  texSource: 'auto', // 'auto' | 'nativo' | 'incluido' (librerías de Termux vs incluidas)
  shellEscape: false,
  view: 'home',
  initialized: false,
  pendingImportContext: null,
};
let editorStates = new Map(); // path -> EditorState (conserva cursor/undo por archivo)
// Sesión por proyecto abierto: estados del editor, PDF compilado y posición
// del visor, para cambiar de pestaña de proyecto sin perder nada.
const projectSessions = new Map(); // id -> {editorStates, pdfBytes, pdfState, logText}

// ---------- Persistencia: múltiples proyectos (IndexedDB) + ajustes ----------
// Cada proyecto es un registro completo en IndexedDB (texto y binarios,
// incluidas imágenes). localStorage solo guarda ajustes globales.
// Migración: el proyecto único de v0.3 (localStorage 'latermux.v1.project'
// + binarios en el store 'binaries') se convierte en un proyecto más,
// sin perder nada. La clave antigua se conserva como respaldo.
const LS_KEY = 'latermux.v1.project'; // v0.3 (solo lectura, migración)
const LS_SETTINGS = 'latermux.v4.settings';
const ENGINE_LABELS = { pdflatex: 'pdfLaTeX', xelatex: 'XeLaTeX', lualatex: 'LuaLaTeX' };

function loadSettings() {
  try {
    const raw = localStorage.getItem(LS_SETTINGS);
    if (raw) return JSON.parse(raw);
  } catch {}
  // Ajustes heredados del guardado v0.3, si existe.
  try {
    const old = JSON.parse(localStorage.getItem(LS_KEY) || 'null');
    if (old) {
      return {
        themeId: old.themeId || 'dracula',
        customThemes: Array.isArray(old.customThemes) ? old.customThemes : [],
        fontSize: old.fontSize || 14, wordWrap: !!old.wordWrap,
        tabSize: old.tabSize || 2, lastProjectId: null, initialized: false,
      };
    }
  } catch {}
  return { themeId: 'dracula', customThemes: [], fontSize: 14, wordWrap: false,
    tabSize: 2, lastProjectId: null, initialized: false };
}
function saveSettings() {
  try {
    localStorage.setItem(LS_SETTINGS, JSON.stringify({
      themeId: state.themeId, customThemes: state.customThemes,
      fontSize: state.fontSize, wordWrap: state.wordWrap, tabSize: state.tabSize,
      texSource: state.texSource, shellEscape: state.shellEscape,
      lastProjectId: state.projectId, initialized: state.initialized,
      openProjectIds: state.openProjects,
    }));
  } catch {}
}

const idb = {
  db: null,
  open() {
    if (this.db) return Promise.resolve(this.db);
    return new Promise((resolve, reject) => {
      const req = indexedDB.open('latermux', 2);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('binaries')) db.createObjectStore('binaries');
        if (!db.objectStoreNames.contains('projects')) db.createObjectStore('projects', { keyPath: 'id' });
      };
      req.onsuccess = () => { this.db = req.result; resolve(this.db); };
      req.onerror = () => reject(req.error);
    });
  },
  tx(store, mode, run) {
    return this.open().then(db => new Promise((resolve, reject) => {
      const t = db.transaction(store, mode);
      const req = run(t.objectStore(store));
      t.oncomplete = () => resolve(req ? req.result : undefined);
      t.onerror = () => reject(t.error);
      t.onabort = () => reject(t.error);
    }));
  },
  putProject(rec) { return this.tx('projects', 'readwrite', s => s.put(rec)); },
  getProject(id) { return this.tx('projects', 'readonly', s => s.get(id)); },
  allProjects() { return this.tx('projects', 'readonly', s => s.getAll()); },
  delProject(id) { return this.tx('projects', 'readwrite', s => s.delete(id)); },
  legacyGet(path) { return this.tx('binaries', 'readonly', s => s.get(path)); },
};

const newId = () => 'p-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
let pendingTouch = false;
function markModified() { pendingTouch = true; scheduleSave(); }

function syncEditorText() {
  if (editorView && state.activePath && state.files.get(state.activePath)?.kind === 'text') {
    state.files.get(state.activePath).text = editorView.state.doc.toString();
  }
}
function serializeCurrentProject() {
  syncEditorText();
  const files = {};
  for (const f of state.files.values()) {
    files[f.path] = f.kind === 'text'
      ? { kind: 'text', text: f.text }
      : { kind: 'binary', data: f.data };
  }
  return {
    id: state.projectId, name: state.projectName,
    templateId: state.templateId, templateName: state.templateName,
    engine: state.engine, mainPath: state.mainPath,
    openTabs: state.openTabs, activePath: state.activePath,
    createdAt: state.projectCreatedAt || Date.now(),
    modifiedAt: state.projectModifiedAt || Date.now(),
    files,
  };
}
function projectMeta(rec) {
  const paths = Object.keys(rec.files || {});
  let size = 0;
  for (const f of Object.values(rec.files || {})) {
    size += f.kind === 'text' ? (f.text || '').length : (f.data ? f.data.length : 0);
  }
  return {
    id: rec.id, name: rec.name, templateId: rec.templateId || null,
    templateName: rec.templateName || 'Proyecto', engine: rec.engine || 'pdflatex',
    mainPath: rec.mainPath, createdAt: rec.createdAt, modifiedAt: rec.modifiedAt,
    fileCount: paths.length, size,
  };
}
async function refreshProjects() {
  const all = await idb.allProjects().catch(() => []);
  state.projects = all.map(projectMeta).sort((a, b) => b.modifiedAt - a.modifiedAt);
  return state.projects;
}

let saveTimer = null;
function scheduleSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveProject, 700);
}
async function saveProject() {
  saveSettings();
  if (!state.projectId) return;
  if (pendingTouch) {
    state.projectModifiedAt = Date.now();
    pendingTouch = false;
  }
  try {
    await idb.putProject(serializeCurrentProject());
    for (const f of state.files.values()) f.dirty = false;
    const meta = state.projects.find(p => p.id === state.projectId);
    if (meta) {
      Object.assign(meta, projectMeta(serializeCurrentProject()));
      state.projects.sort((a, b) => b.modifiedAt - a.modifiedAt);
    }
  } catch (e) {
    toast('No se pudo autoguardar (almacenamiento lleno). Exporta el proyecto como .zip.', true);
  }
  renderTabs();
}

function uniqueProjectName(base) {
  const names = new Set(state.projects.map(p => p.name.toLowerCase()));
  if (!names.has(base.toLowerCase())) return base;
  let i = 2;
  while (names.has(`${base} ${i}`.toLowerCase())) i++;
  return `${base} ${i}`;
}
async function createProjectRecord({ name, templateId = null, templateName = 'Proyecto',
  files, mainPath = 'main.tex', engine = 'pdflatex' }) {
  const now = Date.now();
  const rec = {
    id: newId(), name: uniqueProjectName(name), templateId, templateName,
    engine, mainPath,
    openTabs: Object.keys(files).filter(p => /\.(tex|bib)$/.test(p)).slice(0, 6),
    activePath: mainPath, createdAt: now, modifiedAt: now, files,
  };
  if (!rec.openTabs.includes(mainPath)) rec.openTabs.unshift(mainPath);
  await idb.putProject(rec);
  await refreshProjects();
  return rec;
}
function filesMapToRecord(filesMap) {
  const files = {};
  for (const f of filesMap.values()) {
    files[f.path] = f.kind === 'text' ? { kind: 'text', text: f.text } : { kind: 'binary', data: f.data };
  }
  return files;
}
function resetPdfUi() {
  lastPdf = null;
  if (pdfViewer.doc) { try { pdfViewer.doc.destroy?.(); } catch {} pdfViewer.doc = null; }
  pdfViewer.pageCount = 0;
  pdfViewer.pageSizes = [];
  pdfViewer.fitWidth = true;
  pdfViewer.scale = 1;
  const host = $('pdfPages');
  host.innerHTML = '';
  host.style.width = '';
  host.style.transform = '';
  $('pdfScroll').scrollLeft = 0;
  $('pdfScroll').scrollTop = 0;
  $('pdfEmpty').style.display = '';
  $('pdfPageInfo').textContent = 'Sin PDF';
  pdfViewer.updateZoomLabel(1);
  for (const id of ['savePdfBtn', 'openPdfBtn', 'sharePdfBtn']) $(id).disabled = true;
}
// Guarda en memoria la sesión del proyecto activo (editor, PDF y visor)
// para restaurarla al volver a su pestaña.
function snapshotCurrentSession() {
  if (!state.projectId) return;
  syncEditorText();
  if (editorView && state.activePath && state.files.get(state.activePath)?.kind === 'text') {
    editorStates.set(state.activePath, editorView.state);
  }
  const scroll = $('pdfScroll');
  const prev = projectSessions.get(state.projectId);
  const pdfState = scroll.clientWidth > 0 || !prev?.pdfState ? {
      scale: pdfViewer.scale, fitWidth: pdfViewer.fitWidth,
      scrollLeft: scroll.scrollLeft, scrollTop: scroll.scrollTop,
    } : prev.pdfState;
  projectSessions.set(state.projectId, {
    editorStates,
    pdfBytes: lastPdf,
    pdfState,
    logText: $('log').textContent,
    compileStatus: $('statusCompile').textContent,
    compileStatusCls: $('statusCompile').className,
    editorMode: state.editorMode,
  });
}
async function loadProjectRecord(rec, session = null) {
  state.projectId = rec.id;
  state.projectName = rec.name;
  state.templateId = rec.templateId || null;
  state.templateName = rec.templateName || 'Proyecto';
  state.engine = rec.engine || 'pdflatex';
  state.mainPath = rec.mainPath || 'main.tex';
  state.projectCreatedAt = rec.createdAt;
  state.projectModifiedAt = rec.modifiedAt;
  state.files = new Map();
  for (const [path, f] of Object.entries(rec.files || {})) {
    state.files.set(path, f.kind === 'text'
      ? { path, kind: 'text', text: f.text, dirty: false }
      : { path, kind: 'binary', data: new Uint8Array(f.data), dirty: false });
  }
  if (!state.files.size) {
    state.files.set('main.tex', { path: 'main.tex', kind: 'text', text: TEMPLATE, dirty: false });
  }
  if (!state.files.has(state.mainPath)) {
    state.mainPath = [...state.files.keys()].find(p => p.endsWith('.tex')) || [...state.files.keys()][0];
  }
  state.openTabs = [...new Set((rec.openTabs || []).filter(p => state.files.has(p)))];
  if (!state.openTabs.length) state.openTabs = [state.mainPath];
  state.activePath = null;
  editorStates = session?.editorStates || new Map();
  clearThumbCache();
  pendingTouch = false;
  $('projectName').value = state.projectName;
  setEngine(state.engine);
  resetPdfUi();
  $('log').textContent = session?.logText || '';
  renderErrors([]);
  $('statusCompile').textContent = session?.compileStatus || 'Listo';
  $('statusCompile').className = session?.compileStatusCls || 'status-item';
  state.editorMode = session?.editorMode === 'visual' ? 'visual' : 'codigo';
  showInEditor(state.files.has(rec.activePath) ? rec.activePath : state.openTabs[0]);
  applyEditorMode();
  renderTree();
  renderOutline();
  renderStats();
  renderWorkspaceTabs();
  saveSettings();
  if (session?.pdfBytes?.length) {
    lastPdf = session.pdfBytes;
    for (const id of ['savePdfBtn', 'openPdfBtn', 'sharePdfBtn']) $(id).disabled = false;
    await pdfViewer.load(session.pdfBytes, { restore: session.pdfState });
  }
}
// Activa un proyecto como pestaña del espacio de trabajo: guarda la sesión
// del actual, añade la pestaña si no estaba y restaura la suya si existía.
async function activateProjectRecord(rec) {
  if (state.projectId && state.projectId !== rec.id) {
    snapshotCurrentSession();
    await saveProject();
  }
  if (!state.openProjects.includes(rec.id)) state.openProjects.push(rec.id);
  await loadProjectRecord(rec, projectSessions.get(rec.id) || null);
}
async function openProject(id, { enter = true } = {}) {
  if (id === state.projectId) { if (enter) enterEditor(); return true; }
  const rec = await idb.getProject(id);
  if (!rec) {
    state.openProjects = state.openProjects.filter(x => x !== id);
    projectSessions.delete(id);
    toast('Ese proyecto ya no existe', true);
    await refreshProjects(); renderHome(); renderWorkspaceTabs();
    return false;
  }
  await activateProjectRecord(rec);
  if (enter) enterEditor();
  return true;
}
// Cierra la pestaña de un proyecto (no borra el proyecto).
async function closeWorkspaceTab(id) {
  const i = state.openProjects.indexOf(id);
  if (i < 0) return;
  if (id === state.projectId) {
    snapshotCurrentSession();
    await saveProject();
  }
  state.openProjects.splice(i, 1);
  projectSessions.delete(id);
  if (id === state.projectId) {
    const next = state.openProjects[Math.min(i, state.openProjects.length - 1)];
    if (next) {
      await openProject(next);
    } else {
      state.projectId = null;
      saveSettings();
      await goHome();
    }
  }
  renderWorkspaceTabs();
  saveSettings();
}
function renderWorkspaceTabs() {
  const bar = $('workspaceBar');
  if (!bar) return;
  bar.innerHTML = '';
  for (const id of state.openProjects) {
    const meta = state.projects.find(p => p.id === id);
    const name = id === state.projectId ? state.projectName : (meta?.name || 'Proyecto');
    const tab = document.createElement('div');
    tab.className = 'ws-tab' + (id === state.projectId ? ' active' : '');
    tab.dataset.projectId = id;
    tab.setAttribute('role', 'tab');
    tab.title = name;
    tab.innerHTML = `<svg viewBox="0 0 24 24"><path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5"/></svg><span>${escapeHtml(name)}</span><button class="ws-close" title="Cerrar pestaña (el proyecto no se borra)">✕</button>`;
    tab.addEventListener('click', e => {
      if (e.target.closest('.ws-close')) { closeWorkspaceTab(id); return; }
      if (id !== state.projectId) openProject(id);
    });
    tab.addEventListener('mousedown', e => {
      if (e.button === 1) { e.preventDefault(); closeWorkspaceTab(id); }
    });
    tab.addEventListener('contextmenu', e => {
      e.preventDefault();
      contextMenu(e, [
        { label: 'Abrir', action: () => openProject(id) },
        { label: 'Cerrar pestaña', action: () => closeWorkspaceTab(id) },
        { label: 'Cerrar las demás pestañas', action: async () => {
            for (const other of [...state.openProjects]) {
              if (other !== id) await closeWorkspaceTab(other);
            }
            if (state.projectId !== id) await openProject(id);
          } },
      ]);
    });
    bar.appendChild(tab);
  }
  const add = document.createElement('button');
  add.className = 'ws-add';
  add.title = 'Abrir otro proyecto (inicio)';
  add.textContent = '+';
  add.addEventListener('click', goHome);
  bar.appendChild(add);
  bar.querySelector('.ws-tab.active')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
async function createFromTemplate(template, { name } = {}) {
  if (state.projectId) await saveProject();
  const files = {};
  for (const [path, text] of Object.entries(template.files)) {
    files[path] = { kind: 'text', text };
  }
  const rec = await createProjectRecord({
    name: name || template.name, templateId: template.id,
    templateName: template.name, files, mainPath: 'main.tex',
    engine: state.engine || 'pdflatex',
  });
  await activateProjectRecord(rec);
  enterEditor();
  toast(`Proyecto «${rec.name}» creado desde la plantilla. Pulsa Compilar.`);
  return rec;
}
async function newBlankProject(name) {
  const blank = TEMPLATES.find(t => t.id === 'en-blanco');
  return createFromTemplate(blank, { name: name || 'Documento sin título' });
}
async function duplicateProject(id) {
  if (id === state.projectId) await saveProject();
  const rec = await idb.getProject(id);
  if (!rec) return null;
  const copy = JSON.parse(JSON.stringify({ ...rec, files: undefined }));
  copy.id = newId();
  copy.name = uniqueProjectName(rec.name + ' (copia)');
  copy.createdAt = copy.modifiedAt = Date.now();
  copy.files = {};
  for (const [path, f] of Object.entries(rec.files)) {
    copy.files[path] = f.kind === 'text'
      ? { kind: 'text', text: f.text }
      : { kind: 'binary', data: new Uint8Array(f.data) };
  }
  await idb.putProject(copy);
  await refreshProjects();
  renderHome();
  toast(`Proyecto duplicado: «${copy.name}»`);
  return copy;
}
async function renameProject(id, newName) {
  const name = (newName || '').trim();
  if (!name) return false;
  if (id === state.projectId) {
    state.projectName = name;
    $('projectName').value = name;
    markModified();
    await saveProject();
  } else {
    const rec = await idb.getProject(id);
    if (!rec) return false;
    rec.name = name;
    rec.modifiedAt = Date.now();
    await idb.putProject(rec);
  }
  await refreshProjects();
  renderHome();
  renderTree();
  renderWorkspaceTabs();
  return true;
}
async function deleteProject(id, { confirm = true } = {}) {
  const meta = state.projects.find(p => p.id === id);
  if (confirm) {
    const ok = await modalPrompt({
      title: 'Borrar proyecto',
      text: `¿Borrar «${meta ? meta.name : 'este proyecto'}» y todos sus archivos? No se puede deshacer.`,
      okLabel: 'Borrar', input: false,
    });
    if (!ok) return false;
  }
  await idb.delProject(id);
  projectSessions.delete(id);
  state.openProjects = state.openProjects.filter(x => x !== id);
  if (id === state.projectId) {
    // No guardar de vuelta el proyecto borrado.
    state.projectId = null;
    pendingTouch = false;
    clearTimeout(saveTimer);
    const next = state.openProjects[0];
    if (next) await openProject(next);
  }
  await refreshProjects();
  renderHome();
  renderWorkspaceTabs();
  saveSettings();
  toast('Proyecto borrado');
  return true;
}
function zipBytesOfRecord(rec) {
  const entries = {};
  for (const [path, f] of Object.entries(rec.files || {})) {
    if (baseOf(path) === '.gitkeep') continue;
    entries[path] = f.kind === 'text' ? strToU8(f.text) : new Uint8Array(f.data);
  }
  return zipSync(entries, { level: 6 });
}
async function exportProjectZip(id) {
  if (id === state.projectId) await saveProject();
  const rec = await idb.getProject(id);
  if (!rec) return false;
  saveBytes(`${rec.name || 'proyecto'}.zip`, 'application/zip', zipBytesOfRecord(rec));
  return true;
}

async function migrateLegacyProject() {
  // Proyecto único de v0.3 / v0.1 -> primer proyecto de la lista.
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(LS_KEY) || 'null'); } catch {}
  if (!saved) {
    try {
      const main = localStorage.getItem('latermux.main');
      const bib = localStorage.getItem('latermux.bib');
      if (main !== null || bib !== null) {
        saved = {
          projectName: localStorage.getItem('latermux.project') || 'mi-documento',
          engine: localStorage.getItem('latermux.engine') || 'pdflatex',
          mainPath: 'main.tex',
          textFiles: { 'main.tex': main ?? TEMPLATE, 'refs.bib': bib ?? BIB_TEMPLATE },
          binaryPaths: [], openTabs: ['main.tex', 'refs.bib'], activePath: 'main.tex',
        };
      }
    } catch {}
  }
  if (!saved) return null;
  const files = {};
  for (const [path, text] of Object.entries(saved.textFiles || {})) {
    files[path] = { kind: 'text', text };
  }
  for (const path of saved.binaryPaths || []) {
    try {
      const data = await idb.legacyGet(path);
      if (data) files[path] = { kind: 'binary', data: new Uint8Array(data) };
    } catch {}
  }
  if (!Object.keys(files).length) return null;
  const rec = await createProjectRecord({
    name: saved.projectName || 'mi-documento', templateId: null,
    templateName: 'Proyecto migrado', files,
    mainPath: saved.mainPath || 'main.tex', engine: saved.engine || 'pdflatex',
  });
  rec.openTabs = (saved.openTabs || []).filter(p => files[p]);
  rec.activePath = saved.activePath;
  await idb.putProject(rec);
  await refreshProjects();
  return rec;
}

async function initProjects() {
  const settings = loadSettings();
  state.themeId = settings.themeId || 'dracula';
  state.customThemes = Array.isArray(settings.customThemes) ? settings.customThemes : [];
  state.fontSize = settings.fontSize || 14;
  state.wordWrap = !!settings.wordWrap;
  state.tabSize = settings.tabSize || 2;
  state.texSource = ['auto', 'nativo', 'incluido'].includes(settings.texSource) ? settings.texSource : 'auto';
  state.shellEscape = !!settings.shellEscape;
  state.initialized = !!settings.initialized;
  await refreshProjects();
  if (!state.projects.length) {
    const migrated = await migrateLegacyProject();
    if (!migrated && !state.initialized) {
      // Primera instalación: proyecto de ejemplo para empezar.
      await createProjectRecord({
        name: 'mi-documento', templateId: 'ejemplo',
        templateName: 'Documento de ejemplo',
        files: {
          'main.tex': { kind: 'text', text: TEMPLATE },
          'refs.bib': { kind: 'text', text: BIB_TEMPLATE },
        },
        mainPath: 'main.tex',
      });
    }
  }
  state.initialized = true;
  const lastId = settings.lastProjectId;
  const first = state.projects.find(p => p.id === lastId) || state.projects[0];
  // Restaurar las pestañas de proyectos abiertas en la sesión anterior.
  state.openProjects = [...new Set(settings.openProjectIds || [])]
    .filter(id => state.projects.some(p => p.id === id));
  if (first && !state.openProjects.includes(first.id)) state.openProjects.push(first.id);
  if (first) {
    const rec = await idb.getProject(first.id);
    if (rec) await loadProjectRecord(rec);
  }
  saveSettings();
}

// ---------- Utilidades UI ----------
let toastTimer = null;
function toast(msg, isErr = false) {
  const el = $('toast');
  el.textContent = msg;
  el.className = isErr ? 'err' : '';
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 4200);
}
function setCompileStatus(msg, cls = '') {
  const el = $('statusCompile');
  el.textContent = msg;
  el.className = 'status-item ' + cls;
}

function modalPrompt({ title, text = '', value = '', okLabel = 'Aceptar', input = true }) {
  return new Promise(resolve => {
    $('modalTitle').textContent = title;
    $('modalText').textContent = text;
    $('modalText').style.display = text ? '' : 'none';
    const inp = $('modalInput');
    inp.style.display = input ? '' : 'none';
    inp.value = value;
    $('modalOk').textContent = okLabel;
    $('modalBackdrop').hidden = false;
    if (input) { inp.focus(); inp.select(); }
    const done = v => {
      $('modalBackdrop').hidden = true;
      $('modalOk').onclick = $('modalCancel').onclick = inp.onkeydown = null;
      resolve(v);
    };
    $('modalOk').onclick = () => done(input ? inp.value.trim() : true);
    $('modalCancel').onclick = () => done(null);
    inp.onkeydown = e => {
      if (e.key === 'Enter') done(inp.value.trim());
      if (e.key === 'Escape') done(null);
    };
  });
}

const FILE_ICONS = {
  tex: ['#4ec9b0', 'T'], bib: ['#dcdcaa', 'B'], sty: ['#c586c0', 'S'], cls: ['#c586c0', 'C'],
  png: ['#b5cea8', '▦'], jpg: ['#b5cea8', '▦'], jpeg: ['#b5cea8', '▦'], gif: ['#b5cea8', '▦'],
  pdf: ['#f48771', 'P'], ttf: ['#9cdcfe', 'f'], otf: ['#9cdcfe', 'f'], zip: ['#e2c08d', 'Z'],
};
function fileIcon(path) {
  const [color, glyph] = FILE_ICONS[extOf(path)] || ['#9d9d9d', '≡'];
  return `<svg class="ficon" viewBox="0 0 24 24"><path d="M7 3h7l5 5v13H7z" stroke="${color}"/><path d="M14 3v5h5" stroke="${color}"/><text x="12" y="18" text-anchor="middle" font-size="8" fill="${color}" stroke="none" font-weight="700">${glyph}</text></svg>`;
}
const escapeHtml = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const IMAGE_EXT = new Set(['png','jpg','jpeg','gif','webp','bmp','svg']);
const isImagePath = p => IMAGE_EXT.has(extOf(p));
const thumbCache = new Map();
function thumbUrl(path, data) {
  const hit = thumbCache.get(path);
  if (hit && hit.data === data) return hit.url;
  if (hit) URL.revokeObjectURL(hit.url);
  const ext = extOf(path);
  const mime = ext === 'svg' ? 'image/svg+xml' : ext === 'jpg' ? 'image/jpeg' : `image/${ext}`;
  const url = URL.createObjectURL(new Blob([data], { type: mime }));
  thumbCache.set(path, { data, url });
  return url;
}
function clearThumbCache() {
  for (const { url } of thumbCache.values()) URL.revokeObjectURL(url);
  thumbCache.clear();
}
const fmtSize = n => n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(1)} MB`;

// ---------- Editor CodeMirror 6 ----------
const themeCompartment = new Compartment();
const fontCompartment = new Compartment();
const wrapCompartment = new Compartment();
const tabCompartment = new Compartment();

const LATEX_COMMANDS = [
  'documentclass','usepackage','begin','end','section','subsection','subsubsection','paragraph',
  'textbf','textit','texttt','textsc','emph','underline','textcolor','colorbox','href','url',
  'includegraphics','caption','label','ref','eqref','cite','bibliography','bibliographystyle',
  'addbibresource','printbibliography','tableofcontents','listoffigures','listoftables',
  'item','centering','vspace','hspace','newline','newpage','clearpage','footnote','marginpar',
  'frac','dfrac','sqrt','sum','prod','int','lim','infty','partial','nabla','alpha','beta',
  'gamma','delta','epsilon','theta','lambda','mu','pi','sigma','phi','omega','Gamma','Delta',
  'Theta','Lambda','Sigma','Phi','Omega','times','cdot','leq','geq','neq','approx','equiv',
  'rightarrow','leftarrow','Rightarrow','Leftarrow','leftrightarrow','forall','exists','in',
  'subset','cup','cap','emptyset','mathbb','mathcal','mathbf','mathrm','operatorname',
  'left','right','big','Big','bigg','Bigg','overline','hat','vec','dot','ddot','tilde','bar',
  'title','author','date','maketitle','abstract','keywords','thanks','appendix',
  'geometry','hypersetup','definecolor','newcommand','renewcommand','setlength','setcounter',
  'input','include','includeonly','graphicspath','DeclareMathOperator','theoremstyle',
  'toprule','midrule','bottomrule','cmidrule','multicolumn','multirow','rowcolor',
  'si','num','qty','ang','SI','numlist','numrange','degree','celsius',
  'draw','node','path','fill','coordinate','foreach','tikzset','usetikzlibrary',
  'frametitle','framesubtitle','pause','only','onslide','uncover','alert','block','exampleblock',
  'printglossaries','newglossaryentry','gls','acrshort','acrlong','acrfull',
  'lstinputlisting','lstinline','mintinline','verb','today','LaTeX','TeX','ldots','dots',
];
const LATEX_ENVS = [
  'document','abstract','itemize','enumerate','description','figure','table','tabular','array',
  'equation','equation*','align','align*','gather','multline','split','cases','matrix','pmatrix',
  'bmatrix','vmatrix','center','flushleft','flushright','quote','quotation','verse','verbatim',
  'lstlisting','minted','tikzpicture','axis','tcolorbox','theorem','lemma','proof','definition',
  'example','remark','corollary','proposition','frame','block','alertblock','exampleblock',
  'columns','column','minipage','subfigure','wrapfigure','landscape','appendix','thebibliography',
  'titlepage','spacing','small','footnotesize','scriptsize','large','Large','huge','tiny',
];

function latexCompletion(context) {
  const before = context.matchBefore(/\\[a-zA-Z@]*$|\\(?:begin|end)\{[a-zA-Z*]*$|\\(?:ref|eqref|cite|label)\{[^}]*$/);
  if (!before || (before.from === before.to && !context.explicit)) return null;
  const text = before.text;
  let options;
  if (/\\(?:begin|end)\{/.test(text)) {
    const frag = text.split('{')[1] || '';
    options = LATEX_ENVS.filter(e => e.startsWith(frag))
      .map(e => ({ label: e, type: 'class', apply: e + '}' }));
    return { from: before.from + text.indexOf('{') + 1, options, validFor: /^[a-zA-Z*]*$/ };
  }
  if (/\\(?:ref|eqref|label)\{/.test(text)) {
    const labels = new Set();
    for (const f of state.files.values()) {
      if (f.kind !== 'text') continue;
      for (const m of f.text.matchAll(/\\label\{([^}]+)\}/g)) labels.add(m[1]);
    }
    const frag = text.split('{')[1] || '';
    options = [...labels].filter(l => l.startsWith(frag)).map(l => ({ label: l, type: 'variable', apply: l + '}' }));
    return { from: before.from + text.indexOf('{') + 1, options, validFor: /^[^}]*$/ };
  }
  if (/\\cite\{/.test(text)) {
    const keys = new Set();
    for (const f of state.files.values()) {
      if (f.kind !== 'text' || !f.path.endsWith('.bib')) continue;
      for (const m of f.text.matchAll(/@\w+\s*\{\s*([^,\s]+)/g)) keys.add(m[1]);
    }
    const frag = text.split('{')[1] || '';
    options = [...keys].filter(k => k.startsWith(frag)).map(k => ({ label: k, type: 'variable', apply: k + '}' }));
    return { from: before.from + text.indexOf('{') + 1, options, validFor: /^[^}]*$/ };
  }
  const frag = text.slice(1);
  options = LATEX_COMMANDS.filter(c => c.startsWith(frag))
    .map(c => ({ label: '\\' + c, type: 'keyword', apply: '\\' + c }));
  // Archivos del proyecto para \input / \includegraphics se sugieren como texto
  return { from: before.from, options, validFor: /^\\[a-zA-Z@]*$/ };
}

let editorView = null;
let currentTheme = THEMES[0];

function allThemes() { return [...THEMES, ...state.customThemes]; }
function findTheme(id) { return allThemes().find(th => th.id === id) || THEMES[0]; }

// Tema de CodeMirror generado desde la paleta: cromo + sintaxis LaTeX.
function cmThemeExtension(theme) {
  const v = resolveTheme(theme);
  const dark = theme.type === 'oscuro';
  const viewTheme = EditorView.theme({
    '&': { backgroundColor: v.editorBg, color: v.editorText },
    '.cm-content': { caretColor: v.cursor },
    '.cm-cursor, .cm-dropCursor': { borderLeftColor: v.cursor },
    '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection':
      { backgroundColor: v.selection },
    '.cm-activeLine': { backgroundColor: v.activeLine },
    '.cm-gutters': { backgroundColor: v.gutterBg, color: v.gutterText, borderRight: `1px solid ${v.border}` },
    '.cm-activeLineGutter': { backgroundColor: v.gutterActive, color: v.bright },
    '.cm-foldPlaceholder': { backgroundColor: v.panel, color: v.muted, border: `1px solid ${v.border}` },
    '.cm-tooltip': { backgroundColor: v.panel, color: v.text, border: `1px solid ${v.border}`,
      borderRadius: '10px', boxShadow: `0 12px 34px ${v.shadow}` },
    '.cm-tooltip-autocomplete > ul > li[aria-selected]': { backgroundColor: v.selection, color: v.bright },
    '.cm-panels': { backgroundColor: v.panel, color: v.text },
    '.cm-panels input, .cm-panels button': { backgroundColor: v.bg, color: v.text, border: `1px solid ${v.border}` },
    '.cm-searchMatch': { backgroundColor: v.warn, color: '#111' },
    '.cm-searchMatch.cm-searchMatch-selected': { backgroundColor: v.orange, color: '#111' },
    '.cm-matchingBracket': { backgroundColor: v.selection, outline: `1px solid ${v.accent}` },
  }, { dark });
  const highlight = HighlightStyle.define([
    { tag: t.tagName, color: v.cmd, fontWeight: '600' },
    { tag: t.keyword, color: v.cmd },
    { tag: t.atom, color: v.arg },
    { tag: t.string, color: v.string },
    { tag: t.number, color: v.number },
    { tag: t.comment, color: v.comment, fontStyle: 'italic' },
    { tag: t.bracket, color: v.bracket },
    { tag: t.operator, color: v.math },
    { tag: t.variableName, color: v.editorText },
    { tag: t.special(t.variableName), color: v.math },
    { tag: t.macroName, color: v.math },
    { tag: t.typeName, color: v.cyan },
    { tag: t.invalid, color: v.error, textDecoration: 'underline wavy' },
    { tag: t.meta, color: v.muted },
    { tag: t.heading, color: v.bright, fontWeight: '700' },
    { tag: t.emphasis, fontStyle: 'italic' },
    { tag: t.strong, fontWeight: '700' },
    { tag: t.link, color: v.accent, textDecoration: 'underline' },
  ]);
  return [viewTheme, syntaxHighlighting(highlight)];
}

function applyTheme(theme, { persist = true } = {}) {
  currentTheme = theme;
  state.themeId = theme.id;
  applyThemeToCss(theme);
  if (editorView) {
    editorView.dispatch({ effects: themeCompartment.reconfigure(cmThemeExtension(theme)) });
  }
  // Estados guardados de otros archivos: se regeneran con el tema nuevo
  for (const path of [...editorStates.keys()]) {
    if (path !== state.activePath) editorStates.delete(path);
  }
  renderThemeList();
  syncThemeSelect();
  if (persist) scheduleSave();
  return theme;
}
function setThemeById(id) { return applyTheme(findTheme(id)); }

function editorExtensions() {
  return [
    basicSetup,
    StreamLanguage.define(stex),
    themeCompartment.of(cmThemeExtension(currentTheme)),
    closeBrackets(),
    autocompletion({ override: [latexCompletion], activateOnTyping: true, maxRenderedOptions: 40 }),
    keymap.of([
      ...closeBracketsKeymap,
      indentWithTab,
      { key: 'Mod-Enter', run: () => { compile(); return true; } },
      { key: 'Mod-s', run: () => { saveProject(); toast('Proyecto guardado en el dispositivo'); return true; } },
      { key: 'Mod-/', run: toggleComment },
      { key: 'Mod-b', run: () => { wrapSelection('\\textbf{', '}'); return true; } },
      { key: 'Mod-i', run: () => { wrapSelection('\\textit{', '}'); return true; } },
      { key: 'Mod-u', run: () => { wrapSelection('\\underline{', '}'); return true; } },
      { key: 'Alt-Shift-ArrowDown', run: copyLineDown },
      { key: 'Mod-k', run: () => { openPalette(); return true; } },
    ]),
    fontCompartment.of(EditorView.theme({
      '&': { fontSize: state.fontSize + 'px' },
      '.cm-content': { fontFamily: 'var(--font-mono)', caretColor: 'var(--cursor)' },
    })),
    wrapCompartment.of(state.wordWrap ? EditorView.lineWrapping : []),
    tabCompartment.of([EditorState.tabSize.of(state.tabSize), indentUnit.of(' '.repeat(state.tabSize))]),
    EditorView.updateListener.of(update => {
      if (update.docChanged && state.activePath) {
        const f = state.files.get(state.activePath);
        if (f && f.kind === 'text') {
          f.text = update.state.doc.toString();
          if (!f.dirty) { f.dirty = true; renderTabs(); }
          markModified();
          scheduleStats();
        }
      }
      if (update.selectionSet || update.docChanged) updateCursorStatus(update.state);
    }),
  ];
}
function updateCursorStatus(edState) {
  const pos = edState.selection.main.head;
  const line = edState.doc.lineAt(pos);
  $('statusCursor').textContent = `Ln ${line.number}, Col ${pos - line.from + 1}`;
  updateFormatBarState(edState);
}
function getEditorState(path) {
  if (!editorStates.has(path)) {
    const f = state.files.get(path);
    editorStates.set(path, EditorState.create({ doc: f.text, extensions: editorExtensions() }));
  }
  return editorStates.get(path);
}
function showInEditor(path) {
  const f = state.files.get(path);
  if (!f) return;
  // Guardar estado del archivo saliente
  if (editorView && state.activePath && state.files.get(state.activePath)?.kind === 'text') {
    editorStates.set(state.activePath, editorView.state);
  }
  state.activePath = path;
  if (!state.openTabs.includes(path)) state.openTabs.push(path);
  const host = $('editorHost'), preview = $('binaryPreview');
  if (f.kind === 'text') {
    preview.hidden = true;
    host.style.display = state.editorMode === 'visual' ? 'none' : '';
    if (!editorView) {
      editorView = new EditorView({ state: getEditorState(path), parent: host });
    } else {
      editorView.setState(getEditorState(path));
    }
    updateCursorStatus(editorView.state);
    $('statusLang').textContent = path.endsWith('.bib') ? 'BibTeX' : 'LaTeX';
  } else {
    host.style.display = 'none';
    $('visualView').hidden = true;
    preview.hidden = false;
    const ext = extOf(path);
    let inner = `<div class="bin-name">${escapeHtml(path)}</div><div>${fmtSize(f.data.length)} · archivo binario del proyecto</div>`;
    if (['png','jpg','jpeg','gif','webp','bmp','svg'].includes(ext)) {
      const mime = ext === 'svg' ? 'image/svg+xml' : ext === 'jpg' ? 'image/jpeg' : `image/${ext}`;
      const url = URL.createObjectURL(new Blob([f.data], { type: mime }));
      inner = `<img src="${url}" alt="${escapeHtml(baseOf(path))}">` + inner;
    }
    inner += `<div>Se incluye al compilar; úsalo con <code>\\includegraphics{${escapeHtml(path.replace(/\.[^.]+$/, ''))}}</code></div>`;
    preview.innerHTML = inner;
    $('statusLang').textContent = ext.toUpperCase();
  }
  renderTabs();
  renderTree();
  renderBreadcrumb();
  if (f.kind === 'text' && state.editorMode === 'visual') renderVisual();
  scheduleSave();
  scheduleStats();
}
function renderBreadcrumb() {
  // Sin repetir el nombre del archivo (ya está en su pestaña): solo la
  // carpeta, si la hay, y si es el archivo principal.
  const p = state.activePath || '';
  const dir = dirOf(p);
  const bits = [];
  if (dir) bits.push(escapeHtml(dir.replaceAll('/', ' › ')));
  if (p === state.mainPath) bits.push('<span style="color:var(--ok)">archivo principal</span>');
  $('breadcrumb').innerHTML = bits.join(' &nbsp;·&nbsp; ');
  $('breadcrumb').style.display = bits.length ? '' : 'none';
}

// ---------- Pestañas y árbol ----------
function renderTabs() {
  const bar = $('tabbar');
  bar.innerHTML = '';
  state.openTabs = [...new Set(state.openTabs)].filter(p => state.files.has(p));
  for (const path of state.openTabs) {
    const f = state.files.get(path);
    const tab = document.createElement('div');
    tab.className = 'tab' + (path === state.activePath ? ' active' : '') + (f.dirty ? ' dirty' : '');
    tab.title = path + (f.dirty ? ' · cambios sin guardar (autoguardado en curso)' : '');
    tab.draggable = true;
    tab.dataset.path = path;
    tab.innerHTML = `${fileIcon(path)}<span>${escapeHtml(baseOf(path))}</span><span class="dirty-dot"></span><button class="tab-close" title="Cerrar">✕</button>`;
    tab.addEventListener('click', e => {
      if (e.target.closest('.tab-close')) { closeTab(path); return; }
      showInEditor(path);
    });
    tab.addEventListener('mousedown', e => { if (e.button === 1) { e.preventDefault(); closeTab(path); } });
    tab.addEventListener('contextmenu', e => { e.preventDefault(); tabMenu(e, path); });
    tab.addEventListener('dragstart', e => {
      e.dataTransfer.setData('text/plain', path);
      e.dataTransfer.effectAllowed = 'move';
      tab.classList.add('dragging');
    });
    tab.addEventListener('dragend', () => tab.classList.remove('dragging'));
    tab.addEventListener('dragover', e => {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      tab.classList.add('drop-target');
    });
    tab.addEventListener('dragleave', () => tab.classList.remove('drop-target'));
    tab.addEventListener('drop', e => {
      e.preventDefault();
      tab.classList.remove('drop-target');
      const from = e.dataTransfer.getData('text/plain');
      const i = state.openTabs.indexOf(from);
      const j = state.openTabs.indexOf(path);
      if (i < 0 || j < 0 || i === j) return;
      state.openTabs.splice(i, 1);
      state.openTabs.splice(j, 0, from);
      renderTabs();
      scheduleSave();
    });
    bar.appendChild(tab);
  }
  bar.querySelector('.tab.active')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
function tabMenu(event, path) {
  const items = [
    { label: 'Cerrar', action: () => closeTab(path) },
    { label: 'Cerrar las demás', action: () => {
        state.openTabs = [path];
        showInEditor(path);
      } },
    { label: 'Cerrar las de la derecha', action: () => {
        const i = state.openTabs.indexOf(path);
        state.openTabs = state.openTabs.slice(0, i + 1);
        if (!state.openTabs.includes(state.activePath)) showInEditor(path);
        else { renderTabs(); scheduleSave(); }
      } },
  ];
  if (path.endsWith('.tex') && path !== state.mainPath) {
    items.push('-', { label: 'Marcar como archivo principal', action: () => {
      state.mainPath = path; renderTree(); renderBreadcrumb(); scheduleSave();
      toast(`Archivo principal: ${path}`);
    } });
  }
  contextMenu(event, items);
}
function closeTab(path) {
  const i = state.openTabs.indexOf(path);
  if (i < 0) return;
  state.openTabs.splice(i, 1);
  if (state.activePath === path) {
    const next = state.openTabs[Math.min(i, state.openTabs.length - 1)] || state.mainPath;
    if (next && state.files.has(next)) showInEditor(next);
  }
  renderTabs();
  scheduleSave();
}

function buildTree() {
  const root = { dirs: new Map(), files: [] };
  for (const path of [...state.files.keys()].sort()) {
    const parts = path.split('/');
    let node = root;
    for (const dir of parts.slice(0, -1)) {
      if (!node.dirs.has(dir)) node.dirs.set(dir, { dirs: new Map(), files: [] });
      node = node.dirs.get(dir);
    }
    node.files.push(path);
  }
  return root;
}
function renderTree() {
  $('projectTreeName').textContent = state.projectName;
  $('statusProject').textContent = '⎇ ' + state.projectName;
  const host = $('fileTree');
  host.innerHTML = '';
  const renderNode = (node, prefix) => {
    for (const [dir, child] of [...node.dirs.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
      const dirPath = prefix ? `${prefix}/${dir}` : dir;
      const collapsed = state.collapsed.has(dirPath);
      const el = document.createElement('div');
      el.className = 'tree-item';
      el.innerHTML = `<span class="chev">${collapsed ? '▶' : '▼'}</span><svg class="ficon" viewBox="0 0 24 24"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" stroke="#dcb67a"/></svg><span class="fname">${escapeHtml(dir)}</span><button class="item-menu" title="Opciones">⋯</button>`;
      el.addEventListener('click', e => {
        if (e.target.closest('.item-menu')) { folderMenu(e, dirPath); return; }
        if (collapsed) state.collapsed.delete(dirPath); else state.collapsed.add(dirPath);
        renderTree();
      });
      host.appendChild(el);
      if (!collapsed) {
        const wrap = document.createElement('div');
        wrap.className = 'tree-children';
        const prev = host;
        // Render recursivo dentro del contenedor
        const frag = document.createElement('div');
        const oldAppend = host.appendChild.bind(host);
        host.appendChild = n => frag.appendChild(n);
        renderNode(child, dirPath);
        host.appendChild = oldAppend;
        wrap.appendChild(frag);
        prev.appendChild(wrap);
      }
    }
    for (const path of node.files) {
      const el = document.createElement('div');
      el.className = 'tree-item' + (path === state.activePath ? ' selected' : '');
      el.title = path;
      const fobj = state.files.get(path);
      const thumb = fobj && fobj.kind === 'binary' && isImagePath(path)
        ? `<img class="tree-thumb" src="${thumbUrl(path, fobj.data)}" alt="">` : fileIcon(path);
      el.innerHTML = `<span class="chev"></span>${thumb}<span class="fname">${escapeHtml(baseOf(path))}</span>${path === state.mainPath ? '<span class="main-dot" title="Archivo principal">● principal</span>' : ''}<button class="item-menu" title="Opciones">⋯</button>`;
      el.addEventListener('click', e => {
        if (e.target.closest('.item-menu')) { fileMenu(e, path); return; }
        showInEditor(path);
      });
      el.addEventListener('contextmenu', e => { e.preventDefault(); fileMenu(e, path); });
      host.appendChild(el);
    }
  };
  renderNode(buildTree(), '');
}

function contextMenu(event, items) {
  document.querySelectorAll('.ctx-menu').forEach(m => m.remove());
  const menu = document.createElement('div');
  menu.className = 'ctx-menu';
  for (const item of items) {
    if (item === '-') { menu.appendChild(document.createElement('hr')); continue; }
    const btn = document.createElement('button');
    btn.textContent = item.label;
    if (item.danger) btn.className = 'danger';
    btn.addEventListener('click', () => { menu.remove(); item.action(); });
    menu.appendChild(btn);
  }
  document.body.appendChild(menu);
  const x = Math.min(event.clientX, innerWidth - 230);
  const y = Math.min(event.clientY, innerHeight - menu.offsetHeight - 10);
  menu.style.left = x + 'px';
  menu.style.top = Math.max(4, y) + 'px';
  setTimeout(() => document.addEventListener('click', () => menu.remove(), { once: true }), 0);
}
function fileMenu(event, path) {
  const items = [
    { label: 'Abrir', action: () => showInEditor(path) },
  ];
  if (path.endsWith('.tex')) {
    items.push({ label: 'Marcar como archivo principal', action: () => {
      state.mainPath = path; renderTree(); renderBreadcrumb(); scheduleSave();
      toast(`Archivo principal: ${path}`);
    }});
  }
  items.push(
    { label: 'Renombrar…', action: () => renameFile(path) },
    { label: 'Guardar copia en Descargas', action: () => saveFileCopy(path) },
    '-',
    { label: 'Eliminar', danger: true, action: () => deleteFile(path) },
  );
  contextMenu(event, items);
}
function folderMenu(event, dirPath) {
  contextMenu(event, [
    { label: 'Nuevo archivo aquí…', action: () => newFile(dirPath) },
    { label: 'Eliminar carpeta', danger: true, action: () => deleteFolder(dirPath) },
  ]);
}

// ---------- Operaciones de archivos ----------
function uniquePath(path) {
  if (!state.files.has(path)) return path;
  const dot = path.lastIndexOf('.');
  const stem = dot > 0 ? path.slice(0, dot) : path;
  const ext = dot > 0 ? path.slice(dot) : '';
  let i = 1;
  while (state.files.has(`${stem} (${i})${ext}`)) i++;
  return `${stem} (${i})${ext}`;
}
function addTextFile(path, text, { open = true } = {}) {
  path = uniquePath(path.replace(/^\/+/, ''));
  state.files.set(path, { path, kind: 'text', text, dirty: true });
  renderTree(); markModified();
  if (open) showInEditor(path);
  return path;
}
function addBinaryFile(path, data, { open = false } = {}) {
  path = uniquePath(path.replace(/^\/+/, ''));
  state.files.set(path, { path, kind: 'binary', data, dirty: true });
  renderTree(); markModified();
  if (open) showInEditor(path);
  return path;
}
async function newFile(dir = '') {
  const name = await modalPrompt({
    title: 'Nuevo archivo',
    text: 'Nombre con extensión (.tex, .bib, .sty…). Puedes incluir carpetas, p. ej. capitulos/intro.tex',
    value: dir ? `${dir}/nuevo.tex` : 'nuevo.tex', okLabel: 'Crear',
  });
  if (!name) return;
  if (state.files.has(name)) { toast('Ya existe un archivo con ese nombre', true); return; }
  const isBib = name.endsWith('.bib');
  addTextFile(name, isBib ? '' : '% ' + baseOf(name) + '\n');
}
async function newFolder() {
  const name = await modalPrompt({
    title: 'Nueva carpeta', text: 'Se creará con un archivo .gitkeep dentro para que exista en el proyecto.',
    value: 'imagenes', okLabel: 'Crear',
  });
  if (!name) return;
  addTextFile(`${name.replace(/\/+$/, '')}/.gitkeep`, '', { open: false });
  toast(`Carpeta ${name} creada`);
}
async function renameFile(path) {
  const name = await modalPrompt({ title: 'Renombrar archivo', value: path, okLabel: 'Renombrar' });
  if (!name || name === path) return;
  if (state.files.has(name)) { toast('Ya existe un archivo con ese nombre', true); return; }
  const f = state.files.get(path);
  state.files.delete(path);
  f.path = name; f.dirty = true;
  state.files.set(name, f);
  if (editorStates.has(path)) { editorStates.set(name, editorStates.get(path)); editorStates.delete(path); }
  state.openTabs = state.openTabs.map(p => p === path ? name : p);
  if (state.mainPath === path) state.mainPath = name;
  if (state.activePath === path) state.activePath = null;
  showInEditor(name);
  scheduleSave();
}
async function deleteFile(path) {
  const ok = await modalPrompt({
    title: 'Eliminar archivo', text: `¿Eliminar ${path} del proyecto? No se puede deshacer.`,
    okLabel: 'Eliminar', input: false,
  });
  if (!ok) return;
  const f = state.files.get(path);
  state.files.delete(path);
  editorStates.delete(path);
  state.openTabs = state.openTabs.filter(p => p !== path);
  if (state.mainPath === path) {
    state.mainPath = [...state.files.keys()].find(p => p.endsWith('.tex')) || [...state.files.keys()][0] || 'main.tex';
  }
  if (state.activePath === path) {
    state.activePath = null;
    const next = state.openTabs[0] || state.mainPath;
    if (next && state.files.has(next)) showInEditor(next);
  }
  renderTree(); renderTabs(); renderBreadcrumb(); scheduleSave();
}
async function deleteFolder(dirPath) {
  const inside = [...state.files.keys()].filter(p => p.startsWith(dirPath + '/'));
  const ok = await modalPrompt({
    title: 'Eliminar carpeta',
    text: `¿Eliminar ${dirPath}/ y sus ${inside.length} archivo(s)? No se puede deshacer.`,
    okLabel: 'Eliminar', input: false,
  });
  if (!ok) return;
  for (const p of inside) {
    const f = state.files.get(p);
    state.files.delete(p);
    editorStates.delete(p);
  }
  state.openTabs = state.openTabs.filter(p => state.files.has(p));
  if (!state.files.has(state.mainPath)) {
    state.mainPath = [...state.files.keys()].find(p => p.endsWith('.tex')) || [...state.files.keys()][0];
  }
  if (!state.files.has(state.activePath)) {
    state.activePath = null;
    if (state.mainPath) showInEditor(state.mainPath);
  }
  renderTree(); renderTabs(); scheduleSave();
}

// ---------- Importar / exportar ----------
function classifyEntry(name, data) {
  // data: Uint8Array -> {kind, text|data}
  const ext = extOf(name);
  if (BIN_EXT.has(ext)) return { kind: 'binary', data };
  if (TEXT_EXT.has(ext) || data.length < 2_000_000) {
    try {
      const text = new TextDecoder('utf-8', { fatal: false }).decode(data);
      if (!text.includes('\u0000')) return { kind: 'text', text };
    } catch {}
  }
  return { kind: 'binary', data };
}
function classifyAndAdd(name, data) {
  const entry = classifyEntry(name, data);
  return entry.kind === 'text'
    ? addTextFile(name, entry.text, { open: false })
    : addBinaryFile(name, entry.data);
}
function detectMainPath(files) {
  const paths = Object.keys(files);
  return paths.find(p => baseOf(p) === 'main.tex')
    || paths.find(p => p.endsWith('.tex') && files[p].kind === 'text'
        && files[p].text.includes('\\documentclass'))
    || paths.find(p => p.endsWith('.tex'))
    || paths[0] || 'main.tex';
}
function zipToFiles(zipName, data) {
  let entries;
  try { entries = unzipSync(data); }
  catch (e) { toast(`No se pudo leer ${zipName}: ${e.message}`, true); return null; }
  const names = Object.keys(entries).filter(n =>
    !n.endsWith('/') && !n.startsWith('__MACOSX/') && !baseOf(n).startsWith('._'));
  if (!names.length) { toast(`${zipName} está vacío`, true); return null; }
  const roots = new Set(names.map(n => n.split('/')[0]));
  const strip = roots.size === 1 && names.every(n => n.includes('/')) ? [...roots][0] + '/' : '';
  const files = {};
  for (const n of names) {
    const rel = strip ? n.slice(strip.length) : n;
    if (!rel || extOf(rel) === 'zip') continue;
    files[rel] = classifyEntry(rel, entries[n]);
  }
  return Object.keys(files).length ? files : null;
}
async function importZipAsProject(zipName, data) {
  const files = zipToFiles(zipName, data);
  if (!files) return null;
  if (state.projectId) await saveProject();
  const rec = await createProjectRecord({
    name: baseOf(zipName).replace(/\.zip$/i, '') || 'Proyecto importado',
    templateId: null, templateName: 'Importado (.zip)',
    files, mainPath: detectMainPath(files), engine: state.engine || 'pdflatex',
  });
  await activateProjectRecord(rec);
  enterEditor();
  toast(`Proyecto «${rec.name}» importado: ${Object.keys(files).length} archivo(s)`);
  return rec;
}
async function importLooseAsProject(list) {
  const files = {};
  for (const { name, data } of list) {
    const clean = name.replace(/\\/g, '/').replace(/^\/+/, '');
    files[clean] = classifyEntry(clean, data instanceof Uint8Array ? data : new Uint8Array(data));
  }
  if (!Object.keys(files).length) return null;
  if (state.projectId) await saveProject();
  const mainPath = detectMainPath(files);
  const rec = await createProjectRecord({
    name: baseOf(mainPath).replace(/\.[^.]+$/, '') || 'Proyecto importado',
    templateId: null, templateName: 'Importado',
    files, mainPath, engine: state.engine || 'pdflatex',
  });
  await activateProjectRecord(rec);
  enterEditor();
  toast(`Proyecto «${rec.name}» creado con ${Object.keys(files).length} archivo(s)`);
  return rec;
}
// Ruta única de importación: puente nativo (SAF), input file,
// arrastrar-y-soltar y prueba headless. Un .zip siempre crea proyecto
// nuevo; archivos sueltos se suman al proyecto abierto, o crean uno
// nuevo si se importa desde la pantalla de inicio.
async function importFiles(list, context) {
  const ctx = context || state.pendingImportContext
    || (state.view === 'home' ? 'home' : 'editor');
  state.pendingImportContext = null;
  const zips = list.filter(f => extOf(f.name) === 'zip');
  const loose = list.filter(f => extOf(f.name) !== 'zip');
  const added = [];
  let lastProject = null;
  for (const z of zips) {
    lastProject = await importZipAsProject(z.name,
      z.data instanceof Uint8Array ? z.data : new Uint8Array(z.data)) || lastProject;
    if (lastProject) added.push(lastProject.mainPath);
  }
  if (loose.length) {
    if (ctx === 'home' || !state.projectId) {
      lastProject = await importLooseAsProject(loose) || lastProject;
      if (lastProject) added.push(lastProject.mainPath);
    } else {
      for (const { name, data } of loose) {
        const clean = name.replace(/\\/g, '/').replace(/^\/+/, '');
        const p = classifyAndAdd(clean, data instanceof Uint8Array ? data : new Uint8Array(data));
        if (p) added.push(p);
      }
      if (added.length) {
        showInEditor(added.find(p => p.endsWith('.tex')) || added[0]);
        toast(`Importado(s) al proyecto: ${added.join(', ')}`);
      }
      renderTree(); markModified();
    }
  }
  await refreshProjects();
  if (state.view === 'home') renderHome();
  return added;
}
// Callback del puente nativo Android (SAF): metadatos + URL servida desde caché.
window.__onNativeFiles = async metas => {
  try {
    const list = [];
    for (const m of metas) {
      const r = await fetch(m.url);
      if (!r.ok) throw new Error(`No se pudo leer ${m.name}`);
      list.push({ name: m.name, data: new Uint8Array(await r.arrayBuffer()) });
    }
    await importFiles(list);
  } catch (e) {
    toast('Error al importar: ' + e.message, true);
  }
};
window.__onNativeError = msg => toast(msg, true);

function pickFiles() {
  if (window.AndroidBridge && AndroidBridge.pickFiles) {
    AndroidBridge.pickFiles();
  } else {
    $('fileInput').click();
  }
}
$('fileInput').addEventListener('change', async e => {
  const list = [];
  for (const file of e.target.files) {
    list.push({ name: file.name, data: new Uint8Array(await file.arrayBuffer()) });
  }
  e.target.value = '';
  if (list.length) await importFiles(list);
});
// Arrastrar y soltar
let dragDepth = 0;
addEventListener('dragenter', e => { e.preventDefault(); dragDepth++; $('dropOverlay').hidden = false; });
addEventListener('dragleave', e => { if (--dragDepth <= 0) { dragDepth = 0; $('dropOverlay').hidden = true; } });
addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', async e => {
  e.preventDefault(); dragDepth = 0; $('dropOverlay').hidden = true;
  const list = [];
  for (const file of e.dataTransfer.files) {
    list.push({ name: file.name, data: new Uint8Array(await file.arrayBuffer()) });
  }
  if (list.length) await importFiles(list);
});

function bytesToBase64(bytes) {
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}
function downloadBlob(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
function saveBytes(name, mime, bytes) {
  if (window.AndroidBridge && AndroidBridge.saveFile) {
    const where = AndroidBridge.saveFile(name, mime, bytesToBase64(bytes));
    if (String(where).startsWith('ERROR')) toast(where, true);
    else toast('Guardado en ' + where);
    return where;
  }
  downloadBlob(new Blob([bytes], { type: mime }), name);
  return name;
}
function saveFileCopy(path) {
  const f = state.files.get(path);
  if (!f) return;
  const bytes = f.kind === 'text' ? strToU8(f.text) : f.data;
  saveBytes(baseOf(path), 'application/octet-stream', bytes);
}
async function exportZip() {
  if (state.projectId) return exportProjectZip(state.projectId);
  const entries = {};
  for (const f of state.files.values()) {
    if (baseOf(f.path) === '.gitkeep') continue;
    entries[f.path] = f.kind === 'text' ? strToU8(f.text) : f.data;
  }
  saveBytes(`${state.projectName || 'proyecto'}.zip`, 'application/zip',
    zipSync(entries, { level: 6 }));
  return true;
}

// ---------- Buscar en el proyecto ----------
function runSearch() {
  const q = $('searchInput').value.trim();
  const host = $('searchResults');
  host.innerHTML = '';
  if (!q) { $('searchMeta').textContent = ''; return; }
  const lower = q.toLowerCase();
  let total = 0;
  for (const f of state.files.values()) {
    if (f.kind !== 'text') continue;
    const lines = f.text.split('\n');
    const hits = [];
    lines.forEach((line, i) => {
      if (line.toLowerCase().includes(lower)) hits.push([i + 1, line.trim()]);
    });
    if (!hits.length) continue;
    total += hits.length;
    const head = document.createElement('div');
    head.className = 'search-file';
    head.textContent = `${f.path} · ${hits.length}`;
    host.appendChild(head);
    for (const [lineNo, text] of hits.slice(0, 60)) {
      const el = document.createElement('div');
      el.className = 'search-hit';
      el.innerHTML = `${lineNo}: ${escapeHtml(text).replace(new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'ig'), m => `<b>${m}</b>`)}`;
      el.addEventListener('click', () => { showInEditor(f.path); gotoLine(lineNo); });
      host.appendChild(el);
    }
  }
  $('searchMeta').textContent = total ? `${total} resultado(s)` : 'Sin resultados';
}
function gotoLine(lineNo) {
  if (!editorView) return;
  const doc = editorView.state.doc;
  const line = doc.line(Math.max(1, Math.min(lineNo, doc.lines)));
  editorView.dispatch({ selection: { anchor: line.from }, scrollIntoView: true });
  editorView.focus();
}

// ---------- Visor PDF (PDF.js en canvas, zoom con dedos) ----------
// Geometría explícita: el contenedor de páginas tiene un ancho real
// (max(ancho visible, página más ancha + márgenes)) y cada página se
// centra dentro de ese ancho. Antes era flex con align-items:center sin
// ancho propio: con zoom, la página desbordaba por la izquierda fuera
// del área desplazable, el origen de coordenadas no coincidía con el
// cálculo de foco y el PDF se recorría a la derecha sin poder centrarse
// ni moverse. Ahora todo zoom se calcula mapeando el punto del documento
// bajo el foco (página + fracción) a la nueva escala.
const PDF_PAD_X = 14, PDF_PAD_TOP = 20, PDF_PAD_BOT = 30, PDF_GAP = 18;
const pdfViewer = {
  doc: null, scale: 1, fitScale: 1, fitWidth: true,
  rendering: false, renderQueued: null, pageCount: 0,
  pageSizes: [], // [{w,h}] a escala 1
  clampScale(s) { return Math.min(4, Math.max(0.3, s)); },
  updateZoomLabel(scale = this.scale) {
    $('zoomLabel').textContent = Math.round(scale * 100) + ' %';
  },
  // Geometría del contenido a una escala dada.
  geometry(scale = this.scale) {
    const scroll = $('pdfScroll');
    const widths = this.pageSizes.map(s => s.w * scale);
    const heights = this.pageSizes.map(s => s.h * scale);
    const maxW = Math.max(0, ...widths);
    const contentW = Math.max(scroll.clientWidth, Math.ceil(maxW) + PDF_PAD_X * 2);
    const tops = [];
    let y = PDF_PAD_TOP;
    for (const h of heights) { tops.push(y); y += h + PDF_GAP; }
    const contentH = this.pageSizes.length
      ? y - PDF_GAP + PDF_PAD_BOT : scroll.clientHeight;
    return {
      scale, widths, heights, tops, contentW, contentH,
      lefts: widths.map(w => (contentW - w) / 2),
    };
  },
  // Punto del documento bajo un foco del visor (página y fracción 0..1).
  docPointAt(focal, scale = this.scale, scrollPos = null) {
    if (!this.pageSizes.length) return null;
    const scroll = $('pdfScroll');
    const sx = scrollPos ? scrollPos.left : scroll.scrollLeft;
    const sy = scrollPos ? scrollPos.top : scroll.scrollTop;
    const g = this.geometry(scale);
    const cx = sx + focal.x, cy = sy + focal.y;
    let page = 0;
    for (let i = 0; i < g.tops.length; i++) {
      if (cy >= g.tops[i] - PDF_GAP / 2) page = i;
    }
    return {
      page,
      fx: (cx - g.lefts[page]) / g.widths[page],
      fy: (cy - g.tops[page]) / g.heights[page],
    };
  },
  // Scroll necesario para que un punto del documento quede bajo el foco.
  scrollForPoint(point, scale, focal) {
    const g = this.geometry(scale);
    const page = Math.min(point.page, g.tops.length - 1);
    return {
      left: g.lefts[page] + point.fx * g.widths[page] - focal.x,
      top: g.tops[page] + point.fy * g.heights[page] - focal.y,
    };
  },
  centerFocal() {
    const scroll = $('pdfScroll');
    return { x: scroll.clientWidth / 2, y: scroll.clientHeight / 2 };
  },
  async load(bytes, { preserve = false, restore = null } = {}) {
    const prevPoint = preserve && this.doc
      ? this.docPointAt(this.centerFocal()) : null;
    const prevScale = this.scale, prevFit = this.fitWidth;
    if (this.doc) { try { await this.doc.destroy?.(); } catch {} }
    const data = bytes.slice(); // pdf.js se queda con el buffer
    this.doc = await pdfjsLib.getDocument({
      data,
      cMapUrl: new URL('vendor/cmaps/', location.href).href,
      cMapPacked: true,
      standardFontDataUrl: new URL('vendor/standard_fonts/', location.href).href,
      wasmUrl: new URL('vendor/wasm/', location.href).href,
    }).promise;
    this.pageCount = this.doc.numPages;
    this.pageSizes = [];
    for (let i = 1; i <= this.pageCount; i++) {
      const vp = (await this.doc.getPage(i)).getViewport({ scale: 1 });
      this.pageSizes.push({ w: vp.width, h: vp.height });
    }
    $('pdfEmpty').style.display = 'none';
    if (restore) {
      this.fitWidth = !!restore.fitWidth;
      this.scale = this.clampScale(restore.scale || this.scale);
      await this.render({ scroll: {
        left: restore.scrollLeft || 0, top: restore.scrollTop || 0,
      } });
    } else if (preserve && prevPoint) {
      this.fitWidth = prevFit;
      this.scale = prevScale;
      await this.render({ point: prevPoint, focal: this.centerFocal() });
    } else {
      this.fitWidth = true;
      await this.render({ scroll: { left: 0, top: 0 } });
    }
  },
  async render(opts = {}) {
    if (!this.doc) return;
    if (this.rendering) { this.renderQueued = opts; return; }
    this.rendering = true;
    try {
      const host = $('pdfPages');
      const scroll = $('pdfScroll');
      // Punto central actual, para no perder la posición al re-renderizar
      // (cambio de tamaño de panel, ajuste de ancho, etc.).
      const keepPoint = !opts.scroll && !opts.point && this.pageSizes.length
        ? this.docPointAt(this.centerFocal()) : null;
      const availWidth = Math.max(280, scroll.clientWidth - PDF_PAD_X * 2);
      const baseW = this.pageSizes[0]?.w || 612;
      this.fitScale = availWidth / baseW;
      if (this.fitWidth) this.scale = this.fitScale;
      this.scale = this.clampScale(this.scale);
      this.updateZoomLabel();
      const g = this.geometry(this.scale);
      host.style.transform = '';
      host.style.width = g.contentW + 'px';
      host.innerHTML = '';
      const dpr = Math.min(devicePixelRatio || 1, 2);
      const jobs = [];
      for (let i = 1; i <= this.pageCount; i++) {
        const page = await this.doc.getPage(i);
        const viewport = page.getViewport({ scale: this.scale });
        const wrap = document.createElement('div');
        wrap.className = 'pdf-page';
        wrap.dataset.page = i;
        const canvas = document.createElement('canvas');
        canvas.width = Math.floor(viewport.width * dpr);
        canvas.height = Math.floor(viewport.height * dpr);
        canvas.style.width = Math.floor(viewport.width) + 'px';
        canvas.style.height = Math.floor(viewport.height) + 'px';
        wrap.appendChild(canvas);
        host.appendChild(wrap);
        jobs.push({ page, canvas, viewport, dpr });
      }
      const target = opts.scroll
        || (opts.point ? this.scrollForPoint(opts.point, this.scale, opts.focal || this.centerFocal()) : null)
        || (keepPoint ? this.scrollForPoint(keepPoint, this.scale, this.centerFocal()) : null);
      if (target) {
        scroll.scrollLeft = Math.max(0, target.left);
        scroll.scrollTop = Math.max(0, target.top);
      }
      for (const { page, canvas, viewport, dpr } of jobs) {
        const ctx = canvas.getContext('2d');
        ctx.scale(dpr, dpr);
        await page.render({ canvasContext: ctx, viewport }).promise;
      }
      this.updatePageInfo();
    } finally {
      this.rendering = false;
      if (this.renderQueued) {
        const queued = this.renderQueued;
        this.renderQueued = null;
        this.render(queued);
      }
    }
  },
  updatePageInfo() {
    if (!this.doc) { $('pdfPageInfo').textContent = 'Sin PDF'; return; }
    const scroll = $('pdfScroll');
    const g = this.geometry(this.scale);
    const mid = scroll.scrollTop + scroll.clientHeight / 3;
    let current = 1;
    g.tops.forEach((top, i) => { if (top <= mid) current = i + 1; });
    $('pdfPageInfo').textContent = `Página ${current} de ${this.pageCount}`;
  },
  // Zoom centrado en un punto del visor: el punto del documento bajo el
  // foco se queda bajo el foco.
  async zoom(factor, focal) {
    if (!this.doc) return;
    const f = focal || this.centerFocal();
    const point = this.docPointAt(f);
    const next = this.clampScale(this.scale * factor);
    this.fitWidth = Math.abs(next - this.fitScale) < 0.001;
    this.scale = next;
    await this.render({ point, focal: f });
  },
  async setScale(next, focal) { return this.zoom(next / this.scale, focal); },
  // Ajustar al ancho y centrar horizontalmente, conservando la página.
  async fit() {
    if (!this.doc) return;
    const point = this.docPointAt(this.centerFocal());
    this.fitWidth = true;
    await this.render(point
      ? { point: { ...point, fx: 0.5 }, focal: this.centerFocal() }
      : { scroll: { left: 0, top: 0 } });
    $('pdfScroll').scrollLeft = 0;
  },
};
$('pdfScroll').addEventListener('scroll', () => pdfViewer.updatePageInfo());
$('zoomIn').addEventListener('click', () => pdfViewer.zoom(1.25));
$('zoomOut').addEventListener('click', () => pdfViewer.zoom(0.8));
$('zoomFit').addEventListener('click', () => pdfViewer.fit());
let resizeTimer = null;
addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => { if (pdfViewer.doc) pdfViewer.render(); }, 250);
});

// Gestos táctiles del visor: pellizco centrado en el punto medio entre
// los dedos (transformación suave durante el gesto y re-render nítido al
// soltar), arrastre con un dedo con inercia y doble toque ajuste <-> 200 %.
(() => {
  const scroll = $('pdfScroll');
  const pages = $('pdfPages');
  const pointers = new Map();
  let pinch = null, pan = null, lastTap = null, momentumRaf = null;
  const rel = e => {
    const r = scroll.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const stopMomentum = () => {
    if (momentumRaf) cancelAnimationFrame(momentumRaf);
    momentumRaf = null;
  };
  const startMomentum = (vx, vy) => {
    stopMomentum();
    let last = performance.now();
    const step = now => {
      const dt = Math.min(50, now - last); last = now;
      scroll.scrollLeft -= vx * dt;
      scroll.scrollTop -= vy * dt;
      const decay = Math.pow(0.94, dt / 16.7);
      vx *= decay; vy *= decay;
      if (Math.abs(vx) > 0.02 || Math.abs(vy) > 0.02) momentumRaf = requestAnimationFrame(step);
      else momentumRaf = null;
    };
    momentumRaf = requestAnimationFrame(step);
  };
  scroll.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    stopMomentum();
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try { scroll.setPointerCapture(e.pointerId); } catch {}
    scroll.classList.add('gesturing');
    if (pointers.size === 2 && pdfViewer.doc) {
      const [a, b] = [...pointers.values()];
      const sr = scroll.getBoundingClientRect();
      const focal = { x: (a.x + b.x) / 2 - sr.left, y: (a.y + b.y) / 2 - sr.top };
      pinch = {
        startDist: Math.max(10, Math.hypot(a.x - b.x, a.y - b.y)),
        startScale: pdfViewer.scale,
        focalStart: focal, focalNow: focal,
        point: pdfViewer.docPointAt(focal),
        factor: 1,
      };
      pan = null;
      pages.classList.add('gesture-transform');
      // Origen en coordenadas del contenido: el punto bajo los dedos.
      pages.style.transformOrigin =
        `${scroll.scrollLeft + focal.x}px ${scroll.scrollTop + focal.y}px`;
    } else if (pointers.size === 1) {
      pan = {
        id: e.pointerId, x: e.clientX, y: e.clientY,
        scrollLeft: scroll.scrollLeft, scrollTop: scroll.scrollTop,
        moved: 0, t: performance.now(),
        lastX: e.clientX, lastY: e.clientY, lastT: performance.now(), vx: 0, vy: 0,
      };
    }
  });
  scroll.addEventListener('pointermove', e => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && pointers.size >= 2) {
      const [a, b] = [...pointers.values()];
      const sr = scroll.getBoundingClientRect();
      const dist = Math.max(10, Math.hypot(a.x - b.x, a.y - b.y));
      const target = pdfViewer.clampScale(pinch.startScale * dist / pinch.startDist);
      pinch.factor = target / pinch.startScale;
      pinch.focalNow = { x: (a.x + b.x) / 2 - sr.left, y: (a.y + b.y) / 2 - sr.top };
      const dx = pinch.focalNow.x - pinch.focalStart.x;
      const dy = pinch.focalNow.y - pinch.focalStart.y;
      pages.style.transform = `translate(${dx}px, ${dy}px) scale(${pinch.factor})`;
      pdfViewer.updateZoomLabel(target);
      e.preventDefault();
    } else if (pan && e.pointerId === pan.id) {
      const dx = e.clientX - pan.x, dy = e.clientY - pan.y;
      pan.moved = Math.max(pan.moved, Math.hypot(dx, dy));
      scroll.scrollLeft = pan.scrollLeft - dx;
      scroll.scrollTop = pan.scrollTop - dy;
      const now = performance.now(), dt = Math.max(1, now - pan.lastT);
      pan.vx = (e.clientX - pan.lastX) / dt;
      pan.vy = (e.clientY - pan.lastY) / dt;
      pan.lastX = e.clientX; pan.lastY = e.clientY; pan.lastT = now;
      if (pan.moved > 4) e.preventDefault();
    }
  });
  const endPointer = async e => {
    const wasPinch = pinch && pointers.size >= 2;
    pointers.delete(e.pointerId);
    if (wasPinch && pointers.size < 2) {
      const { factor, focalNow, point, startScale } = pinch;
      pinch = null;
      pages.style.transform = '';
      pages.style.transformOrigin = '';
      pages.classList.remove('gesture-transform');
      if (pdfViewer.doc && Math.abs(factor - 1) > 0.01) {
        pdfViewer.scale = pdfViewer.clampScale(startScale * factor);
        pdfViewer.fitWidth = Math.abs(pdfViewer.scale - pdfViewer.fitScale) < 0.001;
        await pdfViewer.render({ point, focal: focalNow });
      } else {
        pdfViewer.updateZoomLabel();
      }
      pan = null;
    } else if (pan && e.pointerId === pan.id) {
      const finished = pan;
      pan = null;
      const duration = performance.now() - finished.t;
      if (finished.moved < 10 && duration < 300 && pdfViewer.doc) {
        const tap = { t: performance.now(), x: e.clientX, y: e.clientY };
        if (lastTap && tap.t - lastTap.t < 350 &&
            Math.hypot(tap.x - lastTap.x, tap.y - lastTap.y) < 48) {
          lastTap = null;
          const focal = rel(e);
          if (pdfViewer.fitWidth || pdfViewer.scale <= pdfViewer.fitScale * 1.05) {
            await pdfViewer.setScale(Math.max(2, pdfViewer.fitScale * 2), focal);
          } else {
            await pdfViewer.fit();
          }
        } else {
          lastTap = tap;
        }
      } else if (finished.moved >= 10 && performance.now() - finished.lastT < 80 &&
                 (Math.abs(finished.vx) > 0.15 || Math.abs(finished.vy) > 0.15)) {
        startMomentum(finished.vx, finished.vy);
      }
    }
    if (!pointers.size) scroll.classList.remove('gesturing');
  };
  scroll.addEventListener('pointerup', endPointer);
  scroll.addEventListener('pointercancel', endPointer);
  scroll.addEventListener('wheel', e => {
    if (!(e.ctrlKey || e.metaKey) || !pdfViewer.doc) return;
    e.preventDefault();
    pdfViewer.zoom(e.deltaY < 0 ? 1.15 : 1 / 1.15, rel(e));
  }, { passive: false });
})();

// ---------- Compilación ----------
let runner = null, runnerInit = null, spanishFiles = null, ieeeFiles = null, lastPdf = null;

async function loadSpanish() {
  if (spanishFiles) return spanishFiles;
  const out = [];
  for (const name of ['spanish.ldf', 'romanidx.sty']) {
    if (state.files.has(name)) continue;
    const r = await fetch(`${ASSET_BASE}/texmf-local/${name}`);
    if (!r.ok) throw new Error(`No se pudo cargar ${name} (${r.status})`);
    out.push({ path: name, content: await r.text() });
  }
  spanishFiles = out;
  return out;
}
// IEEEtran no viene en texlive-extra (solo sus .bst): la clase oficial
// de CTAN (LPPL) va como overlay local, igual que babel-spanish, y solo
// se inyecta si el documento la usa.
async function loadIeee() {
  if (ieeeFiles) return ieeeFiles;
  const out = [];
  for (const name of ['IEEEtran.cls', 'IEEEtrantools.sty']) {
    if (state.files.has(name)) continue;
    const r = await fetch(`${ASSET_BASE}/texmf-local/${name}`);
    if (!r.ok) throw new Error(`No se pudo cargar ${name} (${r.status})`);
    out.push({ path: name, content: await r.text() });
  }
  ieeeFiles = out;
  return out;
}
async function ensureRunner() {
  if (runnerInit) return runnerInit;
  runnerInit = (async () => {
    const t0 = performance.now();
    setCompileStatus('Cargando motor TeX Live extra…');
    runner = new BusyTexRunner({
      busytexBasePath: BUSYTEX,
      preloadDataPackages: [`${BUSYTEX}/texlive-extra.js`],
      verbose: false,
      onDownloadProgress: p => {
        if (p && p.percent != null) setCompileStatus(`Cargando paquetes TeX… ${Math.round(p.percent)} %`);
      },
    });
    await runner.initialize(true);
    appendLog(`[motor listo en ${((performance.now() - t0) / 1000).toFixed(1)} s]`);
    return runner;
  })();
  try { return await runnerInit; }
  catch (e) { runnerInit = null; runner = null; throw e; }
}
function appendLog(t) {
  const logEl = $('log');
  logEl.textContent += t + '\n';
  logEl.scrollTop = logEl.scrollHeight;
}
function showLog(show = true) { $('logPanel').hidden = !show; }
function parseErrors(log) {
  const errors = [];
  const lines = (log || '').split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^! /.test(line) || /LaTeX Error:|Emergency stop|Fatal error/.test(line)) {
      let lineNo = null;
      for (let j = i; j < Math.min(i + 6, lines.length); j++) {
        const m = lines[j].match(/^l\.(\d+)/);
        if (m) { lineNo = Number(m[1]); break; }
      }
      errors.push({ msg: line.replace(/^! /, '').trim(), lineNo, warn: false });
    } else if (/LaTeX Warning:|Package \S+ Warning:/.test(line) && errors.length < 30) {
      errors.push({ msg: line.trim(), lineNo: null, warn: true });
    }
  }
  return errors.slice(0, 40);
}
function renderErrors(errors) {
  const host = $('errorList');
  host.innerHTML = '';
  const real = errors.filter(e => !e.warn).length;
  $('logMeta').textContent = real ? `${real} error(es)` : errors.length ? `${errors.length} aviso(s)` : '';
  for (const e of errors) {
    const el = document.createElement('div');
    el.className = 'error-item' + (e.warn ? ' warn' : '');
    el.textContent = `${e.warn ? '⚠' : '✕'} ${e.msg}${e.lineNo ? ` (línea ${e.lineNo} de ${state.mainPath})` : ''}`;
    if (e.lineNo) el.addEventListener('click', () => { showInEditor(state.mainPath); gotoLine(e.lineNo); });
    host.appendChild(el);
  }
}


// ---------- Librerías de Termux (TeX nativo) ----------
// La base incluida siempre está; lo que el usuario instale/configure en
// Termux (texlive-installer, tlmgr, ~/texmf, fuentes, config.toml) se
// detecta solo vía /api/tex y se usa al compilar en modo nativo/auto.
let texStatusCache = null, texStatusAt = 0;
async function fetchTexStatus(force = false) {
  if (!force && texStatusCache && Date.now() - texStatusAt < 30000) return texStatusCache;
  try {
    const r = await fetch('/api/tex', { cache: 'no-store' });
    if (!r.ok) return null;
    texStatusCache = await r.json();
    texStatusAt = Date.now();
    return texStatusCache;
  } catch { return null; }
}
async function shouldUseNative(engineName) {
  if (state.texSource === 'incluido') return false;
  const st = await fetchTexStatus();
  const has = !!(st && st.nativo && st.nativo.disponible
    && (st.nativo.motores || []).some(m => m.nombre === engineName));
  if (state.texSource === 'nativo' && !has) {
    throw new Error(`${engineName} nativo no está en Termux. Instálalo con: pkg install texlive-installer && termux-install-tl — o cambia Ajustes → Librerías LaTeX a Automático/Incluidas.`);
  }
  // La configuración de Termux (~/.config/LaTermuX/config.toml) manda
  // si el usuario no tocó el ajuste de la interfaz (auto).
  if (state.texSource === 'auto' && st && st.config && st.config.motor === 'incluido') return false;
  return has;
}
function base64ToBytes(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
async function compileNativeRequest(engineName) {
  const files = [];
  for (const f of state.files.values()) {
    if (baseOf(f.path) === '.gitkeep') continue;
    files.push(f.kind === 'text'
      ? { path: f.path, text: f.text }
      : { path: f.path, base64: bytesToBase64(f.data) });
  }
  const r = await fetch('/api/compile', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      engine: engineName, mainPath: state.mainPath,
      shellEscape: !!state.shellEscape, files,
    }),
  });
  if (!r.ok) throw new Error(`Servidor LaTermuX respondió ${r.status}`);
  const data = await r.json();
  return {
    success: !!data.success, exitCode: data.exitCode ?? 1,
    log: data.log || '', pdf: data.pdfBase64 ? base64ToBytes(data.pdfBase64) : null,
  };
}
async function openTermuxLibs() {
  openSheet('Librerías de Termux', body => {
    const note = document.createElement('div');
    note.className = 'sheet-note';
    note.textContent = 'Detectando librerías en Termux…';
    body.appendChild(note);
    fetchTexStatus(true).then(st => {
      if (!st) {
        note.textContent = 'No pude consultar el servidor local de LaTermuX (/api/tex). Abre la app con el comando LaTermuX en Termux.';
        return;
      }
      const n = st.nativo || {};
      const libs = n.libreriasUsuario || [];
      const pkgs = n.paquetesTlmgr || [];
      const motores = (n.motores || []).map(m => `${m.nombre} — ${m.version || m.ruta}`).join('\n') || 'No detectado';
      const texmf = (n.texmf || []).map(t => `${t.nombre}: ${t.ruta}${t.existe ? '' : ' (no existe todavía)'}`).join('\n');
      note.innerHTML = '';
      const pre = document.createElement('pre');
      pre.style.whiteSpace = 'pre-wrap';
      pre.style.fontSize = '12px';
      pre.textContent =
        `BASE INCLUIDA EN LA APP\n${st.incluido.disponible ? '✓' : '✕'} ${st.incluido.motor}\nOverlays: ${(st.incluido.overlays || []).join(', ')}\n\n`
        + `TEX NATIVO DE TERMUX\n${n.disponible ? '✓' : '✕'} ${motores}\n${texmf}\n\n`
        + `PAQUETES TLMGR INSTALADOS: ${pkgs.length}\n${pkgs.slice(0, 120).join(', ')}${pkgs.length > 120 ? '…' : ''}\n\n`
        + `TUS LIBRERÍAS (~/texmf, texmf-local, rutas extra): ${libs.length}\n`
        + (libs.slice(0, 120).map(l => `${l.nombre}.${l.tipo} [${l.origen}]`).join('\n') || 'Ninguna todavía')
        + `\n\nFUENTES DETECTADAS: ${(n.fuentes || []).length}\n`
        + `CONFIG: motor=${st.config.motor}, shell_escape=${st.config.shellEscape}, archivo=${st.config.ruta || '(sin archivo)'}\n\n`
        + 'Todo lo que instales con tlmgr o copies a ~/texmf/tex/latex/ aparece aquí solo, sin registrar nada. '
        + 'Elige la fuente en Ajustes → Librerías LaTeX. Configuración: LaTermuX config --crear';
      note.appendChild(pre);
    });
    sheetActions(body, [{ label: 'Cerrar', primary: true, action: closeSheet }]);
  });
}

async function compile() {
  if (state.view === 'home') enterEditor();
  if (!state.projectId) { toast('Crea o abre un proyecto primero', true); goHome(); return { success: false, error: 'sin proyecto' }; }
  // Sincronizar editor activo
  if (editorView && state.activePath && state.files.get(state.activePath)?.kind === 'text') {
    state.files.get(state.activePath).text = editorView.state.doc.toString();
  }
  const main = state.files.get(state.mainPath);
  if (!main || main.kind !== 'text') {
    toast('El archivo principal no es un .tex válido', true);
    return { success: false, error: 'main no válido' };
  }
  const btn = $('compileBtn');
  btn.disabled = true;
  btn.classList.add('compiling');
  $('compileProgress').hidden = false;
  $('log').textContent = '';
  renderErrors([]);
  const engineName = state.engine;
  try {
    const useNative = await shouldUseNative(engineName);
    let result;
    const t0 = performance.now();
    if (useNative) {
      setCompileStatus(`Compilando con ${engineName} nativo de Termux…`);
      result = await compileNativeRequest(engineName);
    } else {
    await ensureRunner();
    let tex = main.text;
    if (engineName !== 'pdflatex') {
      tex = tex.replace(/\\usepackage(\[[^\]]*\])?\{(inputenc|fontenc)\}\n?/g, '');
    }
    const allText = [...state.files.values()].filter(f => f.kind === 'text').map(f => f.text).join('\n');
    const useBiber = /\\usepackage(\[[^\]]*\])?\{biblatex\}|\\addbibresource/.test(allText);
    const useBibtex = !useBiber && /\\bibliography\{/.test(allText);
    const additionalFiles = [...await loadSpanish()];
    if (/\\documentclass(\[[^\]]*\])?\{IEEEtran\}/.test(allText)) {
      additionalFiles.push(...await loadIeee());
    }
    for (const f of state.files.values()) {
      if (f.path === state.mainPath || baseOf(f.path) === '.gitkeep') continue;
      additionalFiles.push({ path: f.path, content: f.kind === 'text' ? f.text : f.data });
    }
    setCompileStatus(`Compilando con ${engineName} incluido…`);
    const Tool = { pdflatex: PdfLatex, xelatex: XeLatex, lualatex: LuaLatex }[engineName];
    result = await new Tool(runner).compile({
      input: tex,
      mainTexPath: state.mainPath,
      additionalFiles,
      bibtex: useBibtex,
      biber: useBiber,
      rerun: true,
      verbose: 'info',
    });
    }
    const secs = ((performance.now() - t0) / 1000).toFixed(1);
    appendLog(result.log || '(sin log)');
    const errors = parseErrors(result.log);
    renderErrors(errors);
    if (result.success && result.pdf && result.pdf.length) {
      lastPdf = result.pdf;
      for (const id of ['savePdfBtn', 'openPdfBtn', 'sharePdfBtn']) $(id).disabled = false;
      setCompileStatus(`PDF listo ✓ ${fmtSize(result.pdf.length)} en ${secs} s`, 'ok');
      if (state.layout === 'editor') setLayout('split');
      if (isMobile()) setMobileView('pdf');
      renderStats();
      await pdfViewer.load(result.pdf, { preserve: true });
      snapshotCurrentSession();
      await saveProject();
      return { success: true, pdfBytes: result.pdf.length, seconds: Number(secs), pages: pdfViewer.pageCount };
    }
    setCompileStatus(`Error de compilación (código ${result.exitCode})`, 'err');
    showLog(true);
    if (isMobile()) setMobileView('editor');
    return { success: false, exitCode: result.exitCode, errors, logTail: (result.log || '').slice(-2000) };
  } catch (e) {
    appendLog('EXCEPCIÓN: ' + (e && e.stack || e));
    setCompileStatus('Error: ' + (e && e.message || e), 'err');
    showLog(true);
    return { success: false, error: String(e && e.message || e) };
  } finally {
    btn.disabled = false;
    btn.classList.remove('compiling');
    $('compileProgress').hidden = true;
  }
}
$('compileBtn').addEventListener('click', compile);
$('savePdfBtn').addEventListener('click', () => {
  if (lastPdf) saveBytes(`${state.projectName}.pdf`, 'application/pdf', lastPdf);
});
$('openPdfBtn').addEventListener('click', () => {
  if (!lastPdf) return;
  if (window.AndroidBridge) AndroidBridge.openPdf(`${state.projectName}.pdf`, bytesToBase64(lastPdf));
  else downloadBlob(new Blob([lastPdf], { type: 'application/pdf' }), `${state.projectName}.pdf`);
});
$('sharePdfBtn').addEventListener('click', () => {
  if (!lastPdf) return;
  if (window.AndroidBridge) AndroidBridge.sharePdf(`${state.projectName}.pdf`, bytesToBase64(lastPdf));
  else saveBytes(`${state.projectName}.pdf`, 'application/pdf', lastPdf);
});
$('clearLogBtn').addEventListener('click', () => { $('log').textContent = ''; renderErrors([]); });
$('closeLogBtn').addEventListener('click', () => showLog(false));

// ---------- Hoja modal genérica (herramientas, temas, plantillas) ----------
let sheetCleanup = null;
function openSheet(title, build) {
  closeSheet();
  $('sheetTitle').textContent = title;
  const body = $('sheetBody');
  body.innerHTML = '';
  $('sheetBackdrop').hidden = false;
  sheetCleanup = build(body) || null;
  const first = body.querySelector('input,select,button');
  if (first && innerWidth > 699) first.focus();
}
function closeSheet() {
  $('sheetBackdrop').hidden = true;
  if (sheetCleanup) { try { sheetCleanup(); } catch {} sheetCleanup = null; }
}
$('sheetClose').addEventListener('click', closeSheet);
$('sheetBackdrop').addEventListener('click', e => { if (e.target === $('sheetBackdrop')) closeSheet(); });
function sheetActions(body, buttons) {
  const row = document.createElement('div');
  row.className = 'sheet-actions';
  for (const b of buttons) {
    const btn = document.createElement('button');
    btn.textContent = b.label;
    if (b.primary) btn.className = 'compile-btn';
    btn.addEventListener('click', b.action);
    row.appendChild(btn);
  }
  body.appendChild(row);
  return row;
}
function choiceSheet(title, note, choices) {
  // choices: [{label, hint, value}] -> Promise<value|null>
  return new Promise(resolve => {
    openSheet(title, body => {
      if (note) {
        const p = document.createElement('p');
        p.className = 'sheet-note';
        p.textContent = note;
        body.appendChild(p);
      }
      const list = document.createElement('div');
      list.className = 'choice-list';
      for (const c of choices) {
        const btn = document.createElement('button');
        btn.className = 'choice-item';
        btn.innerHTML = `${c.thumb ? `<img class="choice-thumb" src="${c.thumb}" alt="">` : ''}<span>${escapeHtml(c.label)}</span>${c.hint ? `<small>${escapeHtml(c.hint)}</small>` : ''}`;
        btn.addEventListener('click', () => { closeSheet(); resolve(c.value); });
        list.appendChild(btn);
      }
      body.appendChild(list);
      sheetActions(body, [{ label: 'Cancelar', action: () => { closeSheet(); resolve(null); } }]);
    });
  });
}

// ---------- Insertar en el editor ----------
function ensureEditor() {
  const f = state.files.get(state.activePath);
  if (!editorView || !f || f.kind !== 'text') {
    toast('Abre un archivo de texto para insertar', true);
    return false;
  }
  return true;
}
// Inserta texto en el cursor; si contiene «|», el cursor queda ahí;
// si contiene «§texto§», ese texto queda seleccionado.
function insertSnippet(text) {
  if (!ensureEditor()) return false;
  if (state.editorMode === 'visual') setEditorMode('codigo');
  const sel = editorView.state.selection.main;
  let insert = text;
  let cursorOffset = null, selectRange = null;
  const selMatch = insert.match(/§([^§]*)§/);
  if (selMatch) {
    const start = insert.indexOf('§');
    insert = insert.replace(/§([^§]*)§/, '$1');
    selectRange = [start, start + selMatch[1].length];
  } else if (insert.includes('|')) {
    cursorOffset = insert.indexOf('|');
    insert = insert.replace('|', '');
  }
  const from = sel.from;
  const anchor = selectRange ? from + selectRange[0]
    : cursorOffset != null ? from + cursorOffset : from + insert.length;
  const head = selectRange ? from + selectRange[1] : anchor;
  editorView.dispatch({
    changes: { from: sel.from, to: sel.to, insert },
    selection: { anchor, head },
    scrollIntoView: true,
  });
  editorView.focus();
  if (isMobile()) setMobileView('editor');
  return true;
}
const selectedText = () => {
  if (!editorView) return '';
  const sel = editorView.state.selection.main;
  return editorView.state.sliceDoc(sel.from, sel.to);
};
function wrapSelection(before, after, placeholder = 'texto') {
  const sel = selectedText();
  insertSnippet(sel ? before + sel + after : `${before}§${placeholder}§${after}`);
}

function gridPickerSheet(title, note, make) {
  // Selector visual filas × columnas (hasta 8×8) + inserción.
  openSheet(title, body => {
    const p = document.createElement('p');
    p.className = 'sheet-note';
    p.textContent = note;
    body.appendChild(p);
    const label = document.createElement('div');
    label.style.cssText = 'font-weight:700;color:var(--text-bright);margin-bottom:6px';
    label.textContent = '3 filas × 3 columnas';
    body.appendChild(label);
    const grid = document.createElement('div');
    grid.className = 'grid-picker';
    grid.style.gridTemplateColumns = 'repeat(8,34px)';
    let rows = 3, cols = 3;
    const paint = () => {
      [...grid.children].forEach((cell, i) => {
        const r = Math.floor(i / 8) + 1, c = (i % 8) + 1;
        cell.classList.toggle('on', r <= rows && c <= cols);
      });
      label.textContent = `${rows} filas × ${cols} columnas`;
    };
    for (let r = 1; r <= 8; r++) {
      for (let c = 1; c <= 8; c++) {
        const cell = document.createElement('button');
        cell.title = `${r} × ${c}`;
        cell.addEventListener('pointerenter', () => { rows = r; cols = c; paint(); });
        cell.addEventListener('click', () => { rows = r; cols = c; paint(); });
        grid.appendChild(cell);
      }
    }
    body.appendChild(grid);
    paint();
    sheetActions(body, [
      { label: 'Cancelar', action: closeSheet },
      { label: 'Insertar', primary: true, action: () => { closeSheet(); insertSnippet(make(rows, cols)); } },
    ]);
  });
}
function makeTable(rows, cols) {
  const head = Array.from({ length: cols }, (_, i) => `Columna ${i + 1}`).join(' & ');
  const bodyRows = Array.from({ length: Math.max(0, rows - 1) }, () =>
    Array.from({ length: cols }, () => '§dato§').join(' & ') + ' \\\\').join('\n');
  return `\\begin{table}[h]
\\centering
\\begin{tabular}{${'l'.repeat(cols)}}
\\toprule
${head} \\\\
\\midrule
${bodyRows}
\\bottomrule
\\end{tabular}
\\caption{§Título de la tabla§}
\\label{tab:etiqueta}
\\end{table}
`;
}
function makeMatrix(rows, cols) {
  const body = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => '0').join(' & ')).join(' \\\\\n');
  return `$\\begin{pmatrix}\n${body}\n\\end{pmatrix}$`;
}
async function insertFigure() {
  const images = [...state.files.keys()].filter(p =>
    ['png','jpg','jpeg','gif','pdf','eps','svg','webp','bmp'].includes(extOf(p)));
  if (!images.length) {
    const go = await modalPrompt({
      title: 'Sin imágenes en el proyecto',
      text: 'Importa primero una imagen desde el dispositivo y vuelve a intentarlo.',
      okLabel: 'Abrir archivos', input: false,
    });
    if (go) pickFiles();
    return;
  }
  const chosen = await choiceSheet('Insertar figura', 'Elige una imagen del proyecto:',
    images.map(p => ({ label: p, hint: fmtSize(state.files.get(p).data?.length || 0), value: p,
      thumb: isImagePath(p) ? thumbUrl(p, state.files.get(p).data) : null })));
  if (!chosen) return;
  insertSnippet(`\\begin{figure}[h]
\\centering
\\includegraphics[width=0.8\\textwidth]{${chosen}}
\\caption{§Descripción de la figura§}
\\label{fig:etiqueta}
\\end{figure}
`);
}
function projectLabels() {
  const labels = new Set();
  for (const f of state.files.values()) {
    if (f.kind !== 'text') continue;
    for (const m of f.text.matchAll(/\\label\{([^}]+)\}/g)) labels.add(m[1]);
  }
  return [...labels].sort();
}
function projectCiteKeys() {
  const keys = new Set();
  for (const f of state.files.values()) {
    if (f.kind !== 'text' || !f.path.endsWith('.bib')) continue;
    for (const m of f.text.matchAll(/@\w+\s*\{\s*([^,\s]+)/g)) keys.add(m[1]);
  }
  return [...keys].sort();
}
async function insertCite() {
  const keys = projectCiteKeys();
  if (!keys.length) { toast('No hay claves en los archivos .bib del proyecto', true); return; }
  const chosen = await choiceSheet('Insertar cita', 'Claves de tu bibliografía:',
    keys.map(k => ({ label: k, value: k })));
  if (chosen) insertSnippet(`\\cite{${chosen}}`);
}
async function insertRef() {
  const labels = projectLabels();
  if (!labels.length) { toast('No hay etiquetas \\label en el proyecto todavía', true); return; }
  const chosen = await choiceSheet('Insertar referencia', 'Etiquetas del proyecto:',
    labels.map(l => ({ label: l, value: l })));
  if (chosen) insertSnippet(`\\ref{${chosen}}`);
}

const INSERT_TOOLS = [
  { id: 'seccion', label: 'Sección', icon: '<path d="M5 5v14M19 5v14M5 12h14"/>',
    run: () => insertSnippet('\\section{§Título§}\n') },
  { id: 'subseccion', label: 'Subsección', icon: '<path d="M6 6v12M18 6v12M6 12h12"/>',
    run: () => insertSnippet('\\subsection{§Título§}\n') },
  { id: 'subsubseccion', label: 'Subsubsección', icon: '<path d="M7 7v10M17 7v10M7 12h10"/>',
    run: () => insertSnippet('\\subsubsection{§Título§}\n') },
  { id: 'titulo', label: 'Título del documento', icon: '<path d="M5 6V4h14v2M12 4v16M9 20h6"/>',
    run: () => insertSnippet('\\title{§Título del documento§}\n') },
  { id: 'subrayado', label: 'Subrayado', icon: '<path d="M6 4v7a6 6 0 0 0 12 0V4M5 21h14"/>',
    run: () => wrapSelection('\\underline{', '}') },
  { id: 'etiqueta', label: 'Etiqueta \\label', icon: '<path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9z"/><circle cx="7.5" cy="7.5" r="1.6"/>',
    run: () => insertSnippet('\\label{§sec:etiqueta§}') },
  { id: 'centrado', label: 'Centrado', icon: '<path d="M4 6h16M8 12h8M6 18h12"/>',
    run: () => insertSnippet('\\begin{center}\n§Texto centrado§\n\\end{center}\n') },
  { id: 'negrita', label: 'Negrita', icon: '<path d="M7 4h7a4 4 0 0 1 0 8H7zM7 12h8a4 4 0 0 1 0 8H7z"/>',
    run: () => wrapSelection('\\textbf{', '}') },
  { id: 'cursiva', label: 'Cursiva', icon: '<path d="M14 4h5M5 20h5M15 4 9 20"/>',
    run: () => wrapSelection('\\textit{', '}') },
  { id: 'lista', label: 'Lista', icon: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1" fill="currentColor"/><circle cx="4.5" cy="12" r="1" fill="currentColor"/><circle cx="4.5" cy="18" r="1" fill="currentColor"/>',
    run: () => insertSnippet('\\begin{itemize}\n  \\item §Primer elemento§\n  \\item Segundo elemento\n\\end{itemize}\n') },
  { id: 'numerada', label: 'Lista numerada', icon: '<path d="M10 6h10M10 12h10M10 18h10M4 6h1v4M4 10h2M6 18H4c0-1 2-1.5 2-3"/>',
    run: () => insertSnippet('\\begin{enumerate}\n  \\item §Primer elemento§\n  \\item Segundo elemento\n\\end{enumerate}\n') },
  { id: 'ecuacion', label: 'Ecuación', icon: '<path d="M18 5H7l6 7-6 7h11"/>',
    run: () => insertSnippet('\\begin{equation}\n  §E = mc^2§\n  \\label{eq:etiqueta}\n\\end{equation}\n') },
  { id: 'fraccion', label: 'Fracción', icon: '<path d="M5 12h14M9 6h6M9 18h6"/>',
    run: () => insertSnippet('$\\frac{§a§}{b}$') },
  { id: 'ecuaciones', label: 'Ecuaciones…', icon: '<path d="M18 5H7l6 7-6 7h11M4 19h4"/>',
    run: () => openEquationEditor() },
  { id: 'tabla', label: 'Tabla…', icon: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M3 15h18M9 4v16M15 4v16"/>',
    run: () => gridPickerSheet('Insertar tabla', 'Pasa el dedo o el cursor para elegir el tamaño y pulsa Insertar.', makeTable) },
  { id: 'matriz', label: 'Matriz…', icon: '<path d="M8 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h3M16 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M9 9h.01M15 9h.01M9 15h.01M15 15h.01"/>',
    run: () => gridPickerSheet('Insertar matriz', 'Elige filas y columnas de la matriz (pmatrix).', makeMatrix) },
  { id: 'figura', label: 'Figura…', icon: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m4 18 5-5 3 3 4-4 4 4"/>',
    run: insertFigure },
  { id: 'cita', label: 'Cita \\cite…', icon: '<path d="M5 17c0-5 2-9 7-11M13 17c0-5 2-9 6-11M4 13h5v7H4zM13 13h5v7h-5z"/>',
    run: insertCite },
  { id: 'ref', label: 'Referencia \\ref…', icon: '<path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 1 0-6-6l-1.5 1.5M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 1 0 6 6L12.5 17.5"/>',
    run: insertRef },
  { id: 'enlace', label: 'Enlace', icon: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18"/>',
    run: () => insertSnippet('\\href{https://§ejemplo.com§}{texto del enlace}') },
  { id: 'nota', label: 'Nota al pie', icon: '<path d="M6 3h12v18H6zM9 17h6M12 14v6"/>',
    run: () => insertSnippet('\\footnote{§Texto de la nota§}') },
  { id: 'caja', label: 'Caja tcolorbox', icon: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18"/>',
    run: () => insertSnippet('\\begin{tcolorbox}[colback=blue!5,colframe=blue!60!black,title=§Título§]\nContenido de la caja.\n\\end{tcolorbox}\n') },
  { id: 'codigo', label: 'Código listings', icon: '<path d="m8 7-5 5 5 5M16 7l5 5-5 5"/>',
    run: () => insertSnippet('\\begin{lstlisting}[language=Python]\n§# tu código aquí§\n\\end{lstlisting}\n') },
  { id: 'tikz', label: 'Figura TikZ', icon: '<path d="M4 20 20 4M4 20h16M4 20V4"/>',
    run: () => insertSnippet('\\begin{center}\n\\begin{tikzpicture}\n  \\draw[->] (0,0) -- (3,0) node[right]{$x$};\n  \\draw[->] (0,0) -- (0,2) node[above]{$y$};\n  \\draw[thick,blue] (0,0) -- (2.5,1.8);\n\\end{tikzpicture}\n\\end{center}\n') },
];

const DOC_TOOLS = [
  { id: 'esquema', label: 'Esquema', icon: '<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="4" cy="6" r="1" fill="currentColor"/><circle cx="4" cy="12" r="1" fill="currentColor"/><circle cx="4" cy="18" r="1" fill="currentColor"/>',
    run: () => { showSideView('outline'); renderOutline(); if (isMobile()) setMobileView('herramientas'); } },
  { id: 'ir-linea', label: 'Ir a línea…', icon: '<path d="M12 3v18M7 8l5-5 5 5M7 16l5 5 5-5"/>',
    run: async () => {
      const v = await modalPrompt({ title: 'Ir a línea', text: 'Número de línea del archivo activo:', value: '1', okLabel: 'Ir' });
      const n = parseInt(v, 10);
      if (n > 0) { if (isMobile()) setMobileView('editor'); gotoLine(n); }
    } },
  { id: 'comentar', label: 'Comentar %', icon: '<path d="M19 5 5 19"/><circle cx="7.5" cy="7.5" r="2.5"/><circle cx="16.5" cy="16.5" r="2.5"/>',
    run: () => { if (ensureEditor()) { toggleComment(editorView); editorView.focus(); } } },
  { id: 'duplicar', label: 'Duplicar línea', icon: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
    run: () => { if (ensureEditor()) { copyLineDown(editorView); editorView.focus(); } } },
  { id: 'formatear', label: 'Formatear sangría', icon: '<path d="M4 6h16M8 12h12M8 18h12M4 12l2 2-2 2"/>',
    run: formatIndent },
  { id: 'contar', label: 'Contar palabras', icon: '<path d="M5 4h14v16H5zM9 9h6M9 13h6M9 17h4"/>',
    run: () => { renderStats(); toast(statsText()); } },
];


// ---------- Barra de formato estilo Overleaf ----------
// Orden visual: deshacer/rehacer | estilo | B I U | tabla, Ω |
// enlace, comentario, etiqueta, cita, referencia, imagen, listas |
// (derecha) Código/Visual y buscar. Reemplaza a la barra rápida v0.5.
const toolRun = id => () => INSERT_TOOLS.find(t => t.id === id)?.run();
const FORMAT_ACTIONS = [
  { id: 'deshacer', label: 'Deshacer', title: 'Deshacer (Ctrl+Z)',
    icon: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
    run: () => { if (ensureEditor()) { setEditorMode('codigo'); undo(editorView); editorView.focus(); } } },
  { id: 'rehacer', label: 'Rehacer', title: 'Rehacer (Ctrl+Y)',
    icon: '<path d="m15 14 5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/>',
    run: () => { if (ensureEditor()) { setEditorMode('codigo'); redo(editorView); editorView.focus(); } } },
  'sep', 'estilo', 'sep',
  { id: 'negrita', label: 'Negrita', title: 'Negrita \\textbf (Ctrl+B)', glyph: 'B', glyphStyle: 'font-weight:800', tool: 'negrita' },
  { id: 'cursiva', label: 'Cursiva', title: 'Cursiva \\textit (Ctrl+I)', glyph: 'I', glyphStyle: 'font-style:italic', tool: 'cursiva' },
  { id: 'subrayado', label: 'Subrayar', title: 'Subrayado \\underline (Ctrl+U)', glyph: 'U', glyphStyle: 'text-decoration:underline', tool: 'subrayado' },
  'sep',
  { id: 'tabla', label: 'Tabla', title: 'Insertar tabla', tool: 'tabla' },
  { id: 'simbolos', label: 'Símbolos', title: 'Símbolos y editor visual de ecuaciones (Ω)', glyph: 'Ω',
    run: () => openEquationEditor() },
  'sep',
  { id: 'enlace', label: 'Enlace', title: 'Insertar enlace \\href', tool: 'enlace' },
  { id: 'comentario', label: 'Comentar', title: 'Comentar / descomentar (Ctrl+/)',
    icon: '<path d="M21 12a8 8 0 0 1-8 8H4l2-3a8 8 0 1 1 15-5z"/><path d="M8.5 11h7M8.5 14.5h4"/>',
    run: () => { if (ensureEditor()) { setEditorMode('codigo'); toggleComment(editorView); editorView.focus(); } } },
  { id: 'etiqueta', label: 'Etiqueta', title: 'Insertar etiqueta \\label', tool: 'etiqueta' },
  { id: 'cita', label: 'Cita', title: 'Insertar cita \\cite', tool: 'cita' },
  { id: 'ref', label: 'Ref', title: 'Insertar referencia \\ref', tool: 'ref' },
  { id: 'figura', label: 'Imagen', title: 'Insertar imagen del proyecto', tool: 'figura' },
  { id: 'lista', label: 'Viñetas', title: 'Lista con viñetas', tool: 'lista' },
  { id: 'numerada', label: 'Numerada', title: 'Lista numerada', tool: 'numerada' },
];
function buildFormatBar() {
  const bar = $('formatBar');
  if (!bar) return;
  bar.innerHTML = '';
  for (const action of FORMAT_ACTIONS) {
    if (action === 'sep') {
      const sep = document.createElement('span');
      sep.className = 'qb-sep';
      bar.appendChild(sep);
      continue;
    }
    if (action === 'estilo') {
      const sel = document.createElement('select');
      sel.id = 'styleSelect';
      sel.title = 'Estilo de párrafo: título, sección…';
      sel.setAttribute('aria-label', 'Estilo de párrafo');
      sel.innerHTML = [
        ['texto', 'Texto'], ['titulo', 'Título'], ['seccion', 'Sección'],
        ['subseccion', 'Subsección'], ['subsubseccion', 'Subsubsección'],
      ].map(([v, l]) => `<option value="${v}">${l}</option>`).join('');
      sel.addEventListener('change', () => {
        const v = sel.value;
        sel.value = 'texto';
        if (v !== 'texto') toolRun(v)();
      });
      bar.appendChild(sel);
      continue;
    }
    const tool = action.tool ? INSERT_TOOLS.find(t => t.id === action.tool) : null;
    const btn = document.createElement('button');
    btn.dataset.format = action.id;
    btn.title = action.title || action.label;
    btn.setAttribute('aria-label', action.title || action.label);
    btn.innerHTML = (action.glyph
      ? `<span class="fmt-glyph" style="${action.glyphStyle || ''}">${action.glyph}</span>`
      : `<svg viewBox="0 0 24 24">${action.icon || tool?.icon || ''}</svg>`)
      + `<span>${escapeHtml(action.label)}</span>`;
    btn.addEventListener('click', () => (action.run || tool?.run)?.());
    bar.appendChild(btn);
  }
  const spacer = document.createElement('span');
  spacer.className = 'fmt-spacer';
  bar.appendChild(spacer);
  const modeSwitch = document.createElement('div');
  modeSwitch.className = 'mode-switch';
  modeSwitch.setAttribute('role', 'group');
  modeSwitch.setAttribute('aria-label', 'Modo del editor');
  modeSwitch.innerHTML = `
    <button data-mode="codigo" title="Editar el código LaTeX">Código</button>
    <button data-mode="visual" title="Vista formateada de lectura: toca un bloque para ir a su código">Visual</button>`;
  modeSwitch.querySelectorAll('[data-mode]').forEach(b =>
    b.addEventListener('click', () => setEditorMode(b.dataset.mode)));
  bar.appendChild(modeSwitch);
  const search = document.createElement('button');
  search.dataset.format = 'buscar';
  search.title = 'Buscar y reemplazar en el archivo (Ctrl+F)';
  search.setAttribute('aria-label', search.title);
  search.innerHTML = '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg><span>Buscar</span>';
  search.addEventListener('click', () => {
    if (ensureEditor()) { setEditorMode('codigo'); openSearchPanel(editorView); editorView.focus(); }
  });
  bar.appendChild(search);
  paintModeSwitch();
}
function paintModeSwitch() {
  document.querySelectorAll('#formatBar [data-mode]').forEach(b =>
    b.classList.toggle('active', b.dataset.mode === state.editorMode));
}
function updateFormatBarState(edState) {
  const bar = $('formatBar');
  if (!bar || !edState) return;
  const pos = edState.selection.main.head;
  const before = edState.sliceDoc(Math.max(0, pos - 240), pos);
  const active = {
    negrita: /\\textbf\{[^}]*$/.test(before),
    cursiva: /\\textit\{[^}]*$/.test(before),
    subrayado: /\\underline\{[^}]*$/.test(before),
  };
  for (const [id, on] of Object.entries(active)) {
    bar.querySelector(`[data-format="${id}"]`)?.classList.toggle('active', on);
  }
}

// ---------- Modo Código / Visual ----------
// Visual es una vista de lectura formateada y honesta: no es un editor
// WYSIWYG. Tocar un bloque lleva al código en su línea; el documento
// nunca se reescribe desde esta vista, así no se puede romper.
function setEditorMode(mode) {
  state.editorMode = mode === 'visual' ? 'visual' : 'codigo';
  applyEditorMode();
  if (isMobile() && state.view === 'editor') setMobileView('editor');
}
function applyEditorMode() {
  paintModeSwitch();
  const f = state.files.get(state.activePath);
  const visual = state.editorMode === 'visual' && f?.kind === 'text';
  $('visualView').hidden = !visual;
  if (f?.kind === 'text') {
    $('binaryPreview').hidden = true;
    $('editorHost').style.display = visual ? 'none' : '';
  }
  if (visual) renderVisual();
  else if (editorView) setTimeout(() => editorView.requestMeasure(), 40);
}
const VISUAL_ENVS = ['abstract', 'itemize', 'enumerate', 'equation', 'equation*',
  'align', 'align*', 'displaymath', 'table', 'table*', 'figure', 'figure*',
  'tcolorbox', 'lstlisting', 'verbatim', 'center', 'quote', 'IEEEkeywords'];
function visualInline(text) {
  // Matemáticas primero (marcadores), luego formato simple.
  const maths = [];
  let s = String(text)
    .replace(/\\begin\{tikzpicture\}[\s\S]*?\\end\{tikzpicture\}/g, '[Figura TikZ — toca para ver el código]')
    .replace(/\$\$([\s\S]+?)\$\$/g, (_, m) => `\u0001${maths.push(m) - 1}\u0002`)
    .replace(/\$([^$\n]+)\$/g, (_, m) => `\u0001${maths.push(m) - 1}\u0002`)
    .replace(/\\\(([\s\S]+?)\\\)/g, (_, m) => `\u0001${maths.push(m) - 1}\u0002`);
  s = escapeHtml(s);
  const arg = (cmd, open, close) => {
    s = s.replace(new RegExp('\\\\' + cmd + '\\{([^{}]*)\\}', 'g'), open + '$1' + close);
  };
  arg('textbf', '<b>', '</b>');
  arg('textit', '<i>', '</i>');
  arg('emph', '<i>', '</i>');
  arg('underline', '<u>', '</u>');
  arg('texttt', '<code>', '</code>');
  arg('textsc', '<span style="font-variant:small-caps">', '</span>');
  arg('footnote', ' <small>(', ')</small>');
  s = s.replace(/\\href\{[^{}]*\}\{([^{}]*)\}/g, '<span class="visual-cite">$1</span>');
  s = s.replace(/\\cite\{([^{}]*)\}/g, '<span class="visual-cite">[$1]</span>');
  s = s.replace(/\\(?:eqref|ref|pageref)\{([^{}]*)\}/g, '<span class="visual-cite">§$1</span>');
  s = s.replace(/\\label\{[^{}]*\}/g, '');
  s = s.replace(/\\\\(?:\[[^\]]*\])?/g, '<br>');
  s = s.replace(/\\LaTeX\{\}/g, 'LaTeX').replace(/\\TeX\{\}/g, 'TeX');
  s = s.replace(/\\([%&#$_])/g, '$1').replace(/~/g, ' ');
  s = s.replace(/\\[a-zA-Z]+\*?(?:\[[^\]]*\])?(?:\{([^{}]*)\})?/g, '$1');
  s = s.replace(/[{}]/g, '');
  s = s.replace(/\u0001(\d+)\u0002/g, (_, i) => {
    try { return katex.renderToString(maths[Number(i)], { throwOnError: true }); }
    catch { return escapeHtml('$' + maths[Number(i)] + '$'); }
  });
  return s.trim();
}
function visualBlocks(src) {
  const lines = src.split('\n');
  const blocks = [];
  const beginIdx = lines.findIndex(l => /\\begin\{document\}/.test(l));
  const head = beginIdx >= 0 ? lines.slice(0, beginIdx).join('\n') : '';
  const braced = cmd => {
    const at = head.indexOf('\\' + cmd + '{');
    if (at < 0) return null;
    let depth = 0;
    for (let j = at + cmd.length + 1; j < head.length; j++) {
      if (head[j] === '{') depth++;
      else if (head[j] === '}' && --depth === 0) {
        return head.slice(at + cmd.length + 2, j);
      }
    }
    return null;
  };
  const titleText = braced('title');
  const authorText = braced('author');
  if (titleText) blocks.push({ kind: 'title', line: 1, text: titleText });
  if (authorText) blocks.push({ kind: 'author', line: 1, text: authorText.split('\\thanks')[0] });
  let i = beginIdx >= 0 ? beginIdx + 1 : 0;
  let para = [], paraLine = 0;
  const flush = () => {
    const text = para.join(' ').trim();
    if (text && !/^\\(maketitle|tableofcontents|bibliography|bibliographystyle|printbibliography|newpage|clearpage|appendix)\b/.test(text)) {
      blocks.push({ kind: 'p', line: paraLine, text });
    }
    para = [];
  };
  while (i < lines.length) {
    const raw = lines[i];
    const line = raw.replace(/(^|[^\\])%.*$/, '$1').trim();
    const lineNo = i + 1;
    i++;
    if (/\\end\{document\}/.test(line)) break;
    if (!line) { flush(); continue; }
    const sec = line.match(/^\\(part|chapter|section|subsection|subsubsection)\*?\{(.*)\}\s*$/);
    if (sec) {
      flush();
      const level = { part: 1, chapter: 1, section: 1, subsection: 2, subsubsection: 3 }[sec[1]];
      blocks.push({ kind: 'h' + level, line: lineNo, text: sec[2] });
      continue;
    }
    const env = line.match(/^\\begin\{([a-zA-Z*]+)\}/);
    if (env && VISUAL_ENVS.includes(env[1])) {
      flush();
      const body = [];
      const endRe = new RegExp('\\\\end\\{' + env[1].replace('*', '\\*') + '\\}');
      while (i < lines.length && !endRe.test(lines[i])) { body.push(lines[i]); i++; }
      i++; // línea \end
      blocks.push({ kind: 'env:' + env[1].replace('*', ''), line: lineNo, text: body.join('\n') });
      continue;
    }
    if (/^\\\[|^\$\$/.test(line)) {
      flush();
      const body = [line.replace(/^\\\[|^\$\$/, '')];
      while (i < lines.length && !/\\\]|\$\$/.test(lines[i])) { body.push(lines[i]); i++; }
      i++;
      blocks.push({ kind: 'env:equation', line: lineNo, text: body.join('\n') });
      continue;
    }
    if (!para.length) paraLine = lineNo;
    para.push(line);
  }
  flush();
  return blocks;
}
function renderVisualBlock(b) {
  const el = document.createElement('div');
  el.className = 'visual-block';
  el.dataset.line = b.line;
  el.title = `Ir al código (línea ${b.line})`;
  const inline = visualInline(b.text);
  switch (b.kind) {
    case 'title': el.innerHTML = `<div class="visual-title">${inline}</div>`; break;
    case 'author': el.innerHTML = `<div class="visual-author">${inline}</div>`; break;
    case 'h1': el.innerHTML = `<div class="visual-h1">${inline}</div>`; break;
    case 'h2': el.innerHTML = `<div class="visual-h2">${inline}</div>`; break;
    case 'h3': el.innerHTML = `<div class="visual-h3">${inline}</div>`; break;
    case 'env:abstract':
      el.innerHTML = `<div class="visual-abstract"><b>Resumen</b>${inline}</div>`; break;
    case 'env:IEEEkeywords':
      el.innerHTML = `<div class="visual-abstract"><b>Palabras clave</b>${inline}</div>`; break;
    case 'env:itemize': case 'env:enumerate': {
      const tag = b.kind === 'env:itemize' ? 'ul' : 'ol';
      const items = b.text.split(/\\item\b/).slice(1)
        .map(x => `<li>${visualInline(x)}</li>`).join('');
      el.innerHTML = `<${tag}>${items}</${tag}>`;
      break;
    }
    case 'env:equation': case 'env:align': case 'env:displaymath': {
      let html;
      try {
        html = katex.renderToString(
          b.text.replace(/\\label\{[^{}]*\}/g, '').trim(),
          { displayMode: true, throwOnError: true });
      } catch { html = `<code>${escapeHtml(b.text.trim())}</code>`; }
      el.innerHTML = `<div class="visual-math">${html}</div>`;
      break;
    }
    case 'env:table': {
      const cap = b.text.match(/\\caption\{([^{}]*)\}/);
      const tab = b.text.match(/\\begin\{tabular\}(?:\{[^{}]*\})?([\s\S]*?)\\end\{tabular\}/);
      let rows = '';
      if (tab) {
        rows = tab[1].split(/\\\\/).map(r => r.replace(/\\(toprule|midrule|bottomrule|hline)/g, '').trim())
          .filter(Boolean)
          .map(r => '<tr>' + r.split('&').map(c => `<td>${visualInline(c)}</td>`).join('') + '</tr>')
          .join('');
      }
      el.innerHTML = (cap ? `<div class="visual-center"><b>${visualInline(cap[1])}</b></div>` : '')
        + (rows ? `<table>${rows}</table>` : `<p>${inline}</p>`);
      break;
    }
    case 'env:figure': {
      const cap = b.text.match(/\\caption\{([^{}]*)\}/);
      const img = b.text.match(/\\includegraphics(?:\[[^\]]*\])?\{([^{}]+)\}/);
      let imgHtml = '';
      if (img) {
        const path = [...state.files.keys()].find(p =>
          p === img[1] || p.replace(/\.[^.]+$/, '') === img[1]);
        const f = path && state.files.get(path);
        if (f && f.kind === 'binary' && isImagePath(path)) {
          imgHtml = `<img src="${thumbUrl(path, f.data)}" alt="">`;
        }
      }
      el.innerHTML = `<div class="visual-figure">${imgHtml}`
        + (cap ? `<div>${visualInline(cap[1])}</div>` : '<div>Figura</div>') + '</div>';
      break;
    }
    case 'env:tcolorbox': case 'env:quote':
      el.innerHTML = `<div class="visual-box">${inline}</div>`; break;
    case 'env:lstlisting': case 'env:verbatim':
      el.innerHTML = `<pre>${escapeHtml(b.text.replace(/^\[[^\]]*\]\n?/, ''))}</pre>`; break;
    case 'env:center':
      el.innerHTML = `<p class="visual-center">${inline}</p>`; break;
    default:
      if (inline) el.innerHTML = `<p>${inline}</p>`;
  }
  if (!el.innerHTML) return null;
  el.addEventListener('click', () => {
    setEditorMode('codigo');
    gotoLine(b.line);
  });
  return el;
}
function renderVisual() {
  const host = $('visualView');
  const f = state.files.get(state.activePath);
  if (!f || f.kind !== 'text') return;
  if (editorView && state.activePath) f.text = editorView.state.doc.toString();
  host.innerHTML = '';
  const note = document.createElement('div');
  note.className = 'visual-note';
  note.textContent = 'Vista Visual de lectura: toca cualquier bloque para ir a su código. '
    + 'Para escribir, usa el modo Código; el PDF final es el de Compilar.';
  host.appendChild(note);
  const doc = document.createElement('div');
  doc.className = 'visual-doc';
  if (!state.activePath.endsWith('.tex')) {
    doc.innerHTML = `<pre>${escapeHtml(f.text)}</pre>`;
  } else {
    for (const b of visualBlocks(f.text)) {
      const el = renderVisualBlock(b);
      if (el) doc.appendChild(el);
    }
    if (!doc.children.length) {
      doc.innerHTML = '<p>Este documento todavía no tiene contenido que mostrar.</p>';
    }
  }
  host.appendChild(doc);
}

// ---------- Menú superior estilo Overleaf ----------
let openMenuName = null;
function closeMenus() {
  document.querySelector('.menu-dropdown')?.remove();
  document.querySelectorAll('#menubar .menu-btn').forEach(b => b.classList.remove('open'));
  openMenuName = null;
}
function menuDefs() {
  const tool = id => INSERT_TOOLS.find(t => t.id === id);
  const ins = id => ({ label: tool(id).label.replace(/…$/, ''), run: tool(id).run });
  const doc = id => DOC_TOOLS.find(t => t.id === id);
  const needProject = run => () => {
    if (!state.projectId) { toast('Crea o abre un proyecto primero', true); goHome(); return; }
    run();
  };
  return [
    ['Archivo', [
      { label: 'Nuevo proyecto…', run: async () => {
          const name = await modalPrompt({ title: 'Nuevo proyecto', value: 'Mi proyecto', okLabel: 'Crear' });
          if (name) await newBlankProject(name);
        } },
      { label: 'Nuevo desde plantilla…', run: async () => {
          const chosen = await choiceSheet('Plantillas', 'Elige una plantilla para el proyecto nuevo:',
            TEMPLATES.map(t => ({ label: t.name, hint: t.desc, value: t.id })));
          const tpl = TEMPLATES.find(t => t.id === chosen);
          if (tpl) await createFromTemplate(tpl);
        } },
      { label: 'Abrir / importar archivos…', run: pickFiles },
      '-',
      { label: 'Guardar proyecto', hint: 'Ctrl+S', run: needProject(() => { saveProject(); toast('Proyecto guardado en el dispositivo'); }) },
      { label: 'Exportar proyecto como .zip', run: needProject(exportZip) },
      { label: 'Descargar PDF', run: needProject(() => {
          if (lastPdf?.length) saveBytes(`${state.projectName || 'documento'}.pdf`, 'application/pdf', lastPdf);
          else toast('Compila primero para generar el PDF', true);
        }) },
      { label: 'Descargar archivo actual', run: needProject(() => saveFileCopy(state.activePath)) },
      '-',
      { label: 'Nuevo archivo…', run: needProject(() => newFile()) },
      { label: 'Cerrar pestaña de archivo', run: needProject(() => closeTab(state.activePath)) },
      { label: 'Cerrar pestaña de proyecto', run: needProject(() => closeWorkspaceTab(state.projectId)) },
      '-',
      { label: 'Ir a la pantalla de inicio', run: goHome },
    ]],
    ['Editar', [
      { label: 'Deshacer', hint: 'Ctrl+Z', run: () => { if (ensureEditor()) { setEditorMode('codigo'); undo(editorView); editorView.focus(); } } },
      { label: 'Rehacer', hint: 'Ctrl+Y', run: () => { if (ensureEditor()) { setEditorMode('codigo'); redo(editorView); editorView.focus(); } } },
      '-',
      { label: 'Buscar y reemplazar en el archivo', hint: 'Ctrl+F',
        run: () => { if (ensureEditor()) { setEditorMode('codigo'); openSearchPanel(editorView); editorView.focus(); } } },
      { label: 'Buscar en todo el proyecto', hint: 'Ctrl+Shift+F',
        run: () => { showSideView('search'); if (isMobile()) setMobileView('archivos'); $('searchInput').focus(); } },
      '-',
      { label: 'Comentar / descomentar', hint: 'Ctrl+/', run: doc('comentar').run },
      { label: 'Duplicar línea', hint: 'Alt+Shift+↓', run: doc('duplicar').run },
      { label: 'Formatear sangría', run: formatIndent },
      { label: 'Ir a línea…', run: doc('ir-linea').run },
      '-',
      { label: 'Paleta de comandos', hint: 'Ctrl+K', run: openPalette },
    ]],
    ['Insertar', [
      ins('seccion'), ins('subseccion'), ins('subsubseccion'), ins('titulo'),
      '-',
      { label: 'Ecuación visual…', run: openEquationEditor },
      ins('ecuacion'), ins('fraccion'), ins('matriz'),
      '-',
      ins('tabla'), ins('figura'), ins('lista'), ins('numerada'),
      '-',
      ins('enlace'), ins('cita'), ins('ref'), ins('etiqueta'), ins('nota'),
      '-',
      ins('caja'), ins('tikz'), ins('codigo'),
    ]],
    ['Ver', [
      { label: 'Modo Código', check: () => state.editorMode === 'codigo', run: () => setEditorMode('codigo') },
      { label: 'Modo Visual', check: () => state.editorMode === 'visual', run: () => setEditorMode('visual') },
      '-',
      { label: 'Explorador de archivos', run: () => { showSideView('explorer'); if (isMobile()) setMobileView('archivos'); } },
      { label: 'Herramientas y símbolos', run: () => { showSideView('tools'); if (isMobile()) setMobileView('herramientas'); } },
      { label: 'Esquema del documento', run: () => { showSideView('outline'); renderOutline(); if (isMobile()) setMobileView('herramientas'); } },
      { label: 'Temas…', run: () => { showSideView('themes'); if (isMobile()) setMobileView('ajustes'); } },
      { label: 'Librerías de Termux…', run: openTermuxLibs },
      { label: 'Ajustes', run: () => { showSideView('settings'); if (isMobile()) setMobileView('ajustes'); } },
      '-',
      { label: 'Registro de compilación', hint: 'Ctrl+J', run: () => showLog($('logPanel').hidden) },
      { label: 'Solo editor', check: () => state.layout === 'editor', run: () => setLayout('editor') },
      { label: 'Editor y PDF', check: () => state.layout === 'split', run: () => setLayout('split') },
      { label: 'Solo PDF', check: () => state.layout === 'pdf', run: () => setLayout('pdf') },
      '-',
      { label: 'Zoom del editor: más grande', run: () => setEditorFont(state.fontSize + 1) },
      { label: 'Zoom del editor: más pequeño', run: () => setEditorFont(state.fontSize - 1) },
      '-',
      { label: 'Motor: pdfLaTeX', check: () => state.engine === 'pdflatex', run: () => setEngine('pdflatex') },
      { label: 'Motor: XeLaTeX', check: () => state.engine === 'xelatex', run: () => setEngine('xelatex') },
      { label: 'Motor: LuaLaTeX', check: () => state.engine === 'lualatex', run: () => setEngine('lualatex') },
    ]],
    ['Formato', [
      ins('negrita'), ins('cursiva'), ins('subrayado'),
      '-',
      ins('titulo'), ins('seccion'), ins('subseccion'), ins('subsubseccion'),
      '-',
      ins('lista'), ins('numerada'), ins('centrado'),
    ]],
    ['Ayuda', [
      { label: 'Atajos de teclado', run: openShortcuts },
      { label: 'Contar palabras', run: () => toast(statsText()) },
      '-',
      { label: 'Librerías de Termux…', run: openTermuxLibs },
      { label: 'Acerca de LaTermuX', run: openAbout },
    ]],
  ];
}
function setEditorFont(px) {
  state.fontSize = Math.min(22, Math.max(11, px));
  $('fontSize').value = state.fontSize;
  $('fontSizeVal').textContent = state.fontSize + ' px';
  applyEditorSettings();
  scheduleSave();
}
function openAbout() {
  openSheet('Acerca de LaTermuX', body => {
    const p = document.createElement('p');
    p.className = 'sheet-note';
    p.innerHTML = '<b>LaTermuX v0.1</b> — editor y compilador de LaTeX '
      + 'tipo Overleaf, pero 100 % local en este dispositivo: sin servidor, '
      + 'sin cuenta y sin internet.<br><br>'
      + 'Librerías incluidas de base: TeX Live 2026 extra (BusyTeX): '
      + 'pdfLaTeX, XeLaTeX, LuaLaTeX, BibTeX y Biber, babel en español e '
      + 'IEEEtran. Y si instalas el TeX nativo en Termux, LaTermuX lo '
      + 'detecta solo: paquetes de tlmgr, tu ~/texmf y tus fuentes se '
      + 'integran automáticamente (Ajustes → Librerías LaTeX). '
      + '34 temas, editor visual de ecuaciones, catálogo de '
      + 'símbolos y pestañas para varios proyectos a la vez.<br><br>'
      + 'La vista <b>Visual</b> es de lectura: toca un bloque para ir a su '
      + 'código. El resultado final es el PDF de <b>Compilar</b>.';
    body.appendChild(p);
    sheetActions(body, [{ label: 'Cerrar', primary: true, action: closeSheet }]);
  });
}
function openMenu(name, btn) {
  if (openMenuName === name) { closeMenus(); return; }
  closeMenus();
  openMenuName = name;
  btn.classList.add('open');
  const items = menuDefs().find(([n]) => n === name)[1];
  const dd = document.createElement('div');
  dd.className = 'menu-dropdown';
  dd.dataset.menu = name;
  for (const item of items) {
    if (item === '-') { dd.appendChild(document.createElement('hr')); continue; }
    const b = document.createElement('button');
    b.dataset.menuItem = item.label;
    b.innerHTML = `<span class="menu-check">${item.check?.() ? '✓' : ''}</span>`
      + `<span>${escapeHtml(item.label)}</span>`
      + (item.hint ? `<small>${escapeHtml(item.hint)}</small>` : '');
    b.addEventListener('click', () => { closeMenus(); item.run(); });
    dd.appendChild(b);
  }
  document.body.appendChild(dd);
  const r = btn.getBoundingClientRect();
  dd.style.top = (r.bottom + 4) + 'px';
  dd.style.left = Math.max(6, Math.min(r.left, innerWidth - dd.offsetWidth - 6)) + 'px';
}
function buildMenuBar() {
  const bar = $('menubar');
  if (!bar) return;
  bar.innerHTML = '';
  for (const [name] of menuDefs()) {
    const btn = document.createElement('button');
    btn.className = 'menu-btn';
    btn.dataset.menu = name;
    btn.textContent = name;
    btn.setAttribute('aria-haspopup', 'true');
    btn.addEventListener('click', e => { e.stopPropagation(); openMenu(name, btn); });
    btn.addEventListener('pointerenter', () => {
      if (openMenuName && openMenuName !== name) openMenu(name, btn);
    });
    bar.appendChild(btn);
  }
}
document.addEventListener('click', e => {
  if (openMenuName && !e.target.closest('.menu-dropdown') && !e.target.closest('#menubar')) {
    closeMenus();
  }
});
addEventListener('keydown', e => { if (e.key === 'Escape') closeMenus(); });

// ---------- Editor visual de ecuaciones (KaTeX local) ----------
const EQ_TEMPLATES = [
  ['Fracción', '\\frac{§a§}{b}', '\\frac{a}{b}'],
  ['Raíz', '\\sqrt{§x§}', '\\sqrt{x}'],
  ['Raíz n', '\\sqrt[n]{§x§}', '\\sqrt[n]{x}'],
  ['Potencia', 'x^{§2§}', 'x^{2}'],
  ['Subíndice', 'x_{§i§}', 'x_{i}'],
  ['Integral', '\\int_{§a§}^{b} f(x)\\,dx', '\\int_a^b f(x)\\,dx'],
  ['Integral indef.', '\\int §f(x)§\\,dx', '\\int f(x)\\,dx'],
  ['Sumatoria', '\\sum_{i=1}^{§n§} a_i', '\\sum_{i=1}^{n} a_i'],
  ['Productoria', '\\prod_{i=1}^{§n§} a_i', '\\prod_{i=1}^{n} a_i'],
  ['Límite', '\\lim_{x \\to §0§} f(x)', '\\lim_{x\\to0} f(x)'],
  ['Derivada', '\\frac{d}{dx} §f(x)§', '\\frac{d}{dx} f(x)'],
  ['Parcial', '\\frac{\\partial f}{\\partial §x§}', '\\frac{\\partial f}{\\partial x}'],
  ['Binomio', '\\binom{§n§}{k}', '\\binom{n}{k}'],
  ['Vector', '\\vec{§v§}', '\\vec{v}'],
  ['Sombrero', '\\hat{§x§}', '\\hat{x}'],
  ['Barra', '\\bar{§x§}', '\\bar{x}'],
  ['seno', '\\sin(§x§)', '\\sin(x)'],
  ['coseno', '\\cos(§x§)', '\\cos(x)'],
  ['log', '\\log_{§10§}(x)', '\\log_{10}(x)'],
  ['ln', '\\ln(§x§)', '\\ln(x)'],
];
const EQ_HISTORY_KEY = 'latermux.equations';
const eqHistory = () => {
  try { return JSON.parse(localStorage.getItem(EQ_HISTORY_KEY)) || []; }
  catch { return []; }
};
function pushEqHistory(latex) {
  const clean = latex.trim();
  if (!clean) return;
  const list = [clean, ...eqHistory().filter(x => x !== clean)].slice(0, 12);
  try { localStorage.setItem(EQ_HISTORY_KEY, JSON.stringify(list)); } catch {}
}
// Busca la ecuación que contiene el cursor/selección en el editor.
function findEquationAtCursor() {
  const f = state.files.get(state.activePath);
  if (!editorView || !f || f.kind !== 'text') return null;
  const doc = editorView.state.doc.toString();
  const sel = editorView.state.selection.main;
  const patterns = [
    { re: /\$\$([\s\S]*?)\$\$/g, mode: 'display' },
    { re: /\\\[([\s\S]*?)\\\]/g, mode: 'display' },
    { re: /\\begin\{(equation\*?|align\*?|gather\*?|multline\*?)\}([\s\S]*?)\\end\{\1\}/g, mode: 'equation' },
    { re: /\$([^$\n]+?)\$/g, mode: 'inline' },
  ];
  for (const { re, mode } of patterns) {
    let m;
    while ((m = re.exec(doc)) !== null) {
      const from = m.index, to = m.index + m[0].length;
      if (sel.from >= from && sel.to <= to) {
        const inner = (mode === 'equation' ? m[2] : m[1]) || '';
        const label = inner.match(/\\label\{[^}]*\}/)?.[0] || '';
        const latex = inner.replace(/\\label\{[^}]*\}/g, '').trim();
        if (latex) return { from, to, latex, mode, label };
      }
    }
  }
  return null;
}
function wrapEquation(latex, mode, label = '') {
  const clean = latex.trim();
  if (mode === 'inline') return `$${clean}$`;
  if (mode === 'display') return `\\[\n  ${clean}\n\\]`;
  return `\\begin{equation}\n  ${clean}${label ? '\n  ' + label : ''}\n\\end{equation}`;
}
function openEquationEditor() {
  if (!ensureEditor()) return;
  const existing = findEquationAtCursor();
  let mode = existing?.mode || 'display';
  openSheet(existing ? 'Editar ecuación' : 'Editor de ecuaciones', body => {
    const note = document.createElement('p');
    note.className = 'sheet-note';
    note.textContent = existing
      ? 'Ecuación detectada en el documento: al aplicar se reemplaza en su sitio.'
      : 'Arma la ecuación con las plantillas o pega tu LaTeX; se ve tal como quedará en el PDF.';
    body.appendChild(note);

    const preview = document.createElement('div');
    preview.className = 'eq-preview';
    preview.id = 'eqPreview';
    body.appendChild(preview);

    const label = document.createElement('label');
    label.textContent = 'LaTeX de la ecuación (editable, pega o escribe aquí)';
    const textarea = document.createElement('textarea');
    textarea.id = 'eqLatex';
    textarea.spellcheck = false;
    textarea.value = existing?.latex || '\\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}';
    label.appendChild(textarea);
    body.appendChild(label);

    const renderPreview = () => {
      const latex = textarea.value.trim();
      preview.classList.remove('eq-error');
      if (!latex) { preview.textContent = 'Escribe o inserta una ecuación…'; return false; }
      // align/cases se previsualizan como aligned/cases de KaTeX
      const forKatex = /&|\\\\/.test(latex) && !/\\begin\{(cases|matrix|pmatrix|bmatrix|vmatrix|aligned|array)\}/.test(latex)
        ? `\\begin{aligned}${latex}\\end{aligned}` : latex;
      try {
        katex.render(forKatex, preview, { displayMode: mode !== 'inline', throwOnError: true });
        return true;
      } catch (err) {
        preview.classList.add('eq-error');
        preview.textContent = '⚠ ' + String(err.message || err).replace(/^KaTeX parse error:\s*/, '');
        return false;
      }
    };
    const insertAtCursor = text => {
      const selMatch = text.match(/§([^§]*)§/);
      let insert = text, select = null;
      if (selMatch) {
        const start = text.indexOf('§');
        insert = text.replace(/§([^§]*)§/, '$1');
        select = [start, start + selMatch[1].length];
      }
      const from = textarea.selectionStart ?? textarea.value.length;
      const to = textarea.selectionEnd ?? from;
      textarea.setRangeText(insert, from, to, 'end');
      if (select) textarea.setSelectionRange(from + select[0], from + select[1]);
      textarea.focus();
      renderPreview();
    };

    const tplTitle = document.createElement('h4');
    tplTitle.className = 'side-subtitle';
    tplTitle.textContent = 'Plantillas (toca para insertar)';
    body.appendChild(tplTitle);
    const tplRow = document.createElement('div');
    tplRow.className = 'eq-templates';
    for (const [name, insert, sample] of EQ_TEMPLATES) {
      const btn = document.createElement('button');
      btn.title = `${name}: ${insert.replace(/§/g, '')}`;
      btn.dataset.eqTemplate = name;
      try { btn.innerHTML = katex.renderToString(sample, { throwOnError: true }); }
      catch { btn.textContent = name; }
      btn.addEventListener('click', () => insertAtCursor(insert));
      tplRow.appendChild(btn);
    }
    body.appendChild(tplRow);

    const matrixCtl = document.createElement('div');
    matrixCtl.className = 'eq-matrix-ctl';
    matrixCtl.innerHTML = '<span>Matriz / sistema:</span>';
    const rowsSel = document.createElement('select');
    const colsSel = document.createElement('select');
    for (let i = 2; i <= 5; i++) {
      rowsSel.add(new Option(`${i} filas`, i));
      colsSel.add(new Option(`${i} columnas`, i));
    }
    rowsSel.value = '2'; colsSel.value = '2';
    const matrixBtn = document.createElement('button');
    matrixBtn.textContent = 'Insertar matriz';
    matrixBtn.className = 'wide-btn';
    matrixBtn.style.width = 'auto';
    matrixBtn.addEventListener('click', () => {
      const r = Number(rowsSel.value), c = Number(colsSel.value);
      const rows = Array.from({ length: r }, (_, i) =>
        '  ' + Array.from({ length: c }, (_, j) => `a_{${i + 1}${j + 1}}`).join(' & ')
      ).join(' \\\n');
      insertAtCursor(`\\begin{pmatrix}\n${rows}\n\\end{pmatrix}`);
    });
    const casesBtn = document.createElement('button');
    casesBtn.textContent = 'Insertar sistema (cases)';
    casesBtn.className = 'wide-btn';
    casesBtn.style.width = 'auto';
    casesBtn.addEventListener('click', () => {
      const r = Number(rowsSel.value);
      const rows = Array.from({ length: r }, (_, i) =>
        `  x + y = ${i + 1}, & \\text{si } x ${i === 0 ? '> 0' : '\\leq 0'}`).join(' \\\\\n');
      insertAtCursor(`\\begin{cases}\n${rows}\n\\end{cases}`);
    });
    matrixCtl.append(rowsSel, colsSel, matrixBtn, casesBtn);
    body.appendChild(matrixCtl);

    const catalogTitle = document.createElement('h4');
    catalogTitle.className = 'side-subtitle';
    catalogTitle.textContent =
      `Catálogo de símbolos (${MATH_CATALOG_COUNT}): griego, integrales, sumas, física…`;
    body.appendChild(catalogTitle);
    const catalogNote = document.createElement('p');
    catalogNote.className = 'sheet-note';
    catalogNote.textContent =
      'Las mayúsculas griegas que coinciden con latinas (Alpha = A, Beta = B, ' +
      'Epsilon = E…) se escriben con la letra latina en LaTeX.';
    body.appendChild(catalogNote);
    const catalogSearch = document.createElement('input');
    catalogSearch.type = 'search';
    catalogSearch.className = 'eq-catalog-search';
    catalogSearch.id = 'eqCatalogSearch';
    catalogSearch.placeholder = 'Buscar: integral, alpha, suma, hbar, mathbb…';
    catalogSearch.autocomplete = 'off';
    body.appendChild(catalogSearch);
    const catalogHost = document.createElement('div');
    catalogHost.className = 'catalog-scroll';
    catalogHost.id = 'eqCatalog';
    body.appendChild(catalogHost);
    const paintCatalog = () => renderMathCatalog(catalogHost, code =>
      insertAtCursor(code.includes('§') || code.includes('\\begin') ? code
        : code + (/\\[a-zA-Z]+$/.test(code) ? ' ' : '')),
      catalogSearch.value, 3);
    catalogSearch.addEventListener('input', paintCatalog);
    paintCatalog();

    const modeRow = document.createElement('div');
    modeRow.className = 'eq-mode';
    const modes = [
      ['inline', 'En línea $…$'],
      ['display', 'Destacada \\[…\\]'],
      ['equation', 'Numerada (equation)'],
    ];
    const paintModes = () => [...modeRow.children].forEach((b, i) =>
      b.classList.toggle('active', modes[i][0] === mode));
    for (const [value, text] of modes) {
      const btn = document.createElement('button');
      btn.textContent = text;
      btn.dataset.eqMode = value;
      btn.addEventListener('click', () => { mode = value; paintModes(); renderPreview(); });
      modeRow.appendChild(btn);
    }
    paintModes();
    body.appendChild(modeRow);

    const history = eqHistory();
    if (history.length) {
      const hTitle = document.createElement('h4');
      hTitle.className = 'side-subtitle';
      hTitle.textContent = 'Recientes';
      body.appendChild(hTitle);
      const hRow = document.createElement('div');
      hRow.className = 'eq-history';
      for (const item of history) {
        const btn = document.createElement('button');
        btn.textContent = item;
        btn.title = 'Cargar esta ecuación';
        btn.addEventListener('click', () => { textarea.value = item; renderPreview(); textarea.focus(); });
        hRow.appendChild(btn);
      }
      body.appendChild(hRow);
    }

    textarea.addEventListener('input', renderPreview);
    renderPreview();
    setTimeout(() => textarea.focus(), 60);

    sheetActions(body, [
      { label: 'Pegar LaTeX', action: async () => {
          try {
            const text = await navigator.clipboard.readText();
            if (text) { textarea.value = text.trim(); renderPreview(); }
            else toast('El portapapeles está vacío', true);
          } catch { toast('Pega el LaTeX directamente en el campo', true); textarea.focus(); }
        } },
      { label: 'Copiar LaTeX', action: async () => {
          const wrapped = wrapEquation(textarea.value, mode, existing?.label || '');
          try { await navigator.clipboard.writeText(wrapped); toast('LaTeX copiado'); }
          catch {
            textarea.select();
            document.execCommand?.('copy');
            toast('LaTeX seleccionado para copiar');
          }
        } },
      { label: 'Cancelar', action: closeSheet },
      { label: existing ? 'Reemplazar en el documento' : 'Insertar en el documento',
        primary: true,
        action: () => {
          const latex = textarea.value.trim();
          if (!latex) { toast('La ecuación está vacía', true); return; }
          if (!renderPreview()) { toast('Corrige la ecuación: KaTeX marca un error', true); return; }
          const wrapped = wrapEquation(latex, mode, existing?.label || '');
          pushEqHistory(latex);
          closeSheet();
          if (existing) {
            editorView.dispatch({
              changes: { from: existing.from, to: existing.to, insert: wrapped },
              selection: { anchor: existing.from + wrapped.length },
              scrollIntoView: true,
            });
            editorView.focus();
            toast('Ecuación reemplazada en el documento');
          } else {
            const sel = editorView.state.selection.main;
            editorView.dispatch({
              changes: { from: sel.from, to: sel.to, insert: wrapped },
              selection: { anchor: sel.from + wrapped.length },
              scrollIntoView: true,
            });
            editorView.focus();
            if (isMobile()) setMobileView('editor');
            toast('Ecuación insertada en el documento');
          }
        } },
    ]);
  });
}

function formatIndent() {
  if (!ensureEditor()) return;
  const doc = editorView.state.doc.toString();
  const unit = ' '.repeat(state.tabSize);
  let depth = 0;
  const out = doc.split('\n').map(raw => {
    const line = raw.trim();
    if (!line) return '';
    if (/^\\end\{/.test(line)) depth = Math.max(0, depth - 1);
    const indented = unit.repeat(depth) + line;
    if (/^\\begin\{/.test(line) && !/\\end\{/.test(line)) depth++;
    return indented;
  }).join('\n');
  if (out !== doc) {
    const pos = editorView.state.selection.main.head;
    editorView.dispatch({
      changes: { from: 0, to: doc.length, insert: out },
      selection: { anchor: Math.min(pos, out.length) },
    });
    toast('Sangría formateada');
  } else toast('La sangría ya estaba formateada');
  editorView.focus();
}

// ---------- Estadísticas y esquema ----------
function documentStats() {
  const main = state.files.get(state.mainPath);
  const text = main && main.kind === 'text' ? main.text : '';
  const plain = text
    .replace(/%.*$/gm, ' ')
    .replace(/\\[a-zA-Z@]+\*?(\[[^\]]*\])?/g, ' ')
    .replace(/[{}$&#^_~\\]/g, ' ');
  const words = plain.split(/\s+/).filter(w => /[\p{L}\p{N}]/u.test(w)).length;
  return {
    words,
    chars: text.length,
    lines: text ? text.split('\n').length : 0,
    pages: pdfViewer.pageCount || Math.max(1, Math.round(words / 450)),
    pagesEstimated: !pdfViewer.pageCount,
  };
}
function statsText() {
  const s = documentStats();
  return `${s.words.toLocaleString('es')} palabras · ${s.chars.toLocaleString('es')} caracteres · ${s.pages} página(s)${s.pagesEstimated ? ' (estimadas)' : ''}`;
}
function renderStats() {
  const s = documentStats();
  $('docStats').innerHTML =
    `Palabras: <b>${s.words.toLocaleString('es')}</b><br>` +
    `Caracteres: <b>${s.chars.toLocaleString('es')}</b> · Líneas: <b>${s.lines}</b><br>` +
    `Páginas: <b>${s.pages}</b>${s.pagesEstimated ? ' (estimadas, compila para el dato real)' : ' (del último PDF)'}`;
  $('statusWords').textContent = `${s.words.toLocaleString('es')} palabras`;
}
let statsTimer = null;
function scheduleStats() {
  clearTimeout(statsTimer);
  statsTimer = setTimeout(renderStats, 600);
}
const OUTLINE_LEVELS = { part: 0, chapter: 0, section: 1, subsection: 2, subsubsection: 3, paragraph: 4 };
function renderOutline() {
  const host = $('outlineList');
  host.innerHTML = '';
  const main = state.files.get(state.mainPath);
  if (!main || main.kind !== 'text') {
    host.innerHTML = '<div class="outline-empty">El archivo principal no es un .tex.</div>';
    return;
  }
  const items = [];
  main.text.split('\n').forEach((line, i) => {
    const m = line.match(/\\(part|chapter|section|subsection|subsubsection|paragraph)\*?\{([^}]*)\}/);
    if (m) items.push({ level: OUTLINE_LEVELS[m[1]], kind: m[1], title: m[2] || '(sin título)', line: i + 1 });
  });
  if (!items.length) {
    host.innerHTML = '<div class="outline-empty">Sin secciones todavía. Inserta una con Herramientas → Sección, o escribe \\section{Título}.</div>';
    return;
  }
  for (const item of items) {
    const el = document.createElement('div');
    el.className = 'outline-item';
    el.style.paddingLeft = (9 + item.level * 16) + 'px';
    el.innerHTML = `<span class="lvl">${item.kind}</span><span class="ttl">${escapeHtml(item.title)}</span><span class="ln">${item.line}</span>`;
    el.addEventListener('click', () => {
      showInEditor(state.mainPath);
      if (isMobile()) setMobileView('editor');
      gotoLine(item.line);
    });
    host.appendChild(el);
  }
}

// ---------- Plantillas ----------
async function applyTemplate(template) {
  // Crea un proyecto nuevo desde la plantilla; el actual se conserva.
  await createFromTemplate(template);
  renderOutline();
  renderStats();
  if (isMobile()) setMobileView('editor');
  return true;
}

// ---------- Temas: lista, XML y editor personalizado ----------
function themeCard(theme) {
  const v = resolveTheme(theme);
  const card = document.createElement('button');
  card.className = 'theme-card' + (theme.id === state.themeId ? ' active' : '');
  card.dataset.themeId = theme.id;
  card.title = `Tema ${theme.name} (${theme.type})`;
  card.innerHTML = `
    <div class="theme-preview" style="background:${v.bg};color:${v.text}">
      <div class="tp-bar" style="background:${v.panel};border-bottom:1px solid ${v.border}">
        <span class="tp-dot" style="background:${v.red}"></span>
        <span class="tp-dot" style="background:${v.yellow}"></span>
        <span class="tp-dot" style="background:${v.green}"></span>
      </div>
      <span class="tp-gutter" style="color:${v.muted}">1</span><span class="tp-cmd" style="color:${v.cmd}">\\section</span>{<span style="color:${v.string}">Hola</span>}<br>
      <span class="tp-gutter" style="color:${v.muted}">2</span><span style="color:${v.comment}">% comentario</span><br>
      <span class="tp-gutter" style="color:${v.muted}">3</span>$<span style="color:${v.math}">x^2</span>$ <span style="color:${v.number}">42</span> <span style="color:${v.arg}">[spanish]</span>
    </div>
    <div class="theme-swatches">
      <span style="background:${v.accent}"></span><span style="background:${v.cmd}"></span>
      <span style="background:${v.string}"></span><span style="background:${v.cyan}"></span>
      <span style="background:${v.orange}"></span><span style="background:${v.red}"></span>
    </div>
    <div class="theme-name"><span>${escapeHtml(theme.name)}</span>
      ${theme.custom ? '<span class="custom-badge">XML</span>' : ''}
      ${theme.id === state.themeId ? '<span class="check">✓</span>' : ''}
      ${theme.custom ? '<span class="theme-del" data-del title="Eliminar tema">✕</span>' : ''}
    </div>`;
  card.addEventListener('click', async e => {
    if (e.target.closest('[data-del]')) {
      e.stopPropagation();
      const ok = await modalPrompt({
        title: 'Eliminar tema', text: `¿Eliminar el tema personalizado «${theme.name}»?`,
        okLabel: 'Eliminar', input: false,
      });
      if (!ok) return;
      state.customThemes = state.customThemes.filter(th => th.id !== theme.id);
      if (state.themeId === theme.id) applyTheme(THEMES[0]);
      else { renderThemeList(); syncThemeSelect(); scheduleSave(); }
      return;
    }
    applyTheme(theme);
    toast(`Tema «${theme.name}» aplicado`);
  });
  return card;
}
function renderThemeList() {
  const host = $('themeList');
  if (!host) return;
  host.innerHTML = '';
  const fold = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const query = fold(($('themeSearch')?.value || '').trim());
  const visible = allThemes().filter(th =>
    !query || fold(th.name).includes(query));
  if (!visible.length) {
    host.innerHTML = '<p class="outline-empty">Ningún tema coincide con la búsqueda.</p>';
    return;
  }
  const groups = [
    ['Oscuros', visible.filter(th => th.type === 'oscuro')],
    ['Claros', visible.filter(th => th.type === 'claro')],
  ];
  for (const [label, themes] of groups) {
    if (!themes.length) continue;
    const title = document.createElement('div');
    title.className = 'theme-group-title';
    title.textContent = `${label} (${themes.length})`;
    host.appendChild(title);
    const grid = document.createElement('div');
    grid.className = 'theme-grid';
    for (const th of themes) grid.appendChild(themeCard(th));
    host.appendChild(grid);
  }
}
function syncThemeSelect() {
  const sel = $('themeSelect');
  if (!sel) return;
  sel.innerHTML = '';
  for (const th of allThemes()) {
    const opt = document.createElement('option');
    opt.value = th.id;
    opt.textContent = `${th.name} (${th.type})`;
    sel.appendChild(opt);
  }
  sel.value = state.themeId;
}
function slugifyTheme(name) {
  const base = 'custom-' + name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'custom-tema';
  let id = base, i = 2;
  while (allThemes().some(th => th.id === id)) id = `${base}-${i++}`;
  return id;
}
function addCustomTheme({ name, type, colors }, { apply = true } = {}) {
  const theme = { id: slugifyTheme(name), name, type, colors, custom: true };
  state.customThemes.push(theme);
  if (apply) applyTheme(theme);
  else { renderThemeList(); syncThemeSelect(); scheduleSave(); }
  return theme;
}
function importThemeXml(xmlText) {
  const parsed = themeFromXml(xmlText);
  const theme = addCustomTheme(parsed);
  toast(`Tema «${theme.name}» importado y aplicado`);
  return theme;
}
function exportThemeXml(theme = currentTheme) {
  const xml = themeToXml(theme);
  const fileName = `tema-${theme.id}.xml`;
  saveBytes(fileName, 'text/xml', strToU8(xml));
  return xml;
}
function openCustomThemeEditor() {
  const draft = {
    name: currentTheme.name + ' personalizado',
    type: currentTheme.type,
    colors: { ...currentTheme.colors },
  };
  openSheet('Crear tema personalizado', body => {
    const note = document.createElement('p');
    note.className = 'sheet-note';
    note.textContent = 'Ajusta los colores y mira el resultado en vivo. Al guardar, el tema queda en tu lista y puedes exportarlo como .xml.';
    body.appendChild(note);
    const nameLabel = document.createElement('label');
    nameLabel.textContent = 'Nombre del tema';
    const nameInput = document.createElement('input');
    nameInput.value = draft.name;
    nameInput.addEventListener('input', () => { draft.name = nameInput.value; });
    nameLabel.appendChild(nameInput);
    body.appendChild(nameLabel);
    const typeLabel = document.createElement('label');
    typeLabel.textContent = 'Tipo';
    const typeSelect = document.createElement('select');
    typeSelect.innerHTML = '<option value="oscuro">Oscuro</option><option value="claro">Claro</option>';
    typeSelect.value = draft.type;
    typeSelect.addEventListener('change', () => { draft.type = typeSelect.value; preview(); });
    typeLabel.appendChild(typeSelect);
    body.appendChild(typeLabel);
    const grid = document.createElement('div');
    grid.className = 'color-editor';
    for (const [, key, label] of COLOR_KEYS) {
      const row = document.createElement('div');
      row.className = 'color-row';
      const input = document.createElement('input');
      input.type = 'color';
      input.value = draft.colors[key];
      const hex = document.createElement('span');
      hex.className = 'chex';
      hex.textContent = draft.colors[key];
      input.addEventListener('input', () => {
        draft.colors[key] = input.value;
        hex.textContent = input.value;
        preview();
      });
      const name = document.createElement('span');
      name.className = 'cname';
      name.textContent = label;
      row.append(input, name, hex);
      grid.appendChild(row);
    }
    body.appendChild(grid);
    const preview = () => applyThemeToCss({ id: 'preview', ...draft });
    let savedTheme = false;
    sheetActions(body, [
      { label: 'Cancelar', action: () => { applyTheme(currentTheme, { persist: false }); closeSheet(); } },
      { label: 'Guardar tema', primary: true, action: () => {
        const name = draft.name.trim() || 'Mi tema';
        savedTheme = true;
        closeSheet();
        const theme = addCustomTheme({ name, type: draft.type, colors: { ...draft.colors } });
        toast(`Tema «${theme.name}» guardado`);
      } },
    ]);
    return () => { if (!savedTheme) applyThemeToCss(currentTheme); };
  });
}

// ---------- Paleta de comandos ----------
function commandList() {
  const cmds = [
    { label: 'Ir a la pantalla de inicio', run: goHome },
    { label: 'Nuevo proyecto en blanco', run: async () => {
        const name = await modalPrompt({ title: 'Nuevo proyecto', value: 'Mi proyecto', okLabel: 'Crear' });
        if (name) await newBlankProject(name);
      } },
    { label: 'Compilar documento', hint: 'Ctrl+Enter', run: compile },
    { label: 'Abrir archivos del dispositivo…', run: pickFiles },
    { label: 'Exportar proyecto .zip', run: exportZip },
    { label: 'Nuevo archivo…', run: () => newFile() },
    { label: 'Guardar proyecto', hint: 'Ctrl+S', run: () => { saveProject(); toast('Proyecto guardado'); } },
    { label: 'Mostrar/ocultar registro', hint: 'Ctrl+J', run: () => showLog($('logPanel').hidden) },
    { label: 'Buscar en el proyecto', hint: 'Ctrl+Shift+F', run: () => { showSideView('search'); $('searchInput').focus(); } },
    { label: 'Esquema del documento', run: () => { showSideView('outline'); renderOutline(); } },
    { label: 'Contar palabras', run: () => toast(statsText()) },
    { label: 'Formatear sangría', run: formatIndent },
    { label: 'Comentar / descomentar', hint: 'Ctrl+/', run: () => { if (ensureEditor()) toggleComment(editorView); } },
    { label: 'Atajos de teclado', run: openShortcuts },
    { label: 'Duplicar línea', run: () => { if (ensureEditor()) copyLineDown(editorView); } },
    { label: 'Importar tema .xml…', run: () => $('themeFileInput').click() },
    { label: 'Exportar tema actual .xml', run: () => exportThemeXml() },
    { label: 'Crear tema personalizado…', run: openCustomThemeEditor },
  ];
  for (const tool of INSERT_TOOLS) cmds.push({ label: `Insertar: ${tool.label.replace(/…$/, '')}`, run: tool.run });
  for (const tpl of TEMPLATES) cmds.push({ label: `Plantilla: ${tpl.name}`, run: () => applyTemplate(tpl) });
  for (const th of allThemes()) {
    cmds.push({ label: `Tema: ${th.name}`, hint: th.type, run: () => { applyTheme(th); toast(`Tema «${th.name}» aplicado`); } });
  }
  for (const [value, label] of [['pdflatex', 'pdfLaTeX'], ['xelatex', 'XeLaTeX'], ['lualatex', 'LuaLaTeX']]) {
    cmds.push({ label: `Motor: ${label}`, run: () => setEngine(value) });
  }
  return cmds;
}
let paletteIndex = 0, paletteItems = [];
function openPalette() {
  $('paletteBackdrop').hidden = false;
  const input = $('paletteInput');
  input.value = '';
  renderPalette('');
  setTimeout(() => input.focus(), 30);
}
function closePalette() { $('paletteBackdrop').hidden = true; }
function renderPalette(query) {
  const q = query.trim().toLowerCase();
  paletteItems = commandList().filter(c => !q || c.label.toLowerCase().includes(q)).slice(0, 60);
  paletteIndex = Math.min(paletteIndex, Math.max(0, paletteItems.length - 1));
  const host = $('paletteList');
  host.innerHTML = '';
  paletteItems.forEach((cmd, i) => {
    const btn = document.createElement('button');
    btn.className = 'palette-item' + (i === paletteIndex ? ' selected' : '');
    btn.innerHTML = `<svg viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></svg><span>${escapeHtml(cmd.label)}</span>${cmd.hint ? `<small>${escapeHtml(cmd.hint)}</small>` : ''}`;
    btn.addEventListener('click', () => { closePalette(); cmd.run(); });
    btn.addEventListener('pointerenter', () => { paletteIndex = i; renderPalette($('paletteInput').value); });
    host.appendChild(btn);
  });
  if (!paletteItems.length) {
    host.innerHTML = '<div class="outline-empty">Sin comandos para esa búsqueda.</div>';
  }
}
$('paletteInput').addEventListener('input', e => { paletteIndex = 0; renderPalette(e.target.value); });
$('paletteInput').addEventListener('keydown', e => {
  if (e.key === 'ArrowDown') { e.preventDefault(); paletteIndex = Math.min(paletteItems.length - 1, paletteIndex + 1); renderPalette(e.target.value); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); paletteIndex = Math.max(0, paletteIndex - 1); renderPalette(e.target.value); }
  else if (e.key === 'Enter') {
    e.preventDefault();
    const cmd = paletteItems[paletteIndex];
    if (cmd) { closePalette(); cmd.run(); }
  } else if (e.key === 'Escape') closePalette();
});
$('paletteBackdrop').addEventListener('click', e => { if (e.target === $('paletteBackdrop')) closePalette(); });

// ---------- Vistas laterales y navegación móvil ----------
const isMobile = () => innerWidth < 700;
function showSideView(view) {
  document.querySelectorAll('#activitybar [data-view]').forEach(b =>
    b.classList.toggle('active', b.dataset.view === view));
  document.querySelectorAll('.side-view').forEach(v =>
    v.classList.toggle('active', v.id === 'view-' + view));
  $('sidebar').classList.remove('hidden');
  if (view === 'outline') renderOutline();
  if (view === 'tools') renderStats();
  if (editorView) setTimeout(() => editorView.requestMeasure(), 60);
  if (pdfViewer.doc && pdfViewer.fitWidth) setTimeout(() => pdfViewer.render(), 60);
}
const MOBILE_VIEWS = {
  archivos: 'explorer', herramientas: 'tools', ajustes: 'themes',
};
function setMobileView(view) {
  if (view === 'inicio') { goHome(); return; }
  if (state.view === 'home') enterEditor();
  state.mobileView = view;
  document.body.dataset.mobileView = view;
  document.querySelectorAll('#bottomnav [data-mobile]').forEach(b =>
    b.classList.toggle('active', b.dataset.mobile === view));
  if (MOBILE_VIEWS[view]) showSideView(MOBILE_VIEWS[view]);
  if (view === 'pdf' && pdfViewer.doc && pdfViewer.fitWidth) {
    setTimeout(() => pdfViewer.render(), 60);
  }
  if (view === 'editor' && editorView) {
    setTimeout(() => { editorView.requestMeasure(); }, 60);
  }
}
document.querySelectorAll('#bottomnav [data-mobile]').forEach(btn =>
  btn.addEventListener('click', () => setMobileView(btn.dataset.mobile)));

function setEngine(value) {
  state.engine = value;
  $('engine').value = value;
  $('defaultEngine').value = value;
  $('statusEngine').textContent = { pdflatex: 'pdfLaTeX', xelatex: 'XeLaTeX', lualatex: 'LuaLaTeX' }[value];
  scheduleSave();
}

// ---------- Construcción de herramientas/temas/plantillas ----------
function toolButton(tool) {
  const btn = document.createElement('button');
  btn.className = 'tool-btn';
  btn.dataset.tool = tool.id;
  btn.innerHTML = `<svg viewBox="0 0 24 24">${tool.icon}</svg><span>${escapeHtml(tool.label)}</span>`;
  btn.addEventListener('click', tool.run);
  return btn;
}

// Catálogo de símbolos matemáticos/físicos con categorías y buscador.
// onInsert(latex) decide el destino: campo de ecuación o documento.
const foldText = s => String(s).toLowerCase().normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '');
function symbolButton(glyph, code, onInsert) {
  const btn = document.createElement('button');
  btn.className = 'symbol-btn';
  btn.title = code.replace(/§/g, '');
  btn.dataset.symbol = code;
  if (glyph.startsWith('\\')) {
    try { btn.innerHTML = katex.renderToString(glyph, { throwOnError: true }); }
    catch { btn.textContent = glyph; }
  } else {
    btn.textContent = glyph;
  }
  btn.addEventListener('click', () => onInsert(code));
  return btn;
}
function renderMathCatalog(host, onInsert, query = '', openFirst = 1) {
  host.innerHTML = '';
  const q = foldText(query.trim());
  let shown = 0;
  MATH_CATALOG.forEach((group, gi) => {
    const items = group.items.filter(([glyph, code]) =>
      !q || foldText(group.name).includes(q) ||
      foldText(code).includes(q) || glyph.includes(query.trim()));
    if (!items.length) return;
    shown += items.length;
    const details = document.createElement('details');
    details.className = 'symbol-group';
    details.dataset.category = group.name;
    if (q || gi < openFirst) details.open = true;
    const summary = document.createElement('summary');
    summary.innerHTML = `<span>${escapeHtml(group.name)}</span><small>${items.length}</small>`;
    details.appendChild(summary);
    const row = document.createElement('div');
    row.className = 'symbol-row';
    for (const [glyph, code] of items) row.appendChild(symbolButton(glyph, code, onInsert));
    details.appendChild(row);
    host.appendChild(details);
  });
  if (!shown) {
    host.innerHTML = '<p class="outline-empty">Ningún símbolo coincide con la búsqueda.</p>';
  }
  return shown;
}
const insertSymbolInDoc = code =>
  insertSnippet(code.includes('§') || code.includes('\\begin') ? code
    : code + (/\\[a-zA-Z]+$/.test(code) ? ' ' : ''));

function buildTools() {
  const insertGrid = $('insertGrid');
  insertGrid.innerHTML = '';
  for (const tool of INSERT_TOOLS) insertGrid.appendChild(toolButton(tool));
  const docGrid = $('docGrid');
  docGrid.innerHTML = '';
  for (const tool of DOC_TOOLS) docGrid.appendChild(toolButton(tool));

  const palette = $('symbolPalette');
  renderMathCatalog(palette, insertSymbolInDoc, '', 2);
  const symbolSearch = $('symbolSearch');
  if (symbolSearch && !symbolSearch.dataset.wired) {
    symbolSearch.dataset.wired = '1';
    symbolSearch.addEventListener('input', () =>
      renderMathCatalog(palette, insertSymbolInDoc, symbolSearch.value, 2));
  }

  const tplHost = $('templateList');
  tplHost.innerHTML = '';
  for (const tpl of TEMPLATES) {
    const card = document.createElement('button');
    card.className = 'template-card';
    card.dataset.template = tpl.id;
    card.innerHTML = `<h4>${escapeHtml(tpl.name)}</h4><p>${escapeHtml(tpl.desc)}</p>`;
    card.addEventListener('click', () => applyTemplate(tpl));
    tplHost.appendChild(card);
  }
  renderStats();
}


// ---------- Disposición, paneles y ajustes ----------
function setLayout(layout) {
  state.layout = layout;
  document.body.dataset.layout = layout;
  document.querySelectorAll('[data-layout]').forEach(b =>
    b.classList.toggle('active', b.dataset.layout === layout));
  if (layout !== 'editor' && pdfViewer.doc && pdfViewer.fitWidth) {
    setTimeout(() => pdfViewer.render(), 60);
  }
  if (editorView) setTimeout(() => editorView.requestMeasure(), 60);
}
document.querySelectorAll('[data-layout]').forEach(b =>
  b.addEventListener('click', () => setLayout(b.dataset.layout)));

document.querySelectorAll('#activitybar [data-view]').forEach(btn => {
  btn.addEventListener('click', () => {
    const view = btn.dataset.view;
    const sidebar = $('sidebar');
    const already = btn.classList.contains('active') && !sidebar.classList.contains('hidden');
    if (already && !isMobile()) {
      sidebar.classList.add('hidden');
      btn.classList.remove('active');
      if (editorView) setTimeout(() => editorView.requestMeasure(), 60);
      if (pdfViewer.doc && pdfViewer.fitWidth) setTimeout(() => pdfViewer.render(), 60);
      return;
    }
    showSideView(view);
  });
});
$('refreshOutlineBtn').addEventListener('click', renderOutline);
$('importThemeBtn').addEventListener('click', () => $('themeFileInput').click());
$('themeSearch')?.addEventListener('input', renderThemeList);
$('exportThemeBtn').addEventListener('click', () => exportThemeXml());
$('customThemeBtn').addEventListener('click', openCustomThemeEditor);
$('themeFileInput').addEventListener('change', async e => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    importThemeXml(await file.text());
  } catch (err) {
    toast('No se pudo importar el tema: ' + err.message, true);
  }
});
$('themeSelect').addEventListener('change', e => setThemeById(e.target.value));
$('defaultEngine').addEventListener('change', e => setEngine(e.target.value));
$('texSource')?.addEventListener('change', e => { state.texSource = e.target.value; saveSettings(); toast('Librerías: ' + e.target.selectedOptions[0].textContent); });
$('shellEscape')?.addEventListener('change', e => { state.shellEscape = e.target.checked; saveSettings(); });
$('termuxLibsBtn')?.addEventListener('click', openTermuxLibs);

// ---------- Paneles redimensionables (dedo y ratón) ----------
// Divisores con zona de agarre amplia, límites, tamaños persistentes
// por dispositivo y doble toque/clic para restablecer el defecto.
const LAYOUT_KEY = 'latermux.layout';
const layoutSizes = (() => {
  try { return JSON.parse(localStorage.getItem(LAYOUT_KEY)) || {}; }
  catch { return {}; }
})();
function saveLayoutSizes() {
  try { localStorage.setItem(LAYOUT_KEY, JSON.stringify(layoutSizes)); } catch {}
}
function applyLayoutSizes() {
  if (layoutSizes.splitPct) {
    $('editorPane').style.flex = `1 1 ${layoutSizes.splitPct}%`;
    $('pdfPane').style.flex = `1 1 ${100 - layoutSizes.splitPct}%`;
  }
  if (layoutSizes.splitPctV) {
    $('editorPane').style.flex = `1 1 ${layoutSizes.splitPctV}%`;
    $('pdfPane').style.flex = `1 1 ${100 - layoutSizes.splitPctV}%`;
  }
  if (layoutSizes.sidebarW) $('sidebar').style.width = layoutSizes.sidebarW + 'px';
  if (layoutSizes.logH) $('logPanel').style.height = layoutSizes.logH + 'px';
}
function makeResizer(el, onDrag, onReset) {
  el.addEventListener('pointerdown', e => {
    e.preventDefault();
    try { el.setPointerCapture(e.pointerId); } catch {}
    el.classList.add('dragging');
    const move = ev => onDrag(ev);
    const up = () => {
      el.classList.remove('dragging');
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      saveLayoutSizes();
      if (editorView) editorView.requestMeasure();
      if (pdfViewer.doc && pdfViewer.fitWidth) pdfViewer.render();
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  });
  el.addEventListener('dblclick', () => {
    onReset();
    saveLayoutSizes();
    if (editorView) editorView.requestMeasure();
    if (pdfViewer.doc && pdfViewer.fitWidth) pdfViewer.render();
    toast('Tamaño del panel restablecido');
  });
}
const splitIsVertical = () =>
  matchMedia('(orientation: portrait) and (min-width: 700px) and (max-width: 1023px)').matches;
makeResizer($('splitResizer'), e => {
  const area = $('splitArea').getBoundingClientRect();
  if (splitIsVertical()) {
    const pct = Math.min(78, Math.max(22, ((e.clientY - area.top) / area.height) * 100));
    layoutSizes.splitPctV = Math.round(pct * 10) / 10;
    $('editorPane').style.flex = `1 1 ${pct}%`;
    $('pdfPane').style.flex = `1 1 ${100 - pct}%`;
  } else {
    const pct = Math.min(78, Math.max(22, ((e.clientX - area.left) / area.width) * 100));
    layoutSizes.splitPct = Math.round(pct * 10) / 10;
    $('editorPane').style.flex = `1 1 ${pct}%`;
    $('pdfPane').style.flex = `1 1 ${100 - pct}%`;
  }
}, () => {
  delete layoutSizes.splitPct;
  delete layoutSizes.splitPctV;
  $('editorPane').style.flex = '';
  $('pdfPane').style.flex = '';
});
makeResizer($('sidebarResizer'), e => {
  const activityW = $('activitybar').getBoundingClientRect().width || 52;
  const w = Math.min(460, Math.max(170, e.clientX - activityW));
  layoutSizes.sidebarW = Math.round(w);
  $('sidebar').style.width = w + 'px';
}, () => {
  delete layoutSizes.sidebarW;
  $('sidebar').style.width = '';
});
makeResizer($('logResizer'), e => {
  const h = Math.min(innerHeight * 0.65, Math.max(110, innerHeight - 26 - e.clientY));
  layoutSizes.logH = Math.round(h);
  $('logPanel').style.height = h + 'px';
}, () => {
  delete layoutSizes.logH;
  $('logPanel').style.height = '';
});
applyLayoutSizes();

function applyEditorSettings() {
  if (!editorView) return;
  editorView.dispatch({
    effects: [
      fontCompartment.reconfigure(EditorView.theme({
        '&': { fontSize: state.fontSize + 'px' },
        '.cm-content': { fontFamily: 'var(--font-mono)', caretColor: 'var(--cursor)' },
      })),
      wrapCompartment.reconfigure(state.wordWrap ? EditorView.lineWrapping : []),
      tabCompartment.reconfigure([EditorState.tabSize.of(state.tabSize), indentUnit.of(' '.repeat(state.tabSize))]),
    ],
  });
  // Los estados guardados de otros archivos se regeneran con los ajustes nuevos
  for (const [path, st] of editorStates) {
    if (path !== state.activePath) editorStates.delete(path);
  }
}
$('fontSize').addEventListener('input', e => {
  state.fontSize = Number(e.target.value);
  $('fontSizeVal').textContent = state.fontSize + ' px';
  applyEditorSettings(); scheduleSave();
});
$('wordWrap').addEventListener('change', e => {
  state.wordWrap = e.target.checked;
  applyEditorSettings(); scheduleSave();
});
$('tabSize').addEventListener('change', e => {
  state.tabSize = Number(e.target.value);
  applyEditorSettings(); scheduleSave();
});
$('searchInput').addEventListener('input', runSearch);
$('newFileBtn').addEventListener('click', () => newFile());
$('newFolderBtn').addEventListener('click', newFolder);
$('projectName').addEventListener('input', e => {
  state.projectName = e.target.value.trim() || 'mi-documento';
  renderTree(); renderWorkspaceTabs(); markModified();
});
$('engine').addEventListener('change', e => setEngine(e.target.value));
$('resetBtn').addEventListener('click', async () => {
  const rec = await createProjectRecord({
    name: 'mi-documento', templateId: 'ejemplo',
    templateName: 'Documento de ejemplo',
    files: {
      'main.tex': { kind: 'text', text: TEMPLATE },
      'refs.bib': { kind: 'text', text: BIB_TEMPLATE },
    },
    mainPath: 'main.tex',
  });
  await activateProjectRecord(rec);
  enterEditor();
  toast('Proyecto de ejemplo creado');
});
addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    $('paletteBackdrop').hidden ? openPalette() : closePalette();
  }
  if (e.key === 'Escape') { closePalette(); closeSheet(); }
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); compile(); }
  if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'f') {
    e.preventDefault();
    document.querySelector('[data-view="search"]').click();
    $('searchInput').focus();
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'j') {
    e.preventDefault();
    showLog($('logPanel').hidden);
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's' &&
      !e.target.closest?.('.cm-editor')) {
    e.preventDefault();
    saveProject();
    toast('Proyecto guardado en el dispositivo');
  }
});

// Lista única de atajos (cada acción, un solo atajo).
const SHORTCUTS = [
  ['Ctrl+Enter', 'Compilar el PDF'],
  ['Ctrl+S', 'Guardar el proyecto (también se guarda solo)'],
  ['Ctrl+K', 'Paleta de comandos'],
  ['Ctrl+F', 'Buscar y reemplazar en el archivo'],
  ['Ctrl+Shift+F', 'Buscar en todo el proyecto'],
  ['Ctrl+B / Ctrl+I / Ctrl+U', 'Negrita / cursiva / subrayado'],
  ['Ctrl+/', 'Comentar o descomentar'],
  ['Ctrl+Z / Ctrl+Y', 'Deshacer / rehacer'],
  ['Ctrl+J', 'Mostrar u ocultar el registro'],
  ['Alt+Shift+↓', 'Duplicar línea'],
  ['Tab / Shift+Tab', 'Sangría'],
  ['Ctrl+rueda o pellizco', 'Zoom del PDF centrado en el cursor o los dedos'],
  ['Doble toque en el PDF', 'Acercar centrado / volver a ajuste de ancho'],
  ['Clic central en una pestaña', 'Cerrar la pestaña'],
];
function openShortcuts() {
  openSheet('Atajos de teclado', body => {
    const table = document.createElement('table');
    table.className = 'shortcuts-table';
    for (const [keys, what] of SHORTCUTS) {
      const tr = document.createElement('tr');
      tr.innerHTML = `<td><kbd>${escapeHtml(keys)}</kbd></td><td>${escapeHtml(what)}</td>`;
      table.appendChild(tr);
    }
    body.appendChild(table);
  });
}
$('shortcutsBtn')?.addEventListener('click', openShortcuts);

// ---------- Pantalla de inicio (home) ----------
const TEMPLATE_ICONS = {
  'articulo-cientifico': '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h5M10 17h5"/><path d="m15.5 19.5 2 2 3.5-4"/>',
  'articulo': '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h5M10 17h5"/>',
  'libro': '<path d="M5 3h13a1 1 0 0 1 1 1v17H6a1 1 0 0 1-1-1z"/><path d="M5 18a1 1 0 0 1 1-1h13"/>',
  'recetario': '<path d="M6 3v7a2 2 0 0 0 2 2v9M6 3v4M10 3v4M8 12V3M18 3c-2 0-3 3-3 6 0 2 1 3 3 3v9"/>',
  'beamer': '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M12 16v3M8 21h8M7 12l3-3 3 2 4-4"/>',
  'informe': '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 12h5M10 16h5M10 20h3"/>',
  'carta': '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  'cv': '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
  'examen': '<path d="M7 3h7l5 5v13H7z"/><path d="m10 14 2 2 4-4"/>',
  'tarea': '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  'articulo-ieee': '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 4v16M6.5 8h2M6.5 12h2M15.5 8h2M15.5 12h2"/>',
  'en-blanco': '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5"/>',
};
function fmtDate(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  const hoy = new Date();
  const sameDay = d.toDateString() === hoy.toDateString();
  const ayer = new Date(hoy); ayer.setDate(hoy.getDate() - 1);
  const hora = d.toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' });
  if (sameDay) return `Hoy, ${hora}`;
  if (d.toDateString() === ayer.toDateString()) return `Ayer, ${hora}`;
  return d.toLocaleDateString('es', { day: 'numeric', month: 'short', year: 'numeric' });
}
function enterEditor() {
  state.view = 'editor';
  document.body.dataset.appView = 'editor';
  document.querySelectorAll('#bottomnav [data-mobile]').forEach(b =>
    b.classList.toggle('active', b.dataset.mobile === (isMobile() ? state.mobileView : 'editor')));
  if (editorView) setTimeout(() => editorView.requestMeasure(), 60);
  if (pdfViewer.doc) setTimeout(() => pdfViewer.render(), 60);
}
async function goHome() {
  snapshotCurrentSession();
  if (state.projectId) await saveProject();
  await refreshProjects();
  state.view = 'home';
  document.body.dataset.appView = 'home';
  document.querySelectorAll('#bottomnav [data-mobile]').forEach(b =>
    b.classList.toggle('active', b.dataset.mobile === 'inicio'));
  renderHome();
}
function projectCard(meta) {
  const card = document.createElement('div');
  card.className = 'project-card' + (meta.id === state.projectId ? ' current' : '');
  card.dataset.projectId = meta.id;
  const icon = TEMPLATE_ICONS[meta.templateId] || TEMPLATE_ICONS['en-blanco'];
  card.innerHTML = `
    <div class="project-card-icon"><svg viewBox="0 0 24 24">${icon}</svg></div>
    <div class="project-card-main">
      <h4>${escapeHtml(meta.name)}</h4>
      <p>${escapeHtml(meta.templateName || 'Proyecto')} · ${ENGINE_LABELS[meta.engine] || meta.engine}</p>
      <p class="project-meta">${meta.fileCount} archivo(s) · ${fmtSize(meta.size)} · ${fmtDate(meta.modifiedAt)}</p>
    </div>
    <button class="project-menu-btn" title="Opciones del proyecto" aria-label="Opciones">⋯</button>`;
  card.addEventListener('click', e => {
    if (e.target.closest('.project-menu-btn')) return;
    openProject(meta.id);
  });
  card.querySelector('.project-menu-btn').addEventListener('click', e => {
    e.stopPropagation();
    const r = e.currentTarget.getBoundingClientRect();
    contextMenu({ clientX: r.left - 190, clientY: r.bottom + 4 }, [
      { label: 'Abrir', action: () => openProject(meta.id) },
      { label: 'Renombrar…', action: async () => {
          const name = await modalPrompt({ title: 'Renombrar proyecto', value: meta.name, okLabel: 'Renombrar' });
          if (name) await renameProject(meta.id, name);
        } },
      { label: 'Duplicar', action: () => duplicateProject(meta.id) },
      { label: 'Exportar como .zip', action: () => exportProjectZip(meta.id) },
      '-',
      { label: 'Borrar proyecto', danger: true, action: () => deleteProject(meta.id) },
    ]);
  });
  return card;
}
function templateCard(tpl) {
  const card = document.createElement('button');
  card.className = 'home-template-card';
  card.dataset.template = tpl.id;
  card.innerHTML = `
    <span class="home-template-icon"><svg viewBox="0 0 24 24">${TEMPLATE_ICONS[tpl.id] || TEMPLATE_ICONS['en-blanco']}</svg></span>
    <span class="home-template-text"><b>${escapeHtml(tpl.name)}</b>
    <small>${escapeHtml(tpl.desc)}</small></span>
    ${tpl.featured ? '<span class="featured-badge">Destacada</span>' : ''}`;
  card.addEventListener('click', () => createFromTemplate(tpl));
  return card;
}
function renderHome() {
  const grid = $('projectGrid');
  if (!grid) return;
  const q = ($('homeSearch').value || '').trim().toLowerCase();
  const list = state.projects.filter(p =>
    !q || p.name.toLowerCase().includes(q)
      || (p.templateName || '').toLowerCase().includes(q));
  grid.innerHTML = '';
  if (!list.length) {
    grid.innerHTML = `<div class="home-empty">${state.projects.length
      ? 'Ningún proyecto coincide con la búsqueda.'
      : 'Todavía no tienes proyectos. Crea uno nuevo o elige una plantilla.'}</div>`;
  }
  for (const meta of list) grid.appendChild(projectCard(meta));
  $('homeProjectCount').textContent = state.projects.length
    ? `${state.projects.length} proyecto(s) en este dispositivo` : '';
  const tplHost = $('homeTemplateGrid');
  tplHost.innerHTML = '';
  const ordered = [...TEMPLATES].sort((a, b) =>
    (b.featured ? 1 : 0) - (a.featured ? 1 : 0));
  for (const tpl of ordered) tplHost.appendChild(templateCard(tpl));
}
$('homeSearch').addEventListener('input', renderHome);
$('homeNewBtn').addEventListener('click', async () => {
  const name = await modalPrompt({
    title: 'Nuevo proyecto',
    text: 'Nombre del proyecto. Empieza como documento en blanco; también puedes elegir una plantilla abajo.',
    value: 'Mi proyecto', okLabel: 'Crear',
  });
  if (name) await newBlankProject(name);
});
$('homeImportBtn').addEventListener('click', () => {
  state.pendingImportContext = 'home';
  pickFiles();
});
$('homeBtn').addEventListener('click', goHome);
document.querySelector('.brand').addEventListener('click', goHome);

// ---------- Arranque ----------
(async function init() {
  await initProjects();
  currentTheme = findTheme(state.themeId);
  applyThemeToCss(currentTheme);
  $('projectName').value = state.projectName;
  $('engine').value = state.engine;
  $('statusEngine').textContent = { pdflatex: 'pdfLaTeX', xelatex: 'XeLaTeX', lualatex: 'LuaLaTeX' }[state.engine];
  $('fontSize').value = state.fontSize;
  $('fontSizeVal').textContent = state.fontSize + ' px';
  $('wordWrap').checked = state.wordWrap;
  $('tabSize').value = String(state.tabSize);
  $('defaultEngine').value = state.engine;
  if ($('texSource')) $('texSource').value = state.texSource;
  if ($('shellEscape')) $('shellEscape').checked = state.shellEscape;
  setLayout('split');
  applyLayoutSizes();
  buildTools();
  buildMenuBar();
  buildFormatBar();
  renderThemeList();
  syncThemeSelect();
  renderOutline();
  renderStats();
  // Al abrir, pantalla de inicio con proyectos y plantillas.
  state.view = 'home';
  document.body.dataset.appView = 'home';
  document.body.dataset.mobileView = 'inicio';
  document.querySelectorAll('#bottomnav [data-mobile]').forEach(b =>
    b.classList.toggle('active', b.dataset.mobile === 'inicio'));
  renderHome();
  if (!isMobile() && innerWidth < 1024) $('sidebar').classList.add('hidden');
  setCompileStatus('Listo · compila 100 % local');
  window.__latermux = {
    compile, fetchTexStatus, openTermuxLibs, importFiles, showInEditor, setLayout, setMobileView, showSideView,
    setThemeById, applyTheme, importThemeXml, exportThemeXml, openCustomThemeEditor,
    insertSnippet, makeTable, makeMatrix, applyTemplate, openPalette, closePalette,
    renderOutline, documentStats, formatIndent, gotoLine,
    openEquationEditor, buildFormatBar, buildMenuBar,
    setEditorMode, renderVisual,
    get editorMode() { return state.editorMode; },
    goHome, enterEditor, openProject, createFromTemplate, newBlankProject,
    closeWorkspaceTab, renderWorkspaceTabs, openShortcuts,
    get openProjects() { return [...state.openProjects]; },
    duplicateProject, renameProject, deleteProject, exportProjectZip,
    refreshProjects, renderHome, saveProject,
    get view() { return state.view; },
    get projectId() { return state.projectId; },
    get projects() { return state.projects; },
    get themes() { return allThemes().map(th => ({ id: th.id, name: th.name, type: th.type, custom: !!th.custom })); },
    get currentThemeId() { return currentTheme.id; },
    get templates() { return TEMPLATES.map(t => t.id); },
    get mathCatalogCount() { return MATH_CATALOG_COUNT; },
    get lastPdfBytes() { return lastPdf ? lastPdf.length : 0; },
    get pdfPages() { return pdfViewer.pageCount; },
    get pdfScale() { return pdfViewer.scale; },
    get pdfFitWidth() { return pdfViewer.fitWidth; },
    pdfViewer,
    get editorView() { return editorView; },
    get files() { return [...state.files.keys()]; },
    get activePath() { return state.activePath; },
    state,
  };
  window.__ready = true;
})();
