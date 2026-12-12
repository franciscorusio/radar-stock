# StockRadar

**Página:** https://franciscorusio.github.io/radar-stock/

Página web para analizar ventas y stock de un negocio en Chile: compra óptima por mes, productos para dejar de pedir, pronóstico de ventas, contabilidad, registro de actividad y tendencias de mercado (zona, Chile, mundo).

**Datos reales:** todas las cifras salen de las planillas que sube el usuario o de fuentes públicas oficiales (Google Trends, Mercado Libre). Si falta un dato, la página lo dice en vez de inventarlo.

---

## 1. Publicar la página (GitHub Pages, gratis)

1. Sube esta carpeta a un repositorio de GitHub.
2. En el repositorio: **Settings → Pages → Source: Deploy from a branch → `main` / root**.
3. En 1–2 minutos queda en `https://TU-USUARIO.github.io/NOMBRE-REPO/`.

## 2. Activar las cuentas reales (Firebase, gratis, ~5 minutos)

Sin este paso la página funciona en **modo local**: las cuentas y los datos quedan solo en el navegador donde se crearon. Sirve para probar, no para clientes.

1. Entra a <https://console.firebase.google.com> → **Agregar proyecto** (puedes desactivar Analytics).
2. **Compilación → Authentication → Comenzar**. En *Método de acceso* activa **Google** y **Correo electrónico/contraseña**.
3. En *Authentication → Configuración → Dominios autorizados* agrega `TU-USUARIO.github.io`.
4. **Compilación → Firestore Database → Crear base de datos** (ubicación `southamerica-west1`, Santiago; modo producción).
5. En *Firestore → Reglas* pega el contenido de [`firestore.rules`](firestore.rules) y publica.
6. **Configuración del proyecto (⚙) → Tus apps → Web (`</>`)**. Copia los valores de `firebaseConfig` en [`js/config.js`](js/config.js).
7. Sube el cambio. Listo: login con Google, datos sincronizados en la nube y cada usuario ve solo lo suyo.

## 3. Tendencias de mercado

- **Google Trends (Chile y mundo):** el flujo [`.github/workflows/trends.yml`](.github/workflows/trends.yml) descarga las tendencias cada día y actualiza `data/trends.json`. Para correrlo de inmediato: pestaña **Actions → Actualizar tendencias → Run workflow**. (En *Settings → Actions → General* deja "Read and write permissions".)
- **Mercado Libre Chile (opcional):** crea una app gratis en <https://developers.mercadolibre.cl>, y en el repositorio agrega los secretos `ML_CLIENT_ID` y `ML_CLIENT_SECRET` (*Settings → Secrets and variables → Actions*).
- **Tu zona:** agrega una columna `sucursal` o `comuna` en tu planilla de ventas para ver qué se vende más en cada lugar. (Google no publica tendencias diarias por región dentro de Chile.)

## 4. Formato de las planillas

Excel (.xlsx/.xls) o CSV (coma o punto y coma; UTF‑8 o Windows). Los nombres de columna admiten sinónimos (`codigo` = `sku`, `precio` = `precio_unitario`, etc.). Plantillas vacías en [`data/`](data/).

| Ventas | Obligatoria | Ejemplo |
|---|---|---|
| fecha | ✔ | 05-10-2026 o fecha de Excel |
| sku | ✔ | A1 |
| producto | ✔ | Polera algodón |
| cantidad | ✔ | 3 |
| precio_unitario | ✔ | $9.990 |
| categoria, costo_unitario, boleta, sucursal | opcional | |

| Stock | Obligatoria |
|---|---|
| sku, stock_actual | ✔ |
| producto, categoria, costo_unitario, proveedor, dias_reposicion | opcional |

Las filas con errores (fecha inválida, cantidad no numérica, etc.) se listan y **no** se usan.

## 5. Cómo se calcula

- **Compra sugerida:** demanda = promedio ponderado de los últimos 3 meses completos (50/30/20 %). Stock de seguridad = Z·σ·√((L+30)/30). Comprar = demanda·(L+30)/30 + seguridad − stock actual. L = días de reposición.
- **Dejar de pedir:** sin ventas en 90 días (configurable) o nunca vendido. **Revisar:** cobertura > 6 meses o clase C con caída > 50 %.
- **Pronóstico:** tendencia lineal (más estacionalidad mensual si hay ≥ 24 meses), rango ≈ 80 %. Se excluye el mes en curso si está incompleto.
- **ABC:** A = 80 % de los ingresos de los últimos 12 meses, B = siguiente 15 %, C = resto.

## 6. Modificar / ampliar

```
index.html        Landing + registro + nombre de usuario (js/landing.js)
app.html          Panel (js/app.js)
css/styles.css    Diseño; colores en las variables de :root
js/config.js      Firebase y datos del país/moneda
js/store.js       Cuentas y guardado (Firebase o local)
js/data.js        Lectura y validación de Excel/CSV
js/analytics.js   Todos los cálculos (funciones puras)
scripts/          Descarga de tendencias
```

Para agregar una sección nueva al panel: añade una entrada en `NAV` y una función con el mismo id en `VIEWS` dentro de `js/app.js`.

Probar en tu computador: `python3 -m http.server 8000` dentro de la carpeta y abre <http://localhost:8000>.
