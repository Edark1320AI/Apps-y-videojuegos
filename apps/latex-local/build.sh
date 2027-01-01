#!/usr/bin/env bash
# Build manual (sin Gradle) del APK de LaTeX Local: javac + aapt2 + d8 + zipalign + apksigner.
# Requiere: curl, unzip, tar, zip, python3. Descarga JDK 17 + Android platform 35/build-tools 35
# a toolchain/ si faltan. Los assets del motor se toman de engine-test/ (ya descargados).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
TC="$ROOT/toolchain"
JDK="$TC/jdk"
SDK="$TC/android-sdk"
BT="$SDK/build-tools/35.0.0"
ANDROID_JAR="$SDK/platforms/android-35/android.jar"
BUILD="$ROOT/build"
DIST="$ROOT/dist"
VERSION="$(sed -n 's/.*android:versionName="\([^"]*\)".*/\1/p' "$ROOT/app/AndroidManifest.xml")"
APK="$DIST/latex-local-v$VERSION.apk"
BUSYTEX_SRC="$ROOT/engine-test/public/core/busytex"
TEXLYRE_SRC="$ROOT/web-src/node_modules/texlyre-busytex"

mkdir -p "$TC" "$BUILD" "$DIST" "$BUILD/tmp"
export TMPDIR="$BUILD/tmp"
export _JAVA_OPTIONS="-Djava.io.tmpdir=$BUILD/tmp"

# --- Toolchain ---
if [ ! -x "$JDK/bin/java" ]; then
  echo "== Descargando Temurin JDK 17 =="
  curl -L --fail -o "$TC/jdk.tar.gz" \
    "https://api.adoptium.net/v3/binary/latest/17/ga/linux/x64/jdk/hotspot/normal/eclipse"
  mkdir -p "$JDK"
  tar -xzf "$TC/jdk.tar.gz" -C "$JDK" --strip-components=1
fi
export JAVA_HOME="$JDK"
export PATH="$JDK/bin:$PATH"

if [ ! -f "$ANDROID_JAR" ]; then
  echo "== Descargando Android platform 35 =="
  curl -L --fail -o "$TC/platform35.zip" \
    "https://dl.google.com/android/repository/platform-35_r02.zip"
  mkdir -p "$SDK/platforms"
  unzip -q -o "$TC/platform35.zip" -d "$SDK/platforms/"
fi
if [ ! -x "$BT/aapt2" ]; then
  echo "== Descargando Android build-tools 35 =="
  curl -L --fail -o "$TC/buildtools35.zip" \
    "https://dl.google.com/android/repository/build-tools_r35_linux.zip"
  rm -rf "$BUILD/bt-x" && mkdir -p "$BUILD/bt-x" "$SDK/build-tools"
  unzip -q -o "$TC/buildtools35.zip" -d "$BUILD/bt-x"
  rm -rf "$BT"
  mv "$BUILD/bt-x/android-15" "$BT"
fi
# Licencias SDK aceptadas (hashes estándar de Google).
mkdir -p "$SDK/licenses"
printf '\n24333f8a63b6825ea9c5514f83c2829b004d1fee\n8933bad161af4178b1185d1a37fbf41ea5269c55\n' \
  > "$SDK/licenses/android-sdk-license"

# --- UI web: bundle CodeMirror 6 + PDF.js + fflate (offline, sin CDN) ---
if command -v npm >/dev/null 2>&1 && [ -d "$ROOT/web-src/node_modules" ]; then
  echo "== Bundle web (esbuild) =="
  (cd "$ROOT/web-src" && npm run build)
else
  echo "AVISO: sin npm/node_modules; se usa el bundle ya generado en app/assets/www/"
fi

# --- Assets: UI + motor (solo texlive-extra; ya incluye basic+recommended+latexextra) ---
echo "== Preparando assets =="
rm -rf "$BUILD/assets" "$BUILD/classes" "$BUILD/dex" "$BUILD/res.zip"
mkdir -p "$BUILD/assets" "$BUILD/classes" "$BUILD/dex"
cp -r "$ROOT/app/assets/." "$BUILD/assets/"
mkdir -p "$BUILD/assets/www/vendor" "$BUILD/assets/core/busytex"
cp "$TEXLYRE_SRC/LICENSE" "$BUILD/assets/www/vendor/LICENSE-texlyre-busytex.txt"
for f in busytex.wasm busytex.js busytex_pipeline.js busytex_worker.js busytex_biber.js \
         biber.js biber.wasm biber.data texlive-extra.js texlive-extra.data; do
  if [ ! -f "$BUSYTEX_SRC/$f" ]; then echo "FALTA asset del motor: $BUSYTEX_SRC/$f" >&2; exit 1; fi
  cp -al "$BUSYTEX_SRC/$f" "$BUILD/assets/core/busytex/$f" 2>/dev/null \
    || cp "$BUSYTEX_SRC/$f" "$BUILD/assets/core/busytex/$f"
done
du -sh "$BUILD/assets"

# --- Recursos + manifiesto ---
echo "== aapt2 compile/link =="
"$BT/aapt2" compile --dir "$ROOT/app/res" -o "$BUILD/res.zip"
"$BT/aapt2" link \
  -o "$BUILD/unsigned.apk" \
  -I "$ANDROID_JAR" \
  --manifest "$ROOT/app/AndroidManifest.xml" \
  -A "$BUILD/assets" \
  "$BUILD/res.zip"

# --- Código Java -> dex ---
echo "== javac + d8 =="
find "$ROOT/app/src" -name '*.java' > "$BUILD/sources.txt"
"$JDK/bin/javac" -source 17 -target 17 -encoding UTF-8 \
  -classpath "$ANDROID_JAR" \
  -d "$BUILD/classes" @"$BUILD/sources.txt"
"$BT/d8" --min-api 26 --lib "$ANDROID_JAR" --output "$BUILD/dex" \
  $(find "$BUILD/classes" -name '*.class')
(cd "$BUILD/dex" && zip -q "$BUILD/unsigned.apk" classes.dex)

# --- Alinear + firmar (debug) ---
echo "== zipalign + apksigner =="
"$BT/zipalign" -f -p 4 "$BUILD/unsigned.apk" "$BUILD/aligned.apk"
KEYSTORE="${KEYSTORE:-$TC/debug.keystore}"
if [ ! -f "$KEYSTORE" ]; then
  "$JDK/bin/keytool" -genkeypair -keystore "$KEYSTORE" -storepass android -keypass android \
    -alias androiddebugkey -keyalg RSA -keysize 2048 -validity 10000 \
    -dname "CN=Android Debug,O=Android,C=US"
fi
"$BT/apksigner" sign --ks "$KEYSTORE" --ks-pass pass:android --key-pass pass:android \
  --out "$APK" "$BUILD/aligned.apk"

echo "== Verificación =="
"$BT/apksigner" verify --verbose "$APK" | head -n 5
"$BT/aapt2" dump badging "$APK" | head -n 5
ls -lh "$APK"
sha256sum "$APK"
echo "APK listo: $APK"
