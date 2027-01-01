//! Integración con el TeX de Termux.
//!
//! Dos fuentes de librerías, en este orden de búsqueda al compilar:
//! 1. Lo que el usuario instale/configure en Termux (TeX Live nativo vía
//!    texlive-installer, paquetes de tlmgr, su `~/texmf`, texmf-local,
//!    rutas extra de su configuración y fuentes del sistema).
//! 2. Las librerías incluidas en la app (motor BusyTeX extra + overlays
//!    de español/IEEEtran), que siempre están como base y respaldo.
//!
//! Nada hay que registrar a mano: cada consulta vuelve a mirar el disco,
//! así que un `tlmgr install algo` o un `.sty` nuevo en `~/texmf`
//! aparecen solos en LaTermuX.

use std::collections::BTreeSet;
use std::env;
use std::fs;
use std::io::Read;
use std::path::{Component, Path, PathBuf};
use std::process::{Command, Stdio};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

// ------------------------------------------------------------- configuración

#[derive(Debug, Clone)]
pub struct Config {
    /// "auto" | "incluido" | "nativo"
    pub motor: String,
    pub shell_escape: bool,
    pub texmf_extra: Vec<PathBuf>,
    pub puerto: Option<u16>,
    pub ruta: Option<PathBuf>,
}

impl Default for Config {
    fn default() -> Self {
        Config {
            motor: "auto".into(),
            shell_escape: false,
            texmf_extra: Vec::new(),
            puerto: None,
            ruta: None,
        }
    }
}

pub fn config_candidates(root: Option<&Path>) -> Vec<PathBuf> {
    let mut out = Vec::new();
    if let Ok(p) = env::var("LATEMUX_CONFIG") {
        out.push(PathBuf::from(p));
    }
    if let Ok(home) = env::var("HOME") {
        out.push(PathBuf::from(&home).join(".config/LaTermuX/config.toml"));
        out.push(PathBuf::from(&home).join("LaTermuX/config.toml"));
    }
    if let Some(r) = root {
        out.push(r.join("config.toml"));
    }
    out
}

/// Lee la primera configuración que exista. Formato TOML sencillo:
///   motor = "auto"            # auto | incluido | nativo
///   shell_escape = false
///   texmf_extra = ["~/mis-librerias", "/ruta/otra"]
///   puerto = 8765
pub fn load_config(root: Option<&Path>) -> Config {
    let mut cfg = Config::default();
    for path in config_candidates(root) {
        if let Ok(text) = fs::read_to_string(&path) {
            parse_config(&text, &mut cfg);
            cfg.ruta = Some(path);
            break;
        }
    }
    cfg
}

fn parse_config(text: &str, cfg: &mut Config) {
    for raw in text.lines() {
        let line = raw.split('#').next().unwrap_or("").trim();
        let Some((key, value)) = line.split_once('=') else { continue };
        let key = key.trim();
        let value = value.trim();
        match key {
            "motor" | "motor_preferido" | "engine" => {
                let v = unquote(value).to_ascii_lowercase();
                if ["auto", "incluido", "nativo"].contains(&v.as_str()) {
                    cfg.motor = v;
                }
            }
            "shell_escape" | "shell-escape" => {
                cfg.shell_escape = value == "true" || value == "si" || value == "sí";
            }
            "texmf_extra" | "rutas_texmf" | "texmf" => {
                cfg.texmf_extra = parse_string_list(value)
                    .into_iter()
                    .map(|s| expand_path(&s))
                    .collect();
            }
            "puerto" | "port" => cfg.puerto = value.parse::<u16>().ok(),
            _ => {}
        }
    }
}

fn unquote(s: &str) -> String {
    s.trim()
        .trim_matches(|c| c == '"' || c == '\'')
        .to_string()
}

fn parse_string_list(s: &str) -> Vec<String> {
    let inner = s.trim().trim_start_matches('[').trim_end_matches(']');
    inner
        .split(',')
        .map(|p| unquote(p))
        .filter(|p| !p.is_empty())
        .collect()
}

pub fn expand_path(s: &str) -> PathBuf {
    let mut out = s.to_string();
    if let Ok(home) = env::var("HOME") {
        if out == "~" {
            out = home.clone();
        } else if let Some(rest) = out.strip_prefix("~/") {
            out = format!("{home}/{rest}");
        }
        out = out.replace("$HOME", &home);
    }
    if let Ok(prefix) = env::var("PREFIX") {
        out = out.replace("$PREFIX", &prefix);
    }
    PathBuf::from(out)
}

pub const CONFIG_EXAMPLE: &str = "\
# Configuración de LaTermuX — ~/.config/LaTermuX/config.toml
# Todo lo que instales en Termux (tlmgr, ~/texmf, fuentes) se detecta
# solo; este archivo es solo para preferencias y rutas extra.

# Motor al compilar desde la interfaz:
#   \"auto\"     = TeX nativo de Termux si existe, si no el incluido
#   \"nativo\"   = siempre el TeX de Termux
#   \"incluido\" = siempre el motor incluido en la app
motor = \"auto\"

# Permitir shell-escape en compilación nativa (minted, etc.).
# Solo actívalo si confías en tus documentos: ejecuta comandos.
shell_escape = false

