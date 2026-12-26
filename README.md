# StockRadar

**Página:** https://franciscorusio.github.io/radar-stock/

Página web para analizar ventas y stock de un negocio en Chile: compra óptima por mes, productos para dejar de pedir, pronóstico de ventas, productos virales por rubro con ideas de promoción, contabilidad con IVA y gastos, punto de equilibrio, metas, alertas, calculadora de precios, registro de actividad y tendencias de mercado.

**Datos reales:** todas las cifras salen de las planillas que sube el usuario o de fuentes públicas oficiales (Google Trends, YouTube, Mercado Libre, AliExpress). Si falta un dato, la página lo dice en vez de inventarlo.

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

## 3. Tendencias y productos virales

El flujo [`.github/workflows/trends.yml`](.github/workflows/trends.yml) corre cada día, descarga los datos y actualiza `data/trends.json` y `data/viral.json`. Para correrlo de inmediato: **Actions → Actualizar tendencias y virales → Run workflow**. (En *Settings → Actions → General* deja "Read and write permissions".)

Cada fuente se activa agregando sus claves en **Settings → Secrets and variables → Actions → New repository secret**:

| Fuente | Qué aporta | Secretos | Cómo obtenerlos (gratis) |
|---|---|---|---|
| Google Trends | Búsquedas en alza en Chile y el mundo | ninguno | ya funciona |
| YouTube | Videos de productos más vistos por rubro (últimos 14 días, Chile) | `YOUTUBE_API_KEY` | <https://console.cloud.google.com> → crear proyecto → *APIs y servicios* → habilitar **YouTube Data API v3** → *Credenciales* → crear **clave de API**. Cuota gratis: 10.000 unidades/día (el flujo usa ~1.600). |
| Mercado Libre Chile | Más vendidos y búsquedas de mayor crecimiento por categoría | `ML_CLIENT_ID`, `ML_CLIENT_SECRET` | <https://developers.mercadolibre.cl> → *Mis aplicaciones* → crear aplicación → copiar App ID y Secret Key. |
| AliExpress | Productos con más pedidos por rubro | `ALI_APP_KEY`, `ALI_APP_SECRET`, `ALI_TRACKING_ID` | Registrarse en <https://portals.aliexpress.com> (afiliados) y crear una app en <https://openservice.aliexpress.com>. La aprobación puede tardar días. |
| TikTok / Amazon | — | — | No tienen API pública gratuita de tendencias. La página enlaza a TikTok Creative Center y Amazon Best Sellers para revisarlos a mano. |

**Cómo se arma la recomendación (reglas, sin IA):** para cada rubro del negocio (detectado desde sus productos o elegido en Ajustes):
- *Se vende mucho:* los más vendidos de Mercado Libre en la categoría que el negocio todavía no vende.
- *Novedad con proyección:* búsquedas de mayor crecimiento en Mercado Libre; la proyección sube (inicial → media → alta) cuando YouTube, AliExpress o Google Trends confirman la misma tendencia. Sin Mercado Libre se usan los productos con más pedidos de AliExpress.
- *Promoción:* texto con precio de referencia, pack con el producto más vendido del negocio en ese rubro, formato de video corto, hashtags y la próxima fecha comercial de Chile.

Cada recomendación muestra su evidencia con enlace. No son garantía de venta.

**Tu zona:** agrega una columna `sucursal` o `comuna` en tu planilla de ventas para ver qué se vende más en cada lugar. (Google no publica tendencias diarias por región dentro de Chile.)

## Planillas del SII (Registro de Compras y Ventas)

Se pueden subir los archivos `RCV_VENTA_…csv` y `RCV_COMPRA_…csv` que se descargan en sii.cl (*Servicios online → Factura electrónica → Registro de Compras y Ventas → Descargar detalles*). Varios meses se juntan sin duplicar. Con ellos la página calcula ventas y compras netas (notas de crédito descontadas), IVA débito y crédito, retenciones de IVA, una estimación del F29 (con PPM si se indica la tasa en *Ajustes*), clientes y proveedores principales, y facturas reclamadas.

