# Conector SII de StockRadar (Cloudflare Worker)

Pequeño servidor que permite a cada empresa descargar su **Registro de Compras y Ventas** del SII desde StockRadar, sin entrar a sii.cl.

- Recibe el RUT y la clave tributaria **en cada solicitud** (la página los descifra de la bóveda del usuario solo en ese momento).
- Inicia sesión en el SII, descarga el registro del período y lo devuelve como CSV.
- **No guarda, no registra y no reenvía** las credenciales.
- Solo acepta solicitudes desde tu página (`ALLOWED_ORIGIN`) y, si configuras `FIREBASE_PROJECT_ID`, solo de usuarios con sesión iniciada.

> El SII no publica una API oficial para esto. El conector usa el mismo camino que el portal web del SII: si el SII cambia su sitio o pide captcha, puede fallar. Siempre se pueden subir las planillas a mano.

## Publicarlo (gratis, ~10 minutos)

1. Crea una cuenta en <https://dash.cloudflare.com/sign-up> (plan gratuito: 100.000 solicitudes al día).
2. En el panel: **Workers & Pages → Create → Create Worker**. Nombre: `stockradar-sii`. Toca **Deploy**.
3. Toca **Edit code**, borra todo, pega el contenido de [`sii-worker.js`](sii-worker.js) y toca **Deploy**.
4. Ve a **Settings → Variables and Secrets** y agrega:
   - `ALLOWED_ORIGIN` = `https://franciscorusio.github.io`
   - `FIREBASE_PROJECT_ID` = el ID de tu proyecto Firebase (por ejemplo `stockradar-xxxx`). **Agrégala apenas tengas Firebase**: sin ella cualquiera podría usar tu conector desde tu página sin iniciar sesión.
5. Copia la dirección del Worker (algo como `https://stockradar-sii.TU-CUENTA.workers.dev`) y pégala en [`../js/config.js`](../js/config.js), en `siiWorkerUrl`.

Con la línea de comandos (opcional): `npx wrangler deploy` dentro de esta carpeta, usando [`wrangler.toml`](wrangler.toml).

## Primera prueba

1. Abre StockRadar → **SII: compras y ventas** → crea tu bóveda con el RUT y la clave tributaria de la empresa.
2. Elige un mes y toca **Descargar del SII**.
3. Compara los totales con el archivo que bajas a mano desde sii.cl el mismo mes.
4. Si falla, el mensaje dice en qué paso (inicio de sesión o descarga). Ese mensaje no incluye la clave.

## Seguridad

- La clave tributaria permite emitir documentos a nombre de la empresa: trátala como dinero.
- Las claves viajan cifradas (HTTPS) y el código del Worker no escribe logs. No agregues `console.log` con el cuerpo de las solicitudes.
- Cada usuario debe aceptar la autorización que muestra la página antes de crear su bóveda.
- Revisa los términos de uso del SII y la ley de protección de datos personales antes de ofrecerlo a clientes.
