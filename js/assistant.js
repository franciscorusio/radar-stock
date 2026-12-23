// =============================================================
// StockRadar · Asistente de productos (reglas, sin IA)
// Revisa cada producto de tu planilla de stock y dice qué hacer con él,
// qué productos en tendencia se le parecen y busca un video corto viral real.
// =============================================================
import { tokens } from './analytics.js';
import { detectRubros, ownedMatch } from './market.js';

const stem = (w) => (w.length > 4 ? w.replace(/(es|s)$/, '') : w);
const stk = (t) => tokens(t).map(stem);
const overlap = (a, b) => { const s = new Set(stk(b)); return stk(a).filter((w) => s.has(w)).length; };

// Veredicto por producto a partir de tus propios números
export function productVerdicts({ summary, plan, elim, stock }) {
  const planBy = new Map(plan.rows.map((r) => [r.sku, r]));
  const elimBy = new Map(elim.rows.map((r) => [r.sku, r]));
  const prodBy = new Map((summary?.products || []).map((p) => [p.sku, p]));
  const skus = [...new Set([...stock.map((s) => s.sku), ...(summary?.products || []).map((p) => p.sku)])];
  return skus.map((sku) => {
    const pl = planBy.get(sku), el = elimBy.get(sku), pr = prodBy.get(sku), st = stock.find((x) => x.sku === sku);
    const name = pr?.producto || st?.producto || sku;
    const cat = pr?.categoria || st?.categoria || '';
    let verdict, level, why;
    if (el?.level === 'eliminar') { verdict = 'Dejar de pedir y reemplazar'; level = 'crit'; why = el.reasons.join('; '); }
    else if (pl?.urgente) { verdict = `Reponer ya: comprar ${pl.comprar ?? '?'} u`; level = 'warn'; why = `Stock ${pl.stockActual} bajo el punto de reorden (${pl.puntoReorden}); vendes ~${Math.round(pl.demandaMes)} u/mes`; }
    else if (el?.level === 'revisar') { verdict = 'Revisar: vende poco para su stock'; level = 'warn'; why = el.reasons.join('; '); }
    else if (pl && pl.abc === 'A') { verdict = 'Producto estrella: mantener y potenciar'; level = 'good'; why = `Clase A: está entre los que generan el 80% de tus ingresos; vendes ~${Math.round(pl.demandaMes)} u/mes`; }
    else { verdict = 'Mantener'; level = 'info'; why = pl ? `Vendes ~${Math.round(pl.demandaMes)} u/mes (clase ${pl.abc})` : 'Sin ventas registradas'; }
    return { sku, name, cat, verdict, level, why, revenue: pr?.revenue || 0, abc: pl?.abc || 'C' };
  }).sort((a, b) => ({ crit: 0, warn: 1, good: 2, info: 3 }[a.level] - { crit: 0, warn: 1, good: 2, info: 3 }[b.level]) || b.revenue - a.revenue);
}

// Productos en tendencia relacionados (de data/viral.json: más vendidos de Mercado Libre y AliExpress)
export function relatedTrending({ name, cat, rubros, viral, productNames }) {
  const ids = detectRubros(rubros, [`${name} ${cat}`]);
  const r = rubros.filter((x) => ids.includes(x.id));
  const nrm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const ml = (viral?.sources?.ml?.categories || []).filter((c) => r.some((x) => x.ml.some((k) => nrm(c.name).includes(k))));
  const ali = r.flatMap((x) => viral?.sources?.aliexpress?.byRubro?.[x.id] || []);
  const cands = [
    ...ml.flatMap((c) => c.best.map((b) => ({ title: b.title, url: b.url, price: b.price, thumb: b.thumb, src: 'Mercado Libre', detail: `#${b.position ?? '?'} más vendido en ${c.name}` }))),
    ...ali.map((a) => ({ title: a.title, url: a.url, thumb: a.thumb, src: 'AliExpress', detail: `${a.orders ?? '?'} pedidos recientes` })),
  ].filter((c) => c.title && !ownedMatch(c.title, productNames))
    .map((c) => ({ ...c, sim: overlap(c.title, name) }))
    .sort((a, b) => b.sim - a.sim);
  return { rubros: r.map((x) => x.nombre), items: cands.slice(0, 3), connected: !!(viral?.sources?.ml?.fetchedAt || viral?.sources?.aliexpress?.fetchedAt) };
}

export const tiktokSearchUrl = (q) => `https://www.tiktok.com/search/video?q=${encodeURIComponent(q)}`;

// Video corto viral real (YouTube Shorts), buscado desde el navegador con la clave de config.js.
// Se guarda 3 días en el navegador para cuidar la cuota gratuita (cada búsqueda gasta 100 de 10.000 unidades/día).
export async function viralShort(query, key) {
  const ck = `sr:yt:${query.toLowerCase()}`;
  try { const c = JSON.parse(localStorage.getItem(ck)); if (c && Date.now() - c.t < 3 * 864e5) return c.v; } catch { /* */ }
  const base = 'https://www.googleapis.com/youtube/v3';
  const after = new Date(Date.now() - 180 * 864e5).toISOString();
  const q = new URLSearchParams({ part: 'id', type: 'video', videoDuration: 'short', order: 'viewCount', q: `${query} tiktok`, publishedAfter: after, regionCode: 'CL', relevanceLanguage: 'es', maxResults: '5', key });
  const s = await fetch(`${base}/search?${q}`).then((r) => r.json());
  if (s.error) throw new Error(s.error.message || 'Error de YouTube');
  const ids = (s.items || []).map((i) => i.id.videoId).filter(Boolean);
  let v = null;
  if (ids.length) {
    const d = await fetch(`${base}/videos?${new URLSearchParams({ part: 'snippet,statistics', id: ids.join(','), key })}`).then((r) => r.json());
    const best = (d.items || []).sort((a, b) => Number(b.statistics?.viewCount || 0) - Number(a.statistics?.viewCount || 0))[0];
    if (best) v = { id: best.id, title: best.snippet.title, channel: best.snippet.channelTitle, views: Number(best.statistics?.viewCount || 0), publishedAt: best.snippet.publishedAt };
  }
  try { localStorage.setItem(ck, JSON.stringify({ t: Date.now(), v })); } catch { /* */ }
  return v;
}