**Conexión directa con el SII (beta):** cada empresa guarda su RUT y clave tributaria en una **bóveda cifrada en su navegador** (AES-256-GCM con una contraseña maestra que solo ella conoce; StockRadar no puede leerla) y descarga su RCV con un clic. Requiere publicar el conector en Cloudflare Workers (gratis): ver [`worker/README.md`](worker/README.md) y poner su dirección en `siiWorkerUrl` de `js/config.js`.

**Tipo de empresa:** la página lo detecta (comercio, servicios/B2B o mixto) según los datos cargados, o se elige en *Ajustes*. El menú muestra solo las secciones que sirven a ese tipo, y el Resumen muestra recomendaciones para esa empresa (dependencia de un cliente, notas de crédito, vencimiento del F29, gastos que no aparecen en el RCV, etc.).

## Funciones de gestión

- **Reporte mensual:** resumen del mes elegido con la marca de la empresa (frases simples, ventas, margen, gastos, resultado, IVA, por cobrar, caja a 30 días, últimos 6 meses, productos y clientes principales, qué hacer ahora). Botón "Imprimir / Guardar PDF" con diseño A4 en blanco.

- **Modo demo:** `app.html?demo=comercio` (ferretería) y `app.html?demo=servicios` (consultora) abren empresas de ejemplo con datos ficticios generados con fechas de hoy, sin registro y sin guardar nada (`js/demo.js`). Enlazado desde la portada.
- **Guía de inicio:** a una cuenta nueva le pregunta qué vende, le dice qué subir y le pide su saldo de caja; después, una lista de "Primeros pasos" muestra lo que falta configurar.

- **Tu semana en 1 minuto:** arriba del Resumen, las 3–5 acciones más importantes de la semana (evitar quedarse sin caja, cobrar vencidos, pagar proveedores y F29, reponer stock, dejar de pedir, meta del mes), ordenadas por urgencia y monto, con casilla para marcarlas como hechas.

- **Flujo de caja:** cuentas por cobrar desde las facturas del SII (descontando notas de crédito) y cobros manuales, con antigüedad de la deuda, pagos parciales y recordatorio de cobro; proyección día a día de 90 días con pagos a proveedores, gastos fijos, F29 y ventas al contado estimadas; alerta si la caja queda negativa.

- **Gastos y equilibrio:** registra gastos mensuales (arriendo, sueldos…) o únicos. Punto de equilibrio = gastos fijos ÷ margen bruto % (sin IVA).
- **Contabilidad:** ventas netas, costo, margen, gastos, utilidad e IVA estimado por mes (en *Ajustes* indica si tus precios y costos incluyen IVA). El IVA crédito se estima con el costo de lo vendido: tu F29 real usa tus facturas de compra.
- **Metas y alertas:** meta mensual con proyección de cierre; alertas de quiebre de stock, caídas de ventas, capital inmovilizado y meses bajo el equilibrio.
- **Clientes:** con una columna `cliente` (nombre, RUT o correo) en la planilla de ventas: mejores clientes, frecuentes, en riesgo (dejaron de venir), nuevos e inactivos.
- **Días de venta:** venta promedio por día de la semana y por mes del año, con sugerencias (mejor día, día para promociones).
- **Órdenes de compra:** se arman solas por proveedor desde "Compras del mes"; cantidades editables, copiar, enviar por WhatsApp o correo, Excel e historial (enviada / recibida).
- **Pagos a proveedores:** facturas por pagar con vencimiento; alertas de vencidas y por vencer en 7 días.
- **Simulador de descuentos:** cuánto más hay que vender para que una promoción convenga (aumento necesario = descuento ÷ (margen − descuento)).
- **Calculadora de precios:** precio = (costo + cargo fijo) ÷ ((1 − margen) ÷ 1,19 − comisión). Comisiones de tarjeta y Mercado Libre editables en *Ajustes*.

## 4. Formato de las planillas

Excel (.xlsx/.xls) o CSV (coma o punto y coma; UTF‑8 o Windows). Los nombres de columna admiten sinónimos (`codigo` = `sku`, `precio` = `precio_unitario`, etc.). Plantillas vacías en [`data/`](data/).

