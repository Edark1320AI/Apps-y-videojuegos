//! LaTermuX — base en Rust (solo biblioteca estándar, cero crates).
//!
//! Un solo comando, `LaTermuX`, levanta un servidor local en 127.0.0.1 y
//! abre la interfaz en el navegador (Android o el de XFCE4 si hay DISPLAY).
//! La interfaz es HTML/CSS/JS; Rust se encarga del proceso, los archivos,
//! detectar el motor TeX nativo de Termux y compilar desde terminal.

use std::env;
use std::ffi::OsString;
use std::fs::File;
use std::io::{self, Read, Write};
use std::net::{TcpListener, TcpStream};
use std::path::{Component, Path, PathBuf};
use std::process::{exit, Command, Stdio};
use std::thread;
use std::time::Duration;

mod tex;

const VERSION: &str = env!("CARGO_PKG_VERSION");
const DEFAULT_PORT: u16 = 8765;
const HEALTH_PATH: &str = "/__latermux_health";

fn main() {
    let args: Vec<String> = env::args().skip(1).collect();
    let code = run(&args);
    exit(code);
}

fn run(args: &[String]) -> i32 {
    match args.first().map(|s| s.as_str()) {
        None => serve(&[]),
        Some("serve") | Some("abrir") => serve(&args[1..]),
        Some("doctor") | Some("diagnostico") => doctor(&args[1..]),
        Some("compile") | Some("compilar") => compile(&args[1..]),
        Some("paquetes") | Some("librerias") | Some("librerías") => paquetes(&args[1..]),
        Some("config") | Some("configuracion") | Some("configuración") => config_cmd(&args[1..]),
        Some("--help") | Some("-h") | Some("help") | Some("ayuda") => {
            print_help();
            0
        }
        Some("--version") | Some("-V") | Some("version") => {
            println!("LaTermuX {VERSION}");
            0
        }
        Some(flag) if flag.starts_with('-') => serve(args),
        Some(other) => {
            eprintln!("LaTermuX: comando no reconocido: {other}\n");
            print_help();
            2
        }
    }
}

fn print_help() {
    println!(
        "LaTermuX {VERSION} — editor y compilador LaTeX local para Termux\n\
         \n\
         Uso:\n\
         \x20 LaTermuX                 Abre la interfaz (servidor local + navegador)\n\
         \x20 LaTermuX --no-open       Solo levanta el servidor, sin abrir navegador\n\
         \x20 LaTermuX --port 9000     Usa otro puerto (defecto {DEFAULT_PORT})\n\
         \x20 LaTermuX doctor          Revisa motor TeX, navegador y archivos\n\
         \x20 LaTermuX paquetes        Librerías: incluidas + TeX de Termux + tuyas\n\
         \x20 LaTermuX config          Tu configuración (--crear la crea)\n\
         \x20 LaTermuX compile doc.tex Compila con el TeX nativo de Termux\n\
         \x20 LaTermuX --help          Esta ayuda\n\
         \n\
         La interfaz vive en http://127.0.0.1:{DEFAULT_PORT}/ y solo escucha\n\
         en este dispositivo. Ctrl+C detiene el servidor."
    );
}

// ---------------------------------------------------------------- raíz

/// Carpeta que contiene web/, core/, texmf-local/ y temas/.
fn find_root(explicit: Option<&Path>) -> Option<PathBuf> {
    let mut candidates: Vec<PathBuf> = Vec::new();
    if let Some(p) = explicit {
        candidates.push(p.to_path_buf());
    }
    if let Ok(p) = env::var("LATEMUX_ROOT") {
        candidates.push(PathBuf::from(p));
    }
    if let Ok(exe) = env::current_exe() {
        if let Some(dir) = exe.parent() {
            // Instalado: $PREFIX/bin/LaTermuX -> $PREFIX/share/LaTermuX
            candidates.push(dir.join("../share/LaTermuX"));
            candidates.push(dir.to_path_buf());
            candidates.push(dir.join(".."));
        }
    }
    if let Ok(cwd) = env::current_dir() {
        candidates.push(cwd);
    }
    if let Ok(home) = env::var("HOME") {
        candidates.push(PathBuf::from(&home).join(".local/share/LaTermuX"));
        candidates.push(PathBuf::from(&home).join("LaTermuX"));
    }
    candidates
        .into_iter()
        .find(|p| p.join("web/index.html").is_file())
        .and_then(|p| p.canonicalize().ok())
}

