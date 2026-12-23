// =============================================================
// StockRadar · Conector SII (Cloudflare Worker)
// Recibe RUT + clave tributaria en cada solicitud, inicia sesión en el SII,
// descarga el Registro de Compras y Ventas del período y lo devuelve como CSV.
// NO guarda, NO registra (logs) y NO reenvía las credenciales a ningún otro lugar.
//
// Variables de entorno (Settings → Variables del Worker):
//   ALLOWED_ORIGIN       Origen permitido, ej: https://franciscorusio.github.io
//   FIREBASE_PROJECT_ID  Si está definida, exige un usuario con sesión iniciada (token de Firebase)
//
// Aviso: el SII no publica una API oficial para esto. Este conector usa el mismo
// camino que el portal web del SII; si el SII cambia su sitio, puede dejar de funcionar.
// =============================================================

const SII_LOGIN = 'https://zeusr.sii.cl/cgi_AUT2000/CAutInicio.cgi';
const RCV_BASE = 'https://www4.sii.cl/consdcvinternetui/services/data/facadeService/';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36';

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const allowed = (env.ALLOWED_ORIGIN || '').split(',').map((s) => s.trim()).filter(Boolean);
    const okOrigin = allowed.includes(origin);
    const cors = okOrigin ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, Authorization', 'Access-Control-Max-Age': '600', Vary: 'Origin' } : {};
    const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...cors } });

    if (request.method === 'OPTIONS') return new Response(null, { status: okOrigin ? 204 : 403, headers: cors });
    if (!okOrigin) return json(403, { error: 'Origen no permitido.' });
    if (request.method !== 'POST' || new URL(request.url).pathname !== '/rcv') return json(404, { error: 'No encontrado.' });

    // Solo usuarios con sesión iniciada en StockRadar (si FIREBASE_PROJECT_ID está configurado)
    if (env.FIREBASE_PROJECT_ID) {
      const tok = (request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
      const user = await verifyFirebaseToken(tok, env.FIREBASE_PROJECT_ID).catch(() => null);
      if (!user) return json(401, { error: 'Debes iniciar sesión en StockRadar para usar el conector.' });
    }

    let body;
    try { body = await request.json(); } catch { return json(400, { error: 'Solicitud inválida.' }); }
    const rut = parseRut(body?.rut), clave = String(body?.clave || ''), periodo = String(body?.periodo || ''), lados = Array.isArray(body?.lados) ? body.lados : ['venta', 'compra'];
    if (!rut) return json(400, { error: 'RUT inválido.' });
    if (!clave || clave.length > 64) return json(400, { error: 'Clave inválida.' });
    if (!/^20\d{2}(0[1-9]|1[0-2])$/.test(periodo)) return json(400, { error: 'Período inválido (formato AAAAMM).' });
    if (!lados.length || lados.some((l) => !['venta', 'compra'].includes(l))) return json(400, { error: 'Tipo de libro inválido.' });

    try {
      const cookies = await siiLogin(rut, clave);
      const out = {};
      for (const lado of lados) out[lado] = { nombre: `RCV_${lado === 'venta' ? 'VENTA' : 'COMPRA'}_${rut.cuerpo}-${rut.dv}_${periodo}.csv`, csv: await rcvExport(cookies, rut, periodo, lado) };
      return json(200, { ok: true, periodo, ...out });
    } catch (e) {
      // Mensaje sin datos sensibles
      return json(e.status || 502, { error: e.message || 'No se pudo conectar con el SII.' });
    }
  },
};

class SiiError extends Error { constructor(msg, status = 502) { super(msg); this.status = status; } }

export function parseRut(rut) {
  const s = String(rut || '').replace(/[.\s]/g, '').toUpperCase();
  const m = s.match(/^(\d{6,9})-?([\dK])$/);
  if (!m) return null;
  let sum = 0, mul = 2;
  for (let i = m[1].length - 1; i >= 0; i--) { sum += Number(m[1][i]) * mul; mul = mul === 7 ? 2 : mul + 1; }
  const r = 11 - (sum % 11), dv = r === 11 ? '0' : r === 10 ? 'K' : String(r);
  return dv === m[2] ? { cuerpo: m[1], dv } : null;
}