# Carpetas extra con librerías LaTeX (.sty, .cls, .bib, fuentes…).
# Se buscan antes que las incluidas. Ejemplo:
# texmf_extra = [\"~/mis-librerias-latex\", \"~/storage/shared/LaTeX-libs\"]
texmf_extra = []

# Puerto del servidor local (defecto 8765).
# puerto = 8765
";

pub fn create_config() -> Result<PathBuf, String> {
    let home = env::var("HOME").map_err(|_| "HOME no está definido".to_string())?;
    let path = PathBuf::from(home).join(".config/LaTermuX/config.toml");
    if path.exists() {
        return Ok(path);
    }
    if let Some(dir) = path.parent() {
        fs::create_dir_all(dir).map_err(|e| e.to_string())?;
    }
    fs::write(&path, CONFIG_EXAMPLE).map_err(|e| e.to_string())?;
    Ok(path)
}

// ------------------------------------------------------------- detección TeX

/// Busca un binario TeX en PATH y además donde Termux deja los suyos
/// ($PREFIX/bin/texlive), por si el shell no cargó profile.d.
pub fn which_tex(cmd: &str) -> Option<PathBuf> {
    let mut dirs: Vec<PathBuf> = Vec::new();
    if let Some(path) = env::var_os("PATH") {
        dirs.extend(env::split_paths(&path));
    }
    if let Ok(prefix) = env::var("PREFIX") {
        dirs.push(PathBuf::from(&prefix).join("bin/texlive"));
        dirs.push(PathBuf::from(&prefix).join("bin"));
    }
    if let Ok(home) = env::var("HOME") {
        // Instalaciones manuales tipo ~/texlive/2026/bin/aarch64-linux
        if let Ok(years) = fs::read_dir(PathBuf::from(&home).join("texlive")) {
            for y in years.flatten() {
                if let Ok(archs) = fs::read_dir(y.path().join("bin")) {
                    for a in archs.flatten() {
                        dirs.push(a.path());
                    }
                }
            }
        }
    }
    dirs.into_iter()
        .map(|d| d.join(cmd))
        .find(|p| p.is_file())
}

fn run_capture(cmd: &Path, args: &[&str]) -> Option<String> {
    let out = Command::new(cmd)
        .args(args)
        .env("PATH", tex_path_env())
        .stdin(Stdio::null())
        .output()
        .ok()?;
    let text = String::from_utf8_lossy(&out.stdout).into_owned();
    let text = if text.trim().is_empty() {
        String::from_utf8_lossy(&out.stderr).into_owned()
    } else {
        text
    };
    let first = text.lines().next().unwrap_or("").trim().to_string();
    if first.is_empty() {
        None
    } else {
        Some(first)
    }
}

fn tex_path_env() -> String {
    let mut parts: Vec<String> = Vec::new();
    if let Ok(prefix) = env::var("PREFIX") {
        parts.push(format!("{prefix}/bin/texlive"));
        parts.push(format!("{prefix}/bin"));
    }
    if let Ok(path) = env::var("PATH") {
        parts.push(path);
    }
    parts.join(":")
}

fn kpsewhich_var(var: &str) -> Option<PathBuf> {
    let kpse = which_tex("kpsewhich")?;
    let value = run_capture(&kpse, &[&format!("-var-value={var}")])?;
    if value.is_empty() || value.contains('{') {
        return None;
    }
    Some(expand_path(&value))
}

#[derive(Debug, Default)]
pub struct TexInfo {
    pub motores: Vec<(String, PathBuf, String)>, // nombre, ruta, versión
    pub herramientas: Vec<(String, Option<PathBuf>)>,
    pub texmf: Vec<(String, PathBuf)>,
    pub paquetes_tlmgr: Vec<String>,
    pub colecciones: Vec<String>,
    pub librerias_usuario: Vec<Library>,
    pub fuentes: Vec<String>,
}

#[derive(Debug, Clone)]
pub struct Library {
    pub nombre: String,
    pub tipo: String, // sty | cls | bst | bib | fd | def | ldf | cfg
    pub ruta: PathBuf,
    pub origen: String, // texmfhome | texmflocal | extra
}