fn parse_root_flag(args: &[String]) -> Option<PathBuf> {
    let mut it = args.iter();
    while let Some(a) = it.next() {
        if a == "--root" {
            return it.next().map(PathBuf::from);
        }
        if let Some(v) = a.strip_prefix("--root=") {
            return Some(PathBuf::from(v));
        }
    }
    None
}

// ---------------------------------------------------------------- serve

fn serve(args: &[String]) -> i32 {
    let mut port = DEFAULT_PORT;
    let mut port_explicit = false;
    let mut open = true;
    let mut i = 0;
    while i < args.len() {
        match args[i].as_str() {
            "--no-open" | "--sin-abrir" => open = false,
            "--port" | "--puerto" => {
                i += 1;
                match args.get(i).and_then(|v| v.parse::<u16>().ok()) {
                    Some(p) => {
                        port = p;
                        port_explicit = true;
                    }
                    None => {
                        eprintln!("LaTermuX: falta el número de puerto");
                        return 2;
                    }
                }
            }
            flag if flag.starts_with("--port=") => {
                match flag[7..].parse::<u16>() {
                    Ok(p) => {
                        port = p;
                        port_explicit = true;
                    }
                    Err(_) => {
                        eprintln!("LaTermuX: puerto inválido: {}", &flag[7..]);
                        return 2;
                    }
                }
            }
            "--root" => i += 1,
            flag if flag.starts_with("--root=") => {}
            other => {
                eprintln!("LaTermuX: opción no reconocida: {other}");
                return 2;
            }
        }
        i += 1;
    }

    let root = match find_root(parse_root_flag(args).as_deref()) {
        Some(r) => r,
        None => {
            eprintln!(
                "LaTermuX: no encuentro la carpeta de la app (web/index.html).\n\
                 Ejecútalo desde la carpeta LaTermuX, instálalo con\n\
                 scripts/install-termux.sh o indica --root RUTA."
            );
            return 1;
        }
    };
    if !port_explicit {
        if let Some(p) = tex::load_config(Some(&root)).puerto {
            port = p;
        }
    }

    // Si ya está corriendo, solo reabrir el navegador: presionar el
    // comando dos veces no debe crear dos servidores ni cambiar el
    // origen (los proyectos del navegador viven por origen/puerto).
    if is_running(port) {
        let url = format!("http://127.0.0.1:{port}/");
        println!("LaTermuX ya está corriendo en {url}");
        if open {
            open_browser(&url);
        }
        return 0;
    }

    let listener = match bind(port) {
        Some((l, p)) => {
            port = p;
            l
        }
        None => {
            eprintln!("LaTermuX: no pude abrir ningún puerto desde {port}");
            return 1;
        }
    };

    let url = format!("http://127.0.0.1:{port}/");
    println!("LaTermuX {VERSION} listo en {url}");
    println!("Carpeta: {}", root.display());
    println!("Ctrl+C para detener.");
    if open {
        open_browser(&url);
    }

    for stream in listener.incoming() {
        match stream {
            Ok(s) => {
                let root = root.clone();
                thread::spawn(move || {
                    let _ = handle(s, &root);
                });
            }
            Err(e) => eprintln!("LaTermuX: conexión rechazada: {e}"),
        }
    }
    0
}

fn bind(start: u16) -> Option<(TcpListener, u16)> {
    for port in start..=start.saturating_add(20) {
        if let Ok(l) = TcpListener::bind(("127.0.0.1", port)) {
            return Some((l, port));
        }
    }
    None
}

