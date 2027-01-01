#!/usr/bin/env bash
# Instalador de LaTermuX para Termux.
# Compila el binario en Rust, lo deja como comando `LaTermuX` en
# $PREFIX/bin y copia interfaz + motor a $PREFIX/share/LaTermuX.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PREFIX="${PREFIX:-/data/data/com.termux/files/usr}"
DEST="$PREFIX/share/LaTermuX"
MOTOR_URL="${LATEMUX_MOTOR_URL:-https://github.com/Edark1320AI/Apps-y-videojuegos/releases/download/latermux-v0.1/latermux-datos.zip}"

echo "== LaTermuX: instalando en $PREFIX =="

if ! command -v cargo >/dev/null 2>&1; then
  echo "Falta Rust. Instalando con pkg (puede tardar)…"
  pkg install -y rust
fi

# Motor TeX incluido + vendor de la interfaz: si faltan, bajarlos del
# asset de la release (no viven en git por tamaño/binarios).
if [ ! -f "$ROOT/core/busytex/texlive-extra.data" ] || [ ! -d "$ROOT/web/vendor/katex/fonts" ]; then
  echo "== Descargando motor TeX incluido y datos de la interfaz (~400 MB) =="
  mkdir -p "$ROOT/core"
  tmp="$(mktemp -d)"
  curl -L --fail -o "$tmp/motor.zip" "$MOTOR_URL"
  (cd "$ROOT" && unzip -q -o "$tmp/motor.zip")
  rm -rf "$tmp"
fi

echo "== Compilando LaTermuX (Rust, cero dependencias) =="
(cd "$ROOT" && cargo build --release)

echo "== Instalando comando y archivos =="
mkdir -p "$PREFIX/bin" "$DEST"
cp "$ROOT/target/release/LaTermuX" "$PREFIX/bin/LaTermuX"
chmod +x "$PREFIX/bin/LaTermuX"
rm -rf "$DEST/web" "$DEST/core" "$DEST/texmf-local" "$DEST/temas"
cp -r "$ROOT/web" "$ROOT/core" "$ROOT/texmf-local" "$ROOT/temas" "$DEST/"

echo
echo "Listo. Escribe:  LaTermuX"
echo "Diagnóstico:     LaTermuX doctor"