pub fn detect(root: &Path, cfg: &Config) -> TexInfo {
    let mut info = TexInfo::default();
    for name in ["pdflatex", "xelatex", "lualatex"] {
        if let Some(p) = which_tex(name) {
            let version = run_capture(&p, &["--version"]).unwrap_or_default();
            info.motores.push((name.into(), p, version));
        }
    }
    for name in ["kpsewhich", "tlmgr", "latexmk", "biber", "bibtex", "mktexlsr", "fmtutil"] {
        info.herramientas.push((name.into(), which_tex(name)));
    }
    // Árboles texmf: primero lo que diga el propio TeX (kpsewhich),
    // luego los valores conocidos de Termux/TeX Live.
    let home = env::var("HOME").unwrap_or_default();
    let prefix = env::var("PREFIX").unwrap_or_default();
    let mut defaults: Vec<(&str, PathBuf)> =
        vec![("TEXMFHOME", PathBuf::from(&home).join("texmf"))];
    if !prefix.is_empty() {
        defaults.push((
            "TEXMFLOCAL",
            PathBuf::from(&prefix).join("share/texlive/texmf-local"),
        ));
        defaults.push(("TEXMFROOT", PathBuf::from(&prefix).join("share/texlive")));
    }
    for (var, fallback) in defaults {
        let from_env = env::var(var).ok().filter(|v| !v.is_empty()).map(|v| expand_path(&v));
        let path = kpsewhich_var(var).or(from_env).unwrap_or(fallback);
        info.texmf.push((var.into(), path));
    }
    if let Some(dist) = kpsewhich_var("TEXMFDIST") {
        info.texmf.push(("TEXMFDIST".into(), dist));
    }

    let (pkgs, cols) = tlmgr_packages(&info);
    info.paquetes_tlmgr = pkgs;
    info.colecciones = cols;

    // Librerías del usuario: lo que él añada a Termux aparece aquí.
    let mut seen = BTreeSet::new();
    let mut scan = |dir: &Path, origen: &str, info: &mut TexInfo| {
        let mut libs = Vec::new();
        scan_libraries(dir, origen, 0, &mut libs);
        for lib in libs {
            if seen.insert(lib.ruta.clone()) {
                info.librerias_usuario.push(lib);
            }
        }
    };
    for extra in &cfg.texmf_extra {
        scan(extra, "extra", &mut info);
    }
    for (var, path) in info.texmf.clone() {
        let origen = match var.as_str() {
            "TEXMFHOME" => "texmfhome",
            "TEXMFLOCAL" => "texmflocal",
            _ => continue,
        };
        scan(&path, origen, &mut info);
    }
    info.librerias_usuario
        .sort_by(|a, b| a.nombre.cmp(&b.nombre).then(a.tipo.cmp(&b.tipo)));

    info.fuentes = scan_fonts(&home, &prefix, cfg);
    let _ = root;
    info
}

const LIB_EXTS: [&str; 8] = ["sty", "cls", "bst", "bib", "fd", "def", "ldf", "cfg"];

fn scan_libraries(dir: &Path, origen: &str, depth: usize, out: &mut Vec<Library>) {
    if depth > 6 || out.len() > 5000 {
        return;
    }
    let Ok(entries) = fs::read_dir(dir) else { return };
    for entry in entries.flatten() {
        let path = entry.path();
        if path.is_dir() {
            scan_libraries(&path, origen, depth + 1, out);
        } else if let Some(ext) = path.extension().and_then(|e| e.to_str()) {
            let ext = ext.to_ascii_lowercase();
            if LIB_EXTS.contains(&ext.as_str()) {
                if let Some(stem) = path.file_stem().and_then(|s| s.to_str()) {
                    out.push(Library {
                        nombre: stem.to_string(),
                        tipo: ext,
                        ruta: path,
                        origen: origen.into(),
                    });
                }
            }
        }
    }
}

fn scan_fonts(home: &str, prefix: &str, cfg: &Config) -> Vec<String> {
    let mut names = BTreeSet::new();
    let mut dirs = vec![
        PathBuf::from(home).join(".fonts"),
        PathBuf::from(home).join("texmf/fonts"),
        PathBuf::from(prefix).join("share/fonts"),
    ];
    dirs.extend(cfg.texmf_extra.iter().cloned());
    for dir in dirs {
        collect_fonts(&dir, 0, &mut names);
    }
    names.into_iter().take(2000).collect()
}

fn collect_fonts(dir: &Path, depth: usize, out: &mut BTreeSet<String>) {
    if depth > 5 || out.len() > 2000 {
        return;
    }
    let Ok(entries) = fs::read_dir(dir) else { return };
    for entry in entries.flatten() {
        let path = entry.path();
        if path.is_dir() {
            collect_fonts(&path, depth + 1, out);
        } else if let Some(ext) = path.extension().and_then(|e| e.to_str()) {
            if ["ttf", "otf", "woff", "woff2"].contains(&ext.to_ascii_lowercase().as_str()) {
                if let Some(name) = path.file_name().and_then(|s| s.to_str()) {
                    out.insert(name.to_string());
                }
            }
        }
    }
}

/// Paquetes instalados con tlmgr, leídos de texlive.tlpdb (sin ejecutar
/// tlmgr, que es lento). Si el usuario instala algo nuevo, la próxima
/// consulta ya lo trae.
fn tlmgr_packages(info: &TexInfo) -> (Vec<String>, Vec<String>) {
    let mut candidates: Vec<PathBuf> = Vec::new();
    if let Ok(v) = env::var("TEXMFROOT") {
        candidates.push(PathBuf::from(v).join("tlpkg/texlive.tlpdb"));
    }
    for (var, path) in &info.texmf {
        match var.as_str() {
            "TEXMFROOT" => {
                candidates.push(path.join("tlpkg/texlive.tlpdb"));
                if let Ok(years) = fs::read_dir(path) {
                    for y in years.flatten() {
                        candidates.push(y.path().join("tlpkg/texlive.tlpdb"));
                    }
                }
            }
            "TEXMFDIST" => {
                if let Some(parent) = path.parent() {
                    candidates.push(parent.join("tlpkg/texlive.tlpdb"));
                }
            }
            _ => {}
        }
    }
    for cand in candidates {
        if let Ok(text) = fs::read_to_string(&cand) {
            return parse_tlpdb(&text);
        }
    }
    (Vec::new(), Vec::new())
}