| Ventas | Obligatoria | Ejemplo |
|---|---|---|
| fecha | ✔ | 05-10-2026 o fecha de Excel |
| sku | ✔ | A1 |
| producto | ✔ | Polera algodón |
| cantidad | ✔ | 3 |
| precio_unitario | ✔ | $9.990 |
| categoria, costo_unitario, boleta, sucursal, cliente | opcional | |

| Stock | Obligatoria |
|---|---|
| sku, stock_actual | ✔ |
| producto, categoria, costo_unitario, proveedor, dias_reposicion | opcional |

Las filas con errores (fecha inválida, cantidad no numérica, etc.) se listan y **no** se usan.

**Cualquier Excel:** si la planilla trae títulos arriba, se busca sola la fila de encabezados. Si una columna no se reconoce, aparece una pantalla para elegir qué columna es cada dato (con ejemplos y vista previa) y se recuerda para los próximos archivos. Basta con fecha, producto, cantidad y precio **o** total de la línea; sin código se usa el nombre del producto.

## 5. Cómo se calcula

- **Compra sugerida:** demanda = promedio ponderado de los últimos 3 meses completos (50/30/20 %). Stock de seguridad = Z·σ·√((L+30)/30). Comprar = demanda·(L+30)/30 + seguridad − stock actual. L = días de reposición.
- **Dejar de pedir:** sin ventas en 90 días (configurable) o nunca vendido. **Revisar:** cobertura > 6 meses o clase C con caída > 50 %.
- **Pronóstico:** tendencia lineal (más estacionalidad mensual si hay ≥ 24 meses), rango ≈ 80 %. Se excluye el mes en curso si está incompleto.
- **ABC:** A = 80 % de los ingresos de los últimos 12 meses, B = siguiente 15 %, C = resto.

## Legal y privacidad

- `terminos.html` y `privacidad.html` son **borradores** para revisar con un abogado; completa los datos entre corchetes (razón social, RUT, domicilio, correo, ciudad) antes de ofrecer el servicio. Al crear la cuenta se exige aceptarlos y se guarda la versión y la fecha.
- En *Ajustes → Tus datos* cada usuario puede descargar una copia de sus datos (JSON) o borrarlos todos.

## Pruebas automáticas

`node --test tests/*.test.mjs` (12 pruebas de cálculos con resultados verificados a mano). Corren solas en GitHub Actions con cada cambio (`.github/workflows/tests.yml`).

## 6. Modificar / ampliar

```
index.html        Landing + registro + nombre de usuario (js/landing.js)
app.html          Panel (js/app.js)
css/styles.css    Diseño; colores en las variables de :root
js/config.js      Firebase y datos del país/moneda
js/store.js       Cuentas y guardado (Firebase o local)
js/data.js        Lectura y validación de Excel/CSV
js/analytics.js   Cálculos de ventas y stock (funciones puras)
js/finance.js     Gastos, IVA, equilibrio, metas, alertas y precios
js/vault.js       Bóveda cifrada de credenciales (se cifra en el navegador)
worker/           Conector SII para Cloudflare Workers
js/sii.js         Planillas del SII, IVA/F29, tipo de empresa y recomendaciones
js/ops.js         Clientes, días de venta, descuentos, órdenes y pagos
js/assistant.js   Asistente: veredicto por producto y análisis de videos
js/brand.js       Logo, color y fondo de cada empresa
js/market.js      Recomendaciones de productos virales y calendario comercial
data/rubros.json  Rubros y palabras clave (editable)
scripts/          Descarga de tendencias y productos virales
```

Para agregar una sección nueva al panel: añade una entrada en `NAV` y una función con el mismo id en `VIEWS` dentro de `js/app.js`.

Después de cambiar archivos JS o CSS, ejecuta `sh tools/version.sh` para que los navegadores descarguen la versión nueva (evita que se vea la versión antigua guardada).

Probar en tu computador: `python3 -m http.server 8000` dentro de la carpeta y abre <http://localhost:8000>.