fn is_running(port: u16) -> bool {
    let addr = format!("127.0.0.1:{port}");
    let Ok(mut s) = TcpStream::connect_timeout(
        &addr.parse().expect("dirección local válida"),
        Duration::from_millis(400),
    ) else {
        return false;
    };
    let _ = s.set_read_timeout(Some(Duration::from_millis(600)));
    let req = format!("GET {HEALTH_PATH} HTTP/1.1\r\nHost: 127.0.0.1\r\nConnection: close\r\n\r\n");
    if s.write_all(req.as_bytes()).is_err() {
        return false;
    }
    let mut buf = String::new();
    let _ = s.read_to_string(&mut buf);
    buf.contains("LaTermuX OK")
}

fn open_browser(url: &str) {
    // En XFCE4 (DISPLAY presente) manda xdg-open; en Termux pelón,
    // termux-open-url abre el navegador de Android.
    let in_desktop = env::var_os("DISPLAY").map(|v| !v.is_empty()).unwrap_or(false);
    let candidates: &[&str] = if in_desktop {
        &["xdg-open", "termux-open-url"]
    } else {
        &["termux-open-url", "xdg-open"]
    };
    for cmd in candidates {
        if which(cmd).is_some() {
            let ok = Command::new(cmd)
                .arg(url)
                .stdout(Stdio::null())
                .stderr(Stdio::null())
                .spawn()
                .is_ok();
            if ok {
                return;
            }
        }
    }
    println!("Abre esta dirección en tu navegador: {url}");
}

// ------------------------------------------------------------- HTTP local

fn handle(mut stream: TcpStream, root: &Path) -> io::Result<()> {
    let _ = stream.set_read_timeout(Some(Duration::from_secs(60)));
    let mut buf = Vec::with_capacity(8192);
    let mut chunk = [0u8; 16384];
    let header_end;
    loop {
        let n = stream.read(&mut chunk)?;
        if n == 0 {
            return Ok(());
        }
        buf.extend_from_slice(&chunk[..n]);
        if let Some(pos) = buf.windows(4).position(|w| w == b"\r\n\r\n") {
            header_end = pos + 4;
            break;
        }
        if buf.len() > 65536 {
            return respond_text(&mut stream, 413, "Encabezados demasiado grandes");
        }
    }
    let headers = String::from_utf8_lossy(&buf[..header_end]).into_owned();
    let mut parts = headers.split_whitespace();
    let method = parts.next().unwrap_or("").to_string();
    let raw_path = parts.next().unwrap_or("/").to_string();
    let path = percent_decode(raw_path.split('?').next().unwrap_or("/"));
    let content_length: usize = headers
        .lines()
        .find_map(|l| {
            let (k, v) = l.split_once(':')?;
            if k.trim().eq_ignore_ascii_case("content-length") {
                v.trim().parse::<usize>().ok()
            } else {
                None
            }
        })
        .unwrap_or(0);
    if content_length > 96 * 1024 * 1024 {
        return respond_text(&mut stream, 413, "Proyecto demasiado grande");
    }
    let mut body: Vec<u8> = buf.split_off(header_end);
    while body.len() < content_length {
        let n = stream.read(&mut chunk)?;
        if n == 0 {
            break;
        }
        body.extend_from_slice(&chunk[..n]);
    }
    body.truncate(content_length);

    if path == HEALTH_PATH {
        return respond_text(&mut stream, 200, "LaTermuX OK");
    }
    // API local: librerías de Termux y compilación nativa.
    if path == "/api/tex" && method == "GET" {
        return respond_json(&mut stream, 200, &tex::status_json(root));
    }
    if path == "/api/config" && method == "GET" {
        let cfg = tex::load_config(Some(root));
        return respond_json(&mut stream, 200, &tex::config_json(&cfg));
    }
    if path == "/api/compile" && method == "POST" {
        return handle_compile(&mut stream, root, &body);
    }
    if method != "GET" && method != "HEAD" {
        return respond_text(&mut stream, 405, "Método no permitido");
    }

    let Some(file) = resolve(root, &path) else {
        return respond_text(&mut stream, 404, "No encontrado");
    };
    let meta = match std::fs::metadata(&file) {
        Ok(m) if m.is_file() => m,
        _ => return respond_text(&mut stream, 404, "No encontrado"),
    };
    let cache = if path.starts_with("/core/") || path.contains("/vendor/") {
        "public, max-age=86400"
    } else {
        "no-cache"
    };
    let header = format!(
        "HTTP/1.1 200 OK\r\nContent-Type: {}\r\nContent-Length: {}\r\n\
         Cache-Control: {cache}\r\nX-Content-Type-Options: nosniff\r\n\
         Connection: close\r\n\r\n",
        mime(&file),
        meta.len()
    );
    stream.write_all(header.as_bytes())?;
    if method == "GET" {
        let mut f = File::open(&file)?;
        io::copy(&mut f, &mut stream)?;
    }
    stream.flush()
}