fn parse_tlpdb(text: &str) -> (Vec<String>, Vec<String>) {
    let mut pkgs = Vec::new();
    let mut cols = Vec::new();
    let mut name: Option<String> = None;
    for line in text.lines() {
        if let Some(n) = line.strip_prefix("name ") {
            name = Some(n.trim().to_string());
        } else if let Some(cat) = line.strip_prefix("category ") {
            if let Some(n) = name.take() {
                match cat.trim() {
                    "Package" => pkgs.push(n),
                    "Collection" | "Scheme" => cols.push(n),
                    _ => {}
                }
            }
        }
    }
    pkgs.sort();
    cols.sort();
    (pkgs, cols)
}

impl TexInfo {
    pub fn native_available(&self) -> bool {
        !self.motores.is_empty()
    }
    pub fn has_engine(&self, engine: &str) -> bool {
        self.motores.iter().any(|(n, _, _)| n == engine)
    }
}

// ------------------------------------------------------------- JSON mínimo

pub fn json_escape(s: &str) -> String {
    let mut out = String::with_capacity(s.len() + 2);
    for c in s.chars() {
        match c {
            '"' => out.push_str("\\\""),
            '\\' => out.push_str("\\\\"),
            '\n' => out.push_str("\\n"),
            '\r' => out.push_str("\\r"),
            '\t' => out.push_str("\\t"),
            c if (c as u32) < 0x20 => out.push_str(&format!("\\u{:04x}", c as u32)),
            c => out.push(c),
        }
    }
    out
}

fn json_str(s: &str) -> String {
    format!("\"{}\"", json_escape(s))
}

fn json_str_list(items: &[String]) -> String {
    let inner: Vec<String> = items.iter().map(|s| json_str(s)).collect();
    format!("[{}]", inner.join(","))
}

pub fn config_json(cfg: &Config) -> String {
    let extras: Vec<String> = cfg
        .texmf_extra
        .iter()
        .map(|p| p.display().to_string())
        .collect();
    format!(
        "{{\"motor\":{},\"shellEscape\":{},\"texmfExtra\":{},\"puerto\":{},\"ruta\":{}}}",
        json_str(&cfg.motor),
        cfg.shell_escape,
        json_str_list(&extras),
        cfg.puerto.map(|p| p.to_string()).unwrap_or_else(|| "null".into()),
        cfg.ruta
            .as_ref()
            .map(|p| json_str(&p.display().to_string()))
            .unwrap_or_else(|| "null".into()),
    )
}

pub fn status_json(root: &Path) -> String {
    let cfg = load_config(Some(root));
    let info = detect(root, &cfg);
    let motores: Vec<String> = info
        .motores
        .iter()
        .map(|(n, p, v)| {
            format!(
                "{{\"nombre\":{},\"ruta\":{},\"version\":{}}}",
                json_str(n),
                json_str(&p.display().to_string()),
                json_str(v)
            )
        })
        .collect();
    let herramientas: Vec<String> = info
        .herramientas
        .iter()
        .map(|(n, p)| {
            format!(
                "{{\"nombre\":{},\"ruta\":{}}}",
                json_str(n),
                p.as_ref()
                    .map(|p| json_str(&p.display().to_string()))
                    .unwrap_or_else(|| "null".into())
            )
        })
        .collect();
    let texmf: Vec<String> = info
        .texmf
        .iter()
        .map(|(n, p)| {
            format!(
                "{{\"nombre\":{},\"ruta\":{},\"existe\":{}}}",
                json_str(n),
                json_str(&p.display().to_string()),
                p.is_dir()
            )
        })
        .collect();
    let libs: Vec<String> = info
        .librerias_usuario
        .iter()
        .map(|l| {
            format!(
                "{{\"nombre\":{},\"tipo\":{},\"ruta\":{},\"origen\":{}}}",
                json_str(&l.nombre),
                json_str(&l.tipo),
                json_str(&l.ruta.display().to_string()),
                json_str(&l.origen)
            )
        })
        .collect();
    let incluido_ok = root.join("core/busytex/texlive-extra.data").is_file();
    format!(
        "{{\"incluido\":{{\"disponible\":{incluido_ok},\"motor\":\"BusyTeX · TeX Live 2026 extra\",\
         \"overlays\":[\"babel-spanish\",\"IEEEtran\"]}},\
         \"nativo\":{{\"disponible\":{},\"motores\":[{}],\"herramientas\":[{}],\"texmf\":[{}],\
         \"paquetesTlmgr\":{},\"colecciones\":{},\"libreriasUsuario\":[{}],\"fuentes\":{}}},\
         \"config\":{}}}",
        info.native_available(),
        motores.join(","),
        herramientas.join(","),
        texmf.join(","),
        json_str_list(&info.paquetes_tlmgr),
        json_str_list(&info.colecciones),
        libs.join(","),
        json_str_list(&info.fuentes),
        config_json(&cfg),
    )
}

