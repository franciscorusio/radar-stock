// =============================================================
// StockRadar · Bóveda de credenciales (conocimiento cero)
// La clave tributaria se cifra EN EL NAVEGADOR con una contraseña maestra
// que solo conoce el usuario. Se guarda únicamente el resultado cifrado.
// Ni StockRadar ni el servidor pueden leerla: si se olvida la contraseña
// maestra, la bóveda no se puede recuperar (hay que crearla de nuevo).
//   Derivación de clave: PBKDF2-SHA-256, 600.000 iteraciones, sal aleatoria de 16 bytes
//   Cifrado: AES-256-GCM con IV aleatorio de 12 bytes (autenticado: detecta alteraciones)
// =============================================================
const ITER = 600_000;
const enc = new TextEncoder(), dec = new TextDecoder();
const b64 = (u8) => btoa(String.fromCharCode(...new Uint8Array(u8)));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function deriveKey(password, salt, iter) {
  const base = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

// Reglas mínimas para la contraseña maestra
export function validarMaestra(pw, claveTributaria = '') {
  if (String(pw).length < 10) return 'La contraseña maestra debe tener al menos 10 caracteres.';
  if (!/[a-zA-Z]/.test(pw) || !/\d/.test(pw)) return 'Usa letras y números en la contraseña maestra.';
  if (claveTributaria && pw === claveTributaria) return 'La contraseña maestra no puede ser igual a tu clave tributaria.';
  return null;
}

// Cifra un objeto con la contraseña maestra → bloque guardable (sin nada legible)
export async function sellar(datos, password) {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(password, salt, ITER);
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(datos)));
  return { v: 1, kdf: 'PBKDF2-SHA256', iter: ITER, alg: 'AES-256-GCM', salt: b64(salt), iv: b64(iv), ct: b64(ct), actualizado: new Date().toISOString() };
}

// Descifra el bloque. Si la contraseña es incorrecta (o el bloque fue alterado) lanza error.
export async function abrir(bloque, password) {
  if (!bloque || bloque.v !== 1) throw new Error('Bóveda con formato desconocido.');
  const key = await deriveKey(password, unb64(bloque.salt), bloque.iter);
  try {
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(bloque.iv) }, key, unb64(bloque.ct));
    return JSON.parse(dec.decode(pt));
  } catch {
    throw new Error('Contraseña maestra incorrecta (o la bóveda fue alterada).');
  }
}

// RUT chileno: valida dígito verificador y separa cuerpo/DV
export function parseRut(rut) {
  const s = String(rut || '').replace(/[.\s]/g, '').toUpperCase();
  const m = s.match(/^(\d{6,9})-?([\dK])$/);
  if (!m) return null;
  let sum = 0, mul = 2;
  for (let i = m[1].length - 1; i >= 0; i--) { sum += Number(m[1][i]) * mul; mul = mul === 7 ? 2 : mul + 1; }
  const r = 11 - (sum % 11);
  const dv = r === 11 ? '0' : r === 10 ? 'K' : String(r);
  return dv === m[2] ? { cuerpo: m[1], dv, fmt: `${Number(m[1]).toLocaleString('es-CL')}-${dv}` } : null;
}