fn respond_text(stream: &mut TcpStream, code: u16, body: &str) -> io::Result<()> {
    let reason = match code {
        200 => "OK",
        404 => "Not Found",
        405 => "Method Not Allowed",
        _ => "Error",
    };
    let header = format!(
        "HTTP/1.1 {code} {reason}\r\nContent-Type: text/plain; charset=utf-8\r\n\
         Content-Length: {}\r\nConnection: close\r\n\r\n",
        body.len()
    );
    stream.write_all(header.as_bytes())?;
    stream.write_all(body.as_bytes())?;
    stream.flush()
}

fn respond_json(stream: &mut TcpStream, code: u16, body: &str) -> io::Result<()> {
    let header = format!(
        "HTTP/1.1 {code} OK\r\nContent-Type: application/json; charset=utf-8\r\n\
         Content-Length: {}\r\nCache-Control: no-store\r\n\
         X-Content-Type-Options: nosniff\r\nConnection: close\r\n\r\n",
        body.len()
    );
    stream.write_all(header.as_bytes())?;
    stream.write_all(body.as_bytes())?;
    stream.flush()
}

/// POST /api/compile — compila el proyecto con el TeX nativo de Termux,
/// usando las librerías que el usuario tenga instaladas/configuradas ahí.
fn handle_compile(stream: &mut TcpStream, root: &Path, body: &[u8]) -> io::Result<()> {
    let text = String::from_utf8_lossy(body);
    let parsed = match tex::parse_json(&text) {
        Ok(v) => v,
        Err(e) => {
            return respond_json(
                stream,
                400,
                &format!("{{\"success\":false,\"log\":\"{}\"}}", tex::json_escape(&e)),
            )
        }
    };
    let engine = parsed.get("engine").and_then(|v| v.as_str()).unwrap_or("pdflatex");
    let main_path = parsed
        .get("mainPath")
        .and_then(|v| v.as_str())
        .unwrap_or("main.tex");
    let shell_escape = parsed
        .get("shellEscape")
        .map(|v| v.as_bool())
        .unwrap_or(false);
    let mut files: Vec<(String, Vec<u8>)> = Vec::new();
    for item in parsed.get("files").map(|v| v.as_arr()).unwrap_or(&[]) {
        let Some(path) = item.get("path").and_then(|v| v.as_str()) else {
            continue;
        };
        if let Some(t) = item.get("text").and_then(|v| v.as_str()) {
            files.push((path.to_string(), t.as_bytes().to_vec()));
        } else if let Some(b64) = item.get("base64").and_then(|v| v.as_str()) {
            match tex::base64_decode(b64) {
                Ok(data) => files.push((path.to_string(), data)),
                Err(e) => {
                    return respond_json(
                        stream,
                        400,
                        &format!(
                            "{{\"success\":false,\"log\":\"{}\"}}",
                            tex::json_escape(&e)
                        ),
                    )
                }
            }
        }
    }
    let result = tex::compile_native(root, engine, main_path, files, shell_escape);
    let pdf_b64 = result
        .pdf
        .as_ref()
        .map(|p| format!("\"{}\"", tex::base64_encode(p)))
        .unwrap_or_else(|| "null".into());
    let json = format!(
        "{{\"success\":{},\"exitCode\":{},\"log\":\"{}\",\"pdfBase64\":{}}}",
        result.success,
        result.exit_code,
        tex::json_escape(&result.log),
        pdf_b64
    );
    respond_json(stream, 200, &json)
}