pub fn paquetes_text(root: &Path) -> String {
    let cfg = load_config(Some(root));
    let info = detect(root, &cfg);
    let mut out = String::new();
    out.push_str("Librerías LaTeX en LaTermuX\n\n");
    out.push_str("[Base incluida en la app]\n");
    out.push_str("  BusyTeX · TeX Live 2026 extra (pdfLaTeX/XeLaTeX/LuaLaTeX, BibTeX, Biber)\n");
    out.push_str("  Overlays: babel-spanish, IEEEtran\n\n");
    out.push_str("[TeX nativo de Termux]\n");
    if info.motores.is_empty() {
        out.push_str("  No detectado. Instálalo con:\n");
        out.push_str("    pkg install texlive-installer && termux-install-tl\n");
    } else {
        for (n, p, v) in &info.motores {
            out.push_str(&format!("  {n}: {} ({v})\n", p.display()));
        }
    }
    for (n, p) in &info.texmf {
        out.push_str(&format!(
            "  {n}: {}{}\n",
            p.display(),
            if p.is_dir() { "" } else { " (no existe todavía)" }
        ));
    }
    out.push_str(&format!(
        "\n[Paquetes tlmgr instalados: {}]\n",
        info.paquetes_tlmgr.len()
    ));
    if !info.paquetes_tlmgr.is_empty() {
        out.push_str(&format!("  {}\n", info.paquetes_tlmgr.join(", ")));
    }
    out.push_str(&format!(
        "\n[Tus librerías (~/texmf, texmf-local, rutas extra): {}]\n",
        info.librerias_usuario.len()
    ));
    for l in &info.librerias_usuario {
        out.push_str(&format!("  {}.{}  [{}]  {}\n", l.nombre, l.tipo, l.origen, l.ruta.display()));
    }
    if info.librerias_usuario.is_empty() {
        out.push_str("  Ninguna todavía. Copia un .sty/.cls a ~/texmf/tex/latex/ y aparecerá solo.\n");
    }
    out.push_str(&format!("\n[Fuentes detectadas: {}]\n", info.fuentes.len()));
    out.push_str(&format!(
        "\nConfiguración: motor={}, shell_escape={}, archivo={}\n",
        cfg.motor,
        cfg.shell_escape,
        cfg.ruta
            .map(|p| p.display().to_string())
            .unwrap_or_else(|| "(sin archivo; crea uno con `LaTermuX config --crear`)".into())
    ));
    out
}

// ------------------------------------------------- parser JSON (para la API)

#[derive(Debug, Clone)]
pub enum Json {
    Null,
    Bool(bool),
    Num(f64),
    Str(String),
    Arr(Vec<Json>),
    Obj(Vec<(String, Json)>),
}

impl Json {
    pub fn get(&self, key: &str) -> Option<&Json> {
        match self {
            Json::Obj(pairs) => pairs.iter().find(|(k, _)| k == key).map(|(_, v)| v),
            _ => None,
        }
    }
    pub fn as_str(&self) -> Option<&str> {
        match self {
            Json::Str(s) => Some(s),
            _ => None,
        }
    }
    pub fn as_bool(&self) -> bool {
        matches!(self, Json::Bool(true))
    }
    pub fn as_arr(&self) -> &[Json] {
        match self {
            Json::Arr(a) => a,
            _ => &[],
        }
    }
}

pub fn parse_json(text: &str) -> Result<Json, String> {
    let bytes: Vec<char> = text.chars().collect();
    let mut pos = 0usize;
    let value = parse_value(&bytes, &mut pos)?;
    skip_ws(&bytes, &mut pos);
    if pos != bytes.len() {
        return Err("JSON con contenido extra".into());
    }
    Ok(value)
}

fn skip_ws(b: &[char], pos: &mut usize) {
    while *pos < b.len() && b[*pos].is_whitespace() {
        *pos += 1;
    }
}

fn parse_value(b: &[char], pos: &mut usize) -> Result<Json, String> {
    skip_ws(b, pos);
    match b.get(*pos) {
        Some('{') => {
            *pos += 1;
            let mut pairs = Vec::new();
            skip_ws(b, pos);
            if b.get(*pos) == Some(&'}') {
                *pos += 1;
                return Ok(Json::Obj(pairs));
            }
            loop {
                let key = match parse_value(b, pos)? {
                    Json::Str(s) => s,
                    _ => return Err("clave JSON no es texto".into()),
                };
                skip_ws(b, pos);
                if b.get(*pos) != Some(&':') {
                    return Err("falta ':' en JSON".into());
                }
                *pos += 1;
                let value = parse_value(b, pos)?;
                pairs.push((key, value));
                skip_ws(b, pos);
                match b.get(*pos) {
                    Some(',') => *pos += 1,
                    Some('}') => {
                        *pos += 1;
                        return Ok(Json::Obj(pairs));
                    }
                    _ => return Err("objeto JSON mal cerrado".into()),
                }
            }
        }
        Some('[') => {
            *pos += 1;
            let mut items = Vec::new();
            skip_ws(b, pos);
            if b.get(*pos) == Some(&']') {
                *pos += 1;
                return Ok(Json::Arr(items));
            }
            loop {
                items.push(parse_value(b, pos)?);
                skip_ws(b, pos);
                match b.get(*pos) {
                    Some(',') => *pos += 1,
                    Some(']') => {
                        *pos += 1;
                        return Ok(Json::Arr(items));
                    }
                    _ => return Err("arreglo JSON mal cerrado".into()),
                }
            }
        }
        Some('"') => Ok(Json::Str(parse_string(b, pos)?)),
        Some('t') => expect_word(b, pos, "true").map(|_| Json::Bool(true)),
        Some('f') => expect_word(b, pos, "false").map(|_| Json::Bool(false)),
        Some('n') => expect_word(b, pos, "null").map(|_| Json::Null),
        Some(_) => {
            let start = *pos;
            while *pos < b.len()
                && (b[*pos].is_ascii_digit() || "-+.eE".contains(b[*pos]))
            {
                *pos += 1;
            }
            let s: String = b[start..*pos].iter().collect();
            s.parse::<f64>()
                .map(Json::Num)
                .map_err(|_| "número JSON inválido".to_string())
        }
        None => Err("JSON vacío".into()),
    }
}

