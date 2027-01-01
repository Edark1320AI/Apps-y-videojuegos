# Descargas de LaTermuX

Esta carpeta es `apps/LaTermuX/`. Los archivos descargables de la app están
en Releases, porque el paquete de datos pesa ~400 MB y no cabe en el
repositorio.

## Release especial

**[LaTermuX — Release especial](https://github.com/Edark1320AI/Apps-y-videojuegos/releases/tag/latermux-especial)**

Es la release propia de esta app. Lleva:

- `latermux-datos.zip` — motor TeX incluido (`core/`) y datos binarios de la
  interfaz (`web/vendor/`). Es **exactamente el mismo archivo** de la release
  v0.1; lo descarga el instalador, no hace falta bajarlo a mano.
  - Tamaño: 419,368,251 bytes
  - SHA-256: `b20645bc271a3a1516c41032c98e66b075edb0bea8f3ca05f588799d3a4ac86a`
- `latermux-especial-fuente.zip` — código fuente de esta carpeta
  (`apps/LaTermuX/`).

## Instalar en Termux

```bash
pkg install git rust curl unzip
git clone https://github.com/Edark1320AI/Apps-y-videojuegos.git
cd Apps-y-videojuegos/apps/LaTermuX
bash scripts/install-termux.sh
LaTermuX
```

## Releases por versión

- [v0.1](https://github.com/Edark1320AI/Apps-y-videojuegos/releases/tag/latermux-v0.1) — versión actual