fn paquetes(args: &[String]) -> i32 {
    match find_root(parse_root_flag(args).as_deref()) {
        Some(root) => {
            print!("{}", tex::paquetes_text(&root));
            0
        }
        None => {
            eprintln!("LaTermuX: no encuentro la carpeta de la app (web/index.html)");
            1
        }
    }
}

fn config_cmd(args: &[String]) -> i32 {
    if args.iter().any(|a| a == "--crear" || a == "crear") {
        return match tex::create_config() {
            Ok(path) => {
                println!("Configuración en {}", path.display());
                println!("Edítala y LaTermuX la lee al compilar/servir, sin reiniciar nada más.");
                0
            }
            Err(e) => {
                eprintln!("LaTermuX: no pude crear la configuración: {e}");
                1
            }
        };
    }
    let root = find_root(parse_root_flag(args).as_deref());
    let cfg = tex::load_config(root.as_deref());
    println!("Configuración efectiva de LaTermuX");
    println!("  archivo:      {}", cfg.ruta.as_ref().map(|p| p.display().to_string()).unwrap_or_else(|| "(ninguno; crea uno con `LaTermuX config --crear`)".into()));
    println!("  motor:        {} (auto = nativo de Termux si existe, si no incluido)", cfg.motor);
    println!("  shell_escape: {}", cfg.shell_escape);
    println!("  puerto:       {}", cfg.puerto.map(|p| p.to_string()).unwrap_or_else(|| DEFAULT_PORT.to_string()));
    if cfg.texmf_extra.is_empty() {
        println!("  texmf_extra:  (ninguna ruta extra)");
    } else {
        for p in &cfg.texmf_extra {
            println!("  texmf_extra:  {}", p.display());
        }
    }
    0
}

/// Mapea la URL a un archivo dentro de la raíz, sin salir de ella.
fn resolve(root: &Path, url_path: &str) -> Option<PathBuf> {
    let rel: PathBuf = if url_path == "/" {
        PathBuf::from("web/index.html")
    } else if url_path.starts_with("/core/") || url_path.starts_with("/texmf-local/") {
        PathBuf::from(url_path.trim_start_matches('/'))
    } else {
        PathBuf::from("web").join(url_path.trim_start_matches('/'))
    };
    // Nada de ".." ni rutas absolutas escondidas en la URL.
    if rel
        .components()
        .any(|c| matches!(c, Component::ParentDir | Component::RootDir | Component::Prefix(_)))
    {
        return None;
    }
    let candidate = root.join(&rel);
    let canon = candidate.canonicalize().ok()?;
    if canon.starts_with(root) {
        Some(canon)
    } else {
        None
    }
}

fn percent_decode(s: &str) -> String {
    let bytes = s.as_bytes();
    let mut out: Vec<u8> = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'%' && i + 2 < bytes.len() {
            let hex = std::str::from_utf8(&bytes[i + 1..i + 3]).unwrap_or("");
            if let Ok(v) = u8::from_str_radix(hex, 16) {
                out.push(v);
                i += 3;
                continue;
            }
        }
        out.push(bytes[i]);
        i += 1;
    }
    String::from_utf8_lossy(&out).into_owned()
}