fn expect_word(b: &[char], pos: &mut usize, word: &str) -> Result<(), String> {
    for c in word.chars() {
        if b.get(*pos) != Some(&c) {
            return Err(format!("se esperaba {word}"));
        }
        *pos += 1;
    }
    Ok(())
}

fn parse_string(b: &[char], pos: &mut usize) -> Result<String, String> {
    if b.get(*pos) != Some(&'"') {
        return Err("se esperaba texto JSON".into());
    }
    *pos += 1;
    let mut out = String::new();
    loop {
        let c = *b.get(*pos).ok_or("texto JSON sin cerrar")?;
        *pos += 1;
        match c {
            '"' => return Ok(out),
            '\\' => {
                let e = *b.get(*pos).ok_or("escape JSON incompleto")?;
                *pos += 1;
                match e {
                    '"' => out.push('"'),
                    '\\' => out.push('\\'),
                    '/' => out.push('/'),
                    'b' => out.push('\u{0008}'),
                    'f' => out.push('\u{000c}'),
                    'n' => out.push('\n'),
                    'r' => out.push('\r'),
                    't' => out.push('\t'),
                    'u' => {
                        let hex: String = b
                            .get(*pos..*pos + 4)
                            .ok_or("\\u incompleto")?
                            .iter()
                            .collect();
                        *pos += 4;
                        let mut code =
                            u32::from_str_radix(&hex, 16).map_err(|_| "\\u inválido")?;
                        // Par sustituto (emoji y demás fuera del BMP).
                        if (0xD800..0xDC00).contains(&code)
                            && b.get(*pos) == Some(&'\\')
                            && b.get(*pos + 1) == Some(&'u')
                        {
                            let hex2: String = b
                                .get(*pos + 2..*pos + 6)
                                .ok_or("\\u incompleto")?
                                .iter()
                                .collect();
                            if let Ok(low) = u32::from_str_radix(&hex2, 16) {
                                if (0xDC00..0xE000).contains(&low) {
                                    code = 0x10000 + ((code - 0xD800) << 10) + (low - 0xDC00);
                                    *pos += 6;
                                }
                            }
                        }
                        out.push(char::from_u32(code).unwrap_or('\u{fffd}'));
                    }
                    _ => return Err("escape JSON inválido".into()),
                }
            }
            c => out.push(c),
        }
    }
}

// ------------------------------------------------------------- base64

const B64: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

pub fn base64_encode(data: &[u8]) -> String {
    let mut out = String::with_capacity(data.len().div_ceil(3) * 4);
    for chunk in data.chunks(3) {
        let b = [chunk[0], *chunk.get(1).unwrap_or(&0), *chunk.get(2).unwrap_or(&0)];
        out.push(B64[(b[0] >> 2) as usize] as char);
        out.push(B64[(((b[0] & 3) << 4) | (b[1] >> 4)) as usize] as char);
        out.push(if chunk.len() > 1 {
            B64[(((b[1] & 15) << 2) | (b[2] >> 6)) as usize] as char
        } else {
            '='
        });
        out.push(if chunk.len() > 2 {
            B64[(b[2] & 63) as usize] as char
        } else {
            '='
        });
    }
    out
}

pub fn base64_decode(s: &str) -> Result<Vec<u8>, String> {
    let mut table = [255u8; 256];
    for (i, c) in B64.iter().enumerate() {
        table[*c as usize] = i as u8;
    }
    let clean: Vec<u8> = s.bytes().filter(|b| !b.is_ascii_whitespace()).collect();
    let mut out = Vec::with_capacity(clean.len() * 3 / 4);
    for chunk in clean.chunks(4) {
        if chunk.len() < 2 {
            return Err("base64 incompleto".into());
        }
        let mut vals = [0u8; 4];
        let mut pad = 0;
        for (i, c) in chunk.iter().enumerate() {
            if *c == b'=' {
                pad += 1;
            } else {
                let v = table[*c as usize];
                if v == 255 {
                    return Err("base64 inválido".into());
                }
                vals[i] = v;
            }
        }
        out.push((vals[0] << 2) | (vals[1] >> 4));
        if pad < 2 && chunk.len() > 2 {
            out.push(((vals[1] & 15) << 4) | (vals[2] >> 2));
        }
        if pad < 1 && chunk.len() > 3 {
            out.push(((vals[2] & 3) << 6) | vals[3]);
        }
    }
    Ok(out)
}

// ------------------------------------------------- compilación nativa (API)

pub struct CompileResult {
    pub success: bool,
    pub exit_code: i32,
    pub log: String,
    pub pdf: Option<Vec<u8>>,
}

fn safe_rel_path(p: &str) -> Option<PathBuf> {
    let path = Path::new(p);
    if p.is_empty()
        || path
            .components()
            .any(|c| matches!(c, Component::ParentDir | Component::RootDir | Component::Prefix(_)))
    {
        return None;
    }
    Some(path.to_path_buf())
}

