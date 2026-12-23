// =============================================================
// StockRadar · Marca de cada empresa: logo, color y fondo
// =============================================================

export const COLORES = [
  { nombre: 'Esmeralda', hex: '#10b981' }, { nombre: 'Azul', hex: '#3b82f6' }, { nombre: 'Violeta', hex: '#8b5cf6' },
  { nombre: 'Rosa', hex: '#ec4899' }, { nombre: 'Rojo', hex: '#ef4444' }, { nombre: 'Naranja', hex: '#f97316' },
  { nombre: 'Ámbar', hex: '#f59e0b' }, { nombre: 'Turquesa', hex: '#06b6d4' },
];

// Fondos prediseñados (solo CSS, sin imágenes externas)
export const FONDOS = {
  ninguno: { nombre: 'Clásico', css: '' },
  aurora: { nombre: 'Aurora', css: 'radial-gradient(1200px 700px at 85% -10%, rgba(16,185,129,.35), transparent 60%), radial-gradient(900px 600px at -10% 110%, rgba(139,92,246,.35), transparent 60%), #0b0f14' },
  oceano: { nombre: 'Océano', css: 'radial-gradient(1100px 700px at 100% 0%, rgba(6,182,212,.35), transparent 60%), radial-gradient(900px 700px at 0% 100%, rgba(59,130,246,.4), transparent 60%), #08111c' },
  atardecer: { nombre: 'Atardecer', css: 'radial-gradient(1100px 700px at 90% 0%, rgba(249,115,22,.35), transparent 60%), radial-gradient(900px 700px at 0% 100%, rgba(236,72,153,.35), transparent 60%), #140c12' },
  bosque: { nombre: 'Bosque', css: 'radial-gradient(1100px 700px at 100% 0%, rgba(132,204,22,.25), transparent 60%), radial-gradient(900px 700px at 0% 100%, rgba(16,185,129,.3), transparent 60%), #0a120d' },
  grafito: { nombre: 'Grafito', css: 'linear-gradient(160deg, #1b2230 0%, #0b0f14 55%, #121822 100%)' },
};

const hexToRgb = (h) => { const n = parseInt(h.replace('#', ''), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const rgbToHex = (r) => `#${r.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')}`;
const mix = (h, to, t) => { const a = hexToRgb(h), b = hexToRgb(to); return rgbToHex(a.map((v, i) => v + (b[i] - v) * t)); };
const lum = (h) => { const c = hexToRgb(h).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };

export function validHex(h) { return /^#[0-9a-f]{6}$/i.test(String(h || '')); }

// Aplica la marca a la página. brand = { accent, fondo, fondoOscuro, logo, foto }
export function applyBrand(brand) {
  const root = document.documentElement.style;
  const accent = validHex(brand.accent) ? brand.accent : '#10b981';
  // Tono claro para textos y enlaces: se aclara hasta que se lea bien sobre fondo oscuro
  let light = mix(accent, '#ffffff', 0.25);
  for (let t = 0.35; lum(light) < 0.3 && t < 0.9; t += 0.1) light = mix(accent, '#ffffff', t);
  root.setProperty('--accent', accent);
  root.setProperty('--accent-2', light);
  root.setProperty('--accent-3', mix(accent, '#000000', 0.18));
  root.setProperty('--accent-ink', lum(accent) > 0.4 ? '#04120c' : '#ffffff');

  const layer = document.getElementById('appBg');
  if (layer) {
    const dim = Math.max(0, Math.min(0.9, Number(brand.fondoOscuro ?? 0.6)));
    let css = '';
    if (brand.fondo === 'foto' && brand.foto) css = `linear-gradient(rgba(8,11,16,${dim}), rgba(8,11,16,${Math.min(0.95, dim + 0.15)})), url("${brand.foto}") center / cover no-repeat`;
    else if (FONDOS[brand.fondo]?.css) css = FONDOS[brand.fondo].css;
    layer.style.background = css;
    document.body.classList.toggle('has-bg', !!css);
  }
}

// Comprime una imagen subida y la devuelve como data URL.
// Logo: máx. 320 px, PNG (o WebP si pesa mucho). Foto de fondo: máx. 1800 px, JPEG.
export async function compressImage(file, { max, type, quality = 0.82, maxBytes = 650_000 }) {
  if (!/^image\//.test(file.type)) throw new Error('El archivo no es una imagen.');
  if (file.size > 15 * 1024 * 1024) throw new Error('La imagen pesa más de 15 MB.');
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('No se pudo leer la imagen.')); i.src = url; });
    let scale = Math.min(1, max / Math.max(img.width, img.height));
    for (let tries = 0; tries < 6; tries++) {
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.width * scale)); c.height = Math.max(1, Math.round(img.height * scale));
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      const out = c.toDataURL(type, quality);
      if (out.length <= maxBytes) return out;
      if (type === 'image/png') type = 'image/webp'; else { quality = Math.max(0.5, quality - 0.1); scale *= 0.85; }
    }
    throw new Error('La imagen es demasiado pesada aun comprimida.');
  } finally { URL.revokeObjectURL(url); }
}