fn mime(path: &Path) -> &'static str {
    match path
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or("")
        .to_ascii_lowercase()
        .as_str()
    {
        "html" => "text/html; charset=utf-8",
        "css" => "text/css; charset=utf-8",
        "js" | "mjs" => "text/javascript; charset=utf-8",
        "json" => "application/json",
        "wasm" => "application/wasm",
        "svg" => "image/svg+xml",
        "png" => "image/png",
        "jpg" | "jpeg" => "image/jpeg",
        "gif" => "image/gif",
        "webp" => "image/webp",
        "ico" => "image/x-icon",
        "pdf" => "application/pdf",
        "woff" => "font/woff",
        "woff2" => "font/woff2",
        "ttf" => "font/ttf",
        "otf" => "font/otf",
        "xml" => "application/xml; charset=utf-8",
        "txt" | "md" | "tex" | "bib" | "sty" | "cls" => "text/plain; charset=utf-8",
        _ => "application/octet-stream",
    }
}

// ---------------------------------------------------------------- doctor

fn which(cmd: &str) -> Option<PathBuf> {
    let path: OsString = env::var_os("PATH")?;
    env::split_paths(&path)
        .map(|d| d.join(cmd))
        .find(|p| p.is_file())
}

fn doctor(args: &[String]) -> i32 {
    println!("LaTermuX {VERSION} — diagnóstico\n");
    match find_root(parse_root_flag(args).as_deref()) {
        Some(root) => {
            println!("[ok]  Carpeta de la app: {}", root.display());
            for rel in [
                "web/index.html",
                "web/app.bundle.js",
                "core/busytex/busytex.wasm",
                "core/busytex/texlive-extra.data",
                "texmf-local/spanish.ldf",
            ] {
                let p = root.join(rel);
                match std::fs::metadata(&p) {
                    Ok(m) => println!("[ok]  {rel} ({} MB)", m.len() / 1_000_000),
                    Err(_) => println!("[!!]  Falta {rel}"),
                }
            }
        }
        None => println!("[!!]  No encuentro la carpeta de la app (web/index.html)"),
    }
    println!();
    for (cmd, desc) in [
        ("pdflatex", "motor pdfLaTeX nativo"),
        ("xelatex", "motor XeLaTeX nativo"),
        ("lualatex", "motor LuaLaTeX nativo"),
        ("biber", "bibliografía Biber"),
        ("latexmk", "compilación automática"),
        ("tlmgr", "gestor de paquetes CTAN"),
        ("termux-open-url", "abrir navegador de Android"),
        ("xdg-open", "abrir navegador del escritorio (XFCE4)"),
        ("cargo", "compilar LaTermuX desde fuente"),
    ] {
        match tex::which_tex(cmd).or_else(|| which(cmd)) {
            Some(p) => println!("[ok]  {cmd:<16} {desc} — {}", p.display()),
            None => println!("[--]  {cmd:<16} {desc} — no instalado"),
        }
    }
    println!();
    println!(
        "DISPLAY: {}",
        env::var("DISPLAY").unwrap_or_else(|_| "(sin escritorio gráfico)".into())
    );
    println!(
        "PREFIX:  {}",
        env::var("PREFIX").unwrap_or_else(|_| "(no es Termux o no está definido)".into())
    );
    if let Some(root) = find_root(parse_root_flag(args).as_deref()) {
        let cfg = tex::load_config(Some(&root));
        let info = tex::detect(&root, &cfg);
        println!();
        println!("Paquetes tlmgr detectados: {}", info.paquetes_tlmgr.len());
        println!("Tus librerías (~/texmf, texmf-local, extra): {}", info.librerias_usuario.len());
        println!("Fuentes detectadas: {}", info.fuentes.len());
        println!("Motor preferido: {} (config: {})", cfg.motor,
            cfg.ruta.as_ref().map(|p| p.display().to_string()).unwrap_or_else(|| "sin archivo".into()));
        println!("Detalle completo: LaTermuX paquetes");
    }
    if tex::which_tex("pdflatex").is_none() {
        println!(
            "\nSin TeX nativo la interfaz compila con el motor incluido.\n\
             Para el motor nativo (más rápido, varios GB):\n\
             \x20 pkg install texlive-installer && termux-install-tl"
        );
    }
    0
}