pub fn compile_native(
    root: &Path,
    engine: &str,
    main_path: &str,
    files: Vec<(String, Vec<u8>)>,
    shell_escape_req: bool,
) -> CompileResult {
    let fail = |msg: String| CompileResult {
        success: false,
        exit_code: 1,
        log: msg,
        pdf: None,
    };
    if !["pdflatex", "xelatex", "lualatex"].contains(&engine) {
        return fail(format!("Motor no válido: {engine}"));
    }
    let Some(engine_path) = which_tex(engine) else {
        return fail(format!(
            "{engine} no está instalado en Termux.\nInstálalo con:\n  pkg install texlive-installer && termux-install-tl"
        ));
    };
    let Some(main_rel) = safe_rel_path(main_path) else {
        return fail("Ruta principal inválida".into());
    };
    let cfg = load_config(Some(root));
    let shell_escape = shell_escape_req && cfg.shell_escape;

    // Carpeta temporal de trabajo.
    let stamp = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(0);
    let base = env::var("TMPDIR")
        .map(PathBuf::from)
        .unwrap_or_else(|_| PathBuf::from("/tmp"));
    let work = base.join(format!("latermux-{}-{stamp}", std::process::id()));
    if let Err(e) = fs::create_dir_all(&work) {
        return fail(format!("No pude crear la carpeta temporal: {e}"));
    }
    let result = compile_in(&work, root, &cfg, &engine_path, engine, &main_rel, files, shell_escape);
    let _ = fs::remove_dir_all(&work);
    result
}

#[allow(clippy::too_many_arguments)]
fn compile_in(
    work: &Path,
    root: &Path,
    cfg: &Config,
    engine_path: &Path,
    engine: &str,
    main_rel: &Path,
    files: Vec<(String, Vec<u8>)>,
    shell_escape: bool,
) -> CompileResult {
    let fail = |msg: String| CompileResult {
        success: false,
        exit_code: 1,
        log: msg,
        pdf: None,
    };
    let mut total: usize = 0;
    for (path, data) in &files {
        total += data.len();
        if total > 128 * 1024 * 1024 {
            return fail("El proyecto supera 128 MB".into());
        }
        let Some(rel) = safe_rel_path(path) else {
            return fail(format!("Ruta inválida en el proyecto: {path}"));
        };
        let dest = work.join(&rel);
        if let Some(dir) = dest.parent() {
            if let Err(e) = fs::create_dir_all(dir) {
                return fail(format!("No pude crear carpetas: {e}"));
            }
        }
        if let Err(e) = fs::write(&dest, data) {
            return fail(format!("No pude escribir {path}: {e}"));
        }
    }
    if !work.join(main_rel).is_file() {
        return fail(format!("No llegó el archivo principal {}", main_rel.display()));
    }

    // Orden de búsqueda: rutas extra del usuario, luego el TeX de Termux
    // (doble ':' inserta la búsqueda por defecto de kpathsea: tlmgr,
    // ~/texmf, texmf-local…), y al final los overlays incluidos en la app
    // como respaldo (español, IEEEtran) si Termux no los trae.
    let mut inputs: Vec<String> = cfg
        .texmf_extra
        .iter()
        .map(|p| format!("{}//", p.display()))
        .collect();
    inputs.push(String::new()); // ':' extra = búsqueda por defecto
    let base_overlay = root.join("texmf-local");
    let texinputs = format!(
        "{}:{}//",
        inputs.join(":"),
        base_overlay.display()
    );

    let mut envs: Vec<(String, String)> = vec![
        ("PATH".into(), tex_path_env()),
        ("TEXINPUTS".into(), texinputs.clone()),
        ("BSTINPUTS".into(), texinputs.clone()),
        ("BIBINPUTS".into(), texinputs),
    ];
    if env::var_os("OSFONTDIR").is_none() {
        if let Ok(prefix) = env::var("PREFIX") {
            let fonts = PathBuf::from(&prefix).join("share/fonts");
            if fonts.is_dir() {
                envs.push(("OSFONTDIR".into(), format!("{}//", fonts.display())));
            }
        }
    }

    let main_arg = main_rel.display().to_string();
    let mut log = String::new();
    let mut exit_code = 0;

    let run = |cmd: &Path, args: &[String], log: &mut String| -> i32 {
        match run_with_timeout(cmd, args, work, &envs, Duration::from_secs(300)) {
            Ok((code, out)) => {
                log.push_str(&out);
                code
            }
            Err(e) => {
                log.push_str(&format!("\n[LaTermuX] {e}\n"));
                1
            }
        }
    };

    if let Some(latexmk) = which_tex("latexmk") {
        let flag = match engine {
            "xelatex" => "-xelatex",
            "lualatex" => "-lualatex",
            _ => "-pdf",
        };
        let mut args = vec![
            flag.to_string(),
            "-interaction=nonstopmode".into(),
            "-halt-on-error".into(),
            "-file-line-error".into(),
        ];
        if shell_escape {
            args.push("-shell-escape".into());
        }
        args.push(main_arg.clone());
        log.push_str(&format!("[LaTermuX] latexmk {flag} {main_arg} (TeX nativo de Termux)\n"));
        exit_code = run(&latexmk, &args, &mut log);
    } else {
        let mut args = vec![
            "-interaction=nonstopmode".to_string(),
            "-halt-on-error".into(),
            "-file-line-error".into(),
        ];
        if shell_escape {
            args.push("-shell-escape".into());
        }
        args.push(main_arg.clone());
        log.push_str(&format!("[LaTermuX] {engine} {main_arg} (TeX nativo de Termux)\n"));
        exit_code = run(engine_path, &args, &mut log);
        if exit_code == 0 {
            // Bibliografía si hace falta, y dos pasadas más.
            let stem = main_rel.file_stem().and_then(|s| s.to_str()).unwrap_or("main");
            let bcf = work.join(format!("{stem}.bcf"));
            let aux = work.join(format!("{stem}.aux"));
            let aux_text = fs::read_to_string(&aux).unwrap_or_default();
            if bcf.is_file() {
                if let Some(biber) = which_tex("biber") {
                    exit_code = run(&biber, &[stem.to_string()], &mut log);
                }
            } else if aux_text.contains("\\bibdata") {
                if let Some(bibtex) = which_tex("bibtex") {
                    exit_code = run(&bibtex, &[stem.to_string()], &mut log);
                }
            }
            for _ in 0..2 {
                if exit_code != 0 {
                    break;
                }
                exit_code = run(engine_path, &args, &mut log);
            }
        }
    }

    // Log de LaTeX al final, recortado a algo razonable.
    let stem = main_rel.file_stem().and_then(|s| s.to_str()).unwrap_or("main");
    if let Ok(tex_log) = fs::read_to_string(work.join(format!("{stem}.log"))) {
        log.push_str("\n----- log de LaTeX -----\n");
        let tail: String = tex_log
            .chars()
            .rev()
            .take(120_000)
            .collect::<Vec<_>>()
            .into_iter()
            .rev()
            .collect();
        log.push_str(&tail);
    }
    let pdf = fs::read(work.join(format!("{stem}.pdf"))).ok();
    CompileResult {
        success: exit_code == 0 && pdf.is_some(),
        exit_code,
        log,
        pdf,
    }
}

