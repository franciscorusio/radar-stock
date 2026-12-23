// =============================================================
// StockRadar · Configuración
// 1) Crea un proyecto gratis en https://console.firebase.google.com
// 2) Agrega una "App web" y copia aquí los valores de firebaseConfig
// 3) Activa Authentication → Google y Correo/contraseña; crea Firestore
// Mientras apiKey esté vacío, la página funciona en "modo local":
// las cuentas y datos quedan solo en este navegador (útil para probar).
// Estas claves de Firebase son públicas por diseño; la seguridad la dan
// las reglas de firestore.rules.
// =============================================================
export const firebaseConfig = {
  apiKey: '',
  authDomain: '',
  projectId: '',
  storageBucket: '',
  messagingSenderId: '',
  appId: '',
};

export const APP = {
  name: 'StockRadar',
  country: 'Chile',
  currency: 'CLP',
  locale: 'es-CL',
  // Clave de YouTube Data API v3 para el asistente (videos virales de prueba).
  // Créala en console.cloud.google.com y RESTRÍNGELA a tu sitio
  // (Restricciones de aplicación → Sitios web → franciscorusio.github.io/*).
  youtubeKey: '',
  // Dirección del conector SII publicado en Cloudflare Workers (ver worker/README.md),
  // ej: 'https://stockradar-sii.TU-CUENTA.workers.dev'. Vacío = conexión directa desactivada.
  siiWorkerUrl: '',
};