function readCookies(res) {
  const list = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : (res.headers.get('set-cookie') || '').split(/,(?=\s*[A-Za-z0-9_.-]+=)/);
  const jar = {};
  for (const c of list) { const [pair] = c.split(';'); const i = pair.indexOf('='); if (i > 0) jar[pair.slice(0, i).trim()] = pair.slice(i + 1).trim(); }
  return jar;
}

async function siiLogin(rut, clave) {
  const form = new URLSearchParams({ rut: rut.cuerpo, dv: rut.dv, referencia: 'https://misiir.sii.cl/cgi_misii/siihome.cgi', 411: '', rutcntr: `${rut.cuerpo}-${rut.dv}`, clave });
  const res = await fetch(SII_LOGIN, { method: 'POST', body: form, redirect: 'manual', headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': UA, Referer: 'https://zeusr.sii.cl/AUT2000/InicioAutenticacion/IngresoRutClave.html' } });
  const jar = readCookies(res);
  if (!jar.TOKEN) {
    const html = res.status < 300 ? await res.text().catch(() => '') : '';
    if (/captcha/i.test(html)) throw new SiiError('El SII pidió una verificación adicional (captcha). Entra una vez a sii.cl desde tu navegador y vuelve a intentar.', 409);
    throw new SiiError('El SII rechazó el inicio de sesión: revisa el RUT y la clave tributaria.', 401);
  }
  return jar;
}

async function rcvExport(jar, rut, periodo, lado) {
  const fn = lado === 'venta' ? 'getDetalleVentaExport' : 'getDetalleCompraExport';
  const payload = {
    metaData: { namespace: `cl.sii.sdi.lob.diii.consdcv.data.api.interfaces.FacadeService/${fn}`, conversationId: jar.TOKEN, transactionId: crypto.randomUUID(), page: null },
    data: { rutEmisor: rut.cuerpo, dvEmisor: rut.dv, ptributario: periodo, codTipoDoc: 0, operacion: lado === 'compra' ? 'COMPRA' : '', estadoContab: lado === 'compra' ? 'REGISTRO' : '' },
  };
  const res = await fetch(RCV_BASE + fn, {
    method: 'POST', body: JSON.stringify(payload),
    headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/plain, */*', 'User-Agent': UA, Origin: 'https://www4.sii.cl', Referer: 'https://www4.sii.cl/consdcvinternetui/', Cookie: Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; ') },
  });
  if (!res.ok) throw new SiiError(`El SII respondió con error ${res.status} al pedir el registro de ${lado === 'venta' ? 'ventas' : 'compras'}.`);
  const j = await res.json().catch(() => null);
  if (!j) throw new SiiError('Respuesta del SII no reconocida.');
  const est = j.respEstado || {};
  if (Array.isArray(j.data)) return j.data.join('\n');
  // Sin documentos en el período: el SII responde sin datos
  if (est.codRespuesta === 0 || /no existen|sin informaci/i.test(est.msgeRespuesta || '')) return '';
  throw new SiiError(`El SII no entregó el registro de ${lado === 'venta' ? 'ventas' : 'compras'}: ${String(est.msgeRespuesta || 'sin detalle').slice(0, 160)}`);
}

// ---------- Verificación del token de Firebase (RS256 con las llaves públicas de Google) ----------
let jwksCache = { at: 0, keys: [] };
const b64url = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));

export async function verifyFirebaseToken(token, projectId, now = Date.now(), fetchKeys = defaultFetchKeys) {
  const [h, p, sig] = String(token).split('.');
  if (!h || !p || !sig) return null;
  const header = JSON.parse(new TextDecoder().decode(b64url(h)));
  const claims = JSON.parse(new TextDecoder().decode(b64url(p)));
  if (header.alg !== 'RS256' || !header.kid) return null;
  const jwk = (await fetchKeys()).find((k) => k.kid === header.kid);
  if (!jwk) return null;
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64url(sig), new TextEncoder().encode(`${h}.${p}`));
  const t = Math.floor(now / 1000);
  if (!ok || claims.aud !== projectId || claims.iss !== `https://securetoken.google.com/${projectId}` || !(claims.exp > t) || !(claims.iat <= t + 60) || !claims.sub) return null;
  return { uid: claims.sub };
}

async function defaultFetchKeys() {
  if (Date.now() - jwksCache.at < 3600_000 && jwksCache.keys.length) return jwksCache.keys;
  const r = await fetch('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com');
  const j = await r.json();
  jwksCache = { at: Date.now(), keys: j.keys || [] };
  return jwksCache.keys;
}