fn run_with_timeout(
    cmd: &Path,
    args: &[String],
    cwd: &Path,
    envs: &[(String, String)],
    timeout: Duration,
) -> Result<(i32, String), String> {
    let mut command = Command::new(cmd);
    command
        .args(args)
        .current_dir(cwd)
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    for (k, v) in envs {
        command.env(k, v);
    }
    let mut child = command
        .spawn()
        .map_err(|e| format!("no pude ejecutar {}: {e}", cmd.display()))?;
    let mut out_pipe = child.stdout.take();
    let mut err_pipe = child.stderr.take();
    let out_thread = std::thread::spawn(move || {
        let mut s = String::new();
        if let Some(p) = out_pipe.as_mut() {
            let _ = p.read_to_string(&mut s);
        }
        s
    });
    let err_thread = std::thread::spawn(move || {
        let mut s = String::new();
        if let Some(p) = err_pipe.as_mut() {
            let _ = p.read_to_string(&mut s);
        }
        s
    });
    let start = Instant::now();
    let code = loop {
        match child.try_wait() {
            Ok(Some(status)) => break status.code().unwrap_or(1),
            Ok(None) => {
                if start.elapsed() > timeout {
                    let _ = child.kill();
                    let _ = child.wait();
                    break 124;
                }
                std::thread::sleep(Duration::from_millis(100));
            }
            Err(e) => return Err(format!("error esperando el compilador: {e}")),
        }
    };
    let mut text = out_thread.join().unwrap_or_default();
    let err = err_thread.join().unwrap_or_default();
    if !err.trim().is_empty() {
        text.push_str("\n");
        text.push_str(&err);
    }
    if code == 124 {
        text.push_str("\n[LaTermuX] compilación detenida por tiempo (300 s)\n");
    }
    Ok((code, text))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn config_parse() {
        let mut cfg = Config::default();
        parse_config(
            "motor = \"nativo\"\nshell_escape = true\ntexmf_extra = [\"~/libs\", \"/tmp/x\"]\npuerto = 9000\n",
            &mut cfg,
        );
        assert_eq!(cfg.motor, "nativo");
        assert!(cfg.shell_escape);
        assert_eq!(cfg.texmf_extra.len(), 2);
        assert_eq!(cfg.puerto, Some(9000));
    }

    #[test]
    fn tlpdb_parse() {
        let (pkgs, cols) = parse_tlpdb(
            "name tikz\ncategory Package\n\nname collection-latex\ncategory Collection\n\nname scheme-full\ncategory Scheme\n",
        );
        assert_eq!(pkgs, vec!["tikz"]);
        assert_eq!(cols.len(), 2);
    }

    #[test]
    fn json_and_base64_roundtrip() {
        let v = parse_json("{\"a\":[1,\"á\\u00e9\",true,null]}").unwrap();
        assert_eq!(v.get("a").unwrap().as_arr().len(), 4);
        let data = b"LaTermuX \x00\xff pdf";
        assert_eq!(base64_decode(&base64_encode(data)).unwrap(), data);
    }

    #[test]
    fn safe_paths() {
        assert!(safe_rel_path("cap/main.tex").is_some());
        assert!(safe_rel_path("../fuera.tex").is_none());
        assert!(safe_rel_path("/etc/passwd").is_none());
    }
}
