#!/bin/sh
# Pone una versión nueva en todos los enlaces a archivos JS/CSS para que los
# navegadores descarguen la versión actualizada después de cada cambio.
# Uso: sh tools/version.sh
V=$(date -u +%Y%m%d%H%M)
sed -i -E "s#(from '\./[a-z]+\.js)(\?v=[0-9]+)?'#\1?v=$V'#g" js/*.js
sed -i -E "s#((src|href)=\"(js|css|vendor)/[a-z.]+\.(js|css))(\?v=[0-9]+)?\"#\1?v=$V\"#g" index.html app.html
echo "versión $V"