// --------------------------------------------------------------- compile

fn compile(args: &[String]) -> i32 {
    let mut engine = "pdflatex".to_string();
    let mut shell_escape = false;
    let mut file: Option<PathBuf> = None;
    let mut i = 0;
    while i < args.len() {
        match args[i].as_str() {
            "--engine" | "--motor" => {
                i += 1;
                match args.get(i) {
                    Some(e) if ["pdflatex", "xelatex", "lualatex"].contains(&e.as_str()) => {
                        engine = e.clone()
                    }
                    _ => {
                        eprintln!("LaTermuX: motor válido: pdflatex, xelatex o lualatex");
                        return 2;
                    }
                }
            }
            "--shell-escape" => shell_escape = true,
            other if !other.starts_with('-') => file = Some(PathBuf::from(other)),
            other => {
                eprintln!("LaTermuX: opción no reconocida: {other}");
                return 2;
            }
        }
        i += 1;
    }
    let Some(file) = file else {
        eprintln!("Uso: LaTermuX compile documento.tex [--engine pdflatex|xelatex|lualatex]");
        return 2;
    };
    if !file.is_file() {
        eprintln!("LaTermuX: no existe {}", file.display());
        return 1;
    }
    let Some(engine_path) = tex::which_tex(&engine) else {
        eprintln!(
            "LaTermuX: {engine} no está instalado en Termux.\n\
             Instala el TeX nativo con:\n\
             \x20 pkg install texlive-installer && termux-install-tl\n\
             O abre la interfaz con `LaTermuX` y compila con el motor incluido."
        );
        return 1;
    };
    let dir = file
        .parent()
        .filter(|p| !p.as_os_str().is_empty())
        .map(|p| p.to_path_buf())
        .unwrap_or_else(|| PathBuf::from("."));
    let name = file.file_name().expect("archivo con nombre").to_owned();

    // latexmk si existe: él decide pasadas y bibliografía.
    if let Some(latexmk) = tex::which_tex("latexmk") {
        let flag = match engine.as_str() {
            "xelatex" => "-xelatex",
            "lualatex" => "-lualatex",
            _ => "-pdf",
        };
        println!("Compilando {} con latexmk ({engine})…", file.display());
        return run_cmd(
            Command::new(&latexmk)
                .arg(flag)
                .arg("-interaction=nonstopmode")
                .arg("-halt-on-error")
                .args(if shell_escape { vec!["-shell-escape"] } else { vec![] })
                .arg(&name)
                .current_dir(&dir),
        );
    }
    for pass in 1..=2 {
        println!("Compilando {} con {engine} (pasada {pass}/2)…", file.display());
        let code = run_cmd(
            Command::new(&engine_path)
                .arg("-interaction=nonstopmode")
                .arg("-halt-on-error")
                .args(if shell_escape { vec!["-shell-escape"] } else { vec![] })
                .arg(&name)
                .current_dir(&dir),
        );
        if code != 0 {
            return code;
        }
    }
    println!("PDF listo junto a {}", file.display());
    0
}

fn run_cmd(cmd: &mut Command) -> i32 {
    match cmd.status() {
        Ok(s) => s.code().unwrap_or(1),
        Err(e) => {
            eprintln!("LaTermuX: no pude ejecutar el comando: {e}");
            1
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn decode_ok() {
        assert_eq!(percent_decode("/mi%20doc.tex"), "/mi doc.tex");
        assert_eq!(percent_decode("/a%2Fb"), "/a/b");
        assert_eq!(percent_decode("/100%"), "/100%");
    }

    #[test]
    fn mime_wasm() {
        assert_eq!(mime(Path::new("busytex.wasm")), "application/wasm");
        assert_eq!(mime(Path::new("app.bundle.js")), "text/javascript; charset=utf-8");
    }
}
