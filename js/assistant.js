// =============================================================
// StockRadar · Asistente de productos (reglas, sin IA)
// Revisa cada producto de tu planilla de stock y dice qué hacer con él,
// qué productos en tendencia se le parecen y busca un video corto viral real.
// =============================================================
import { tokens } from './analytics.js?v=202612260127';
import { detectRubros, ownedMatch } from './market.js?v=202612260127';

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

// ---------------- Análisis de videos de productos ----------------
// Palabras que indican que el video muestra o vende un producto
const INTENT = ['review', 'reseña', 'resena', 'unboxing', 'prueba', 'probando', 'probe', 'vale la pena', 'opinion', 'haul', 'compre', 'compra',
  'comprar', 'tiktok made me buy', 'made me buy', 'viral', 'producto', 'gadget', 'aliexpress', 'temu', 'shein', 'amazon', 'mercado libre', 'test', 'demo', 'como usar', 'tutorial'];
// Palabras de videos que no sirven para vender (música, juegos, noticias…)
const NOISE = ['official music video', 'video oficial', 'lyrics', 'letra', 'trailer', 'gameplay', 'capitulo', 'episodio', 'noticias', 'en vivo', 'live stream', 'karaoke', 'remix', 'cover'];
const norm = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

// Puntúa y filtra videos ya descargados. Función pura (se puede probar sin internet).
// video = { id, title, description, tags[], channel, views, likes, comments, publishedAt, duration (s) }
export function scoreVideos(videos, query, now = Date.now()) {
  const q = [...new Set(stk(query))];
  return videos.map((v) => {
    const text = norm(`${v.title} ${(v.tags || []).join(' ')} ${v.description || ''}`);
    const titleSet = new Set(stk(`${v.title} ${(v.tags || []).join(' ')}`));
    const hits = q.filter((w) => titleSet.has(w)).length;
    const relevance = q.length ? hits / q.length : 0;
    const days = Math.max((now - new Date(v.publishedAt)) / 864e5, 0.5);
    const vpd = v.views / days;
    const engagement = v.views > 0 ? ((v.likes || 0) + 3 * (v.comments || 0)) / v.views : 0;
    const intent = INTENT.filter((w) => text.includes(w));
    const noise = NOISE.filter((w) => text.includes(w));
    const reasons = [], drop = [];
    if (relevance < 0.5) drop.push('no habla del producto');
    if (noise.length) drop.push(`parece ${noise[0]}`);
    if (v.views < 1000) drop.push('muy pocas vistas');
    // Puntaje: velocidad de vistas (escala log) + interacción + intención de compra + relevancia + frescura
    const score = Math.log10(vpd + 1) * 2 + Math.min(engagement, 0.15) * 20 + (intent.length ? 1.5 : 0) + relevance * 2 + (days <= 30 ? 1 : days <= 90 ? 0.5 : 0);
    if (vpd >= 10000) reasons.push(`muy viral: ${Math.round(vpd).toLocaleString('es-CL')} vistas por día`);
    else if (vpd >= 1000) reasons.push(`crece rápido: ${Math.round(vpd).toLocaleString('es-CL')} vistas por día`);
    else reasons.push(`${Math.round(vpd).toLocaleString('es-CL')} vistas por día`);
    if (engagement >= 0.05) reasons.push(`alta interacción (${(engagement * 100).toFixed(1)}%)`);
    if (intent.length) reasons.push(`formato que vende: ${intent.slice(0, 2).join(', ')}`);
    if (days <= 30) reasons.push('publicado hace menos de 30 días');
    const level = vpd >= 10000 && engagement >= 0.03 ? 'Muy viral' : vpd >= 1000 ? 'Viral' : 'En crecimiento';
    return { ...v, days: Math.round(days), vpd: Math.round(vpd), engagement, relevance, intent, score, reasons, drop, level };
  }).sort((a, b) => b.score - a.score);
}

const isoDur = (d) => { const m = String(d || '').match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/); return m ? (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0) : 0; };

// Busca hasta 25 videos cortos del producto en YouTube, los analiza y devuelve los mejores y los descartados.
// opciones: { days: 30|90|180, region: 'CL'|'' }. Se guarda 3 días en el navegador para cuidar la cuota gratuita.
export async function analyzeVideos(query, key, { days = 180, region = 'CL' } = {}) {
  const ck = `sr:yt2:${region}:${days}:${query.toLowerCase()}`;
  let raw = null;
  try { const c = JSON.parse(localStorage.getItem(ck)); if (c && Date.now() - c.t < 3 * 864e5) raw = c.v; } catch { /* */ }
  if (!raw) {
    const base = 'https://www.googleapis.com/youtube/v3';
    const after = new Date(Date.now() - days * 864e5).toISOString();
    const p = { part: 'id', type: 'video', videoDuration: 'short', order: 'viewCount', q: query, publishedAfter: after, relevanceLanguage: 'es', maxResults: '25', key };
    if (region) p.regionCode = region;
    const s = await fetch(`${base}/search?${new URLSearchParams(p)}`).then((r) => r.json());
    if (s.error) throw new Error(s.error.message || 'Error de YouTube');
    const ids = (s.items || []).map((i) => i.id.videoId).filter(Boolean);
    raw = [];
    if (ids.length) {
      const d = await fetch(`${base}/videos?${new URLSearchParams({ part: 'snippet,statistics,contentDetails', id: ids.join(','), key })}`).then((r) => r.json());
      if (d.error) throw new Error(d.error.message || 'Error de YouTube');
      raw = (d.items || []).map((x) => ({
        id: x.id, title: x.snippet.title, description: (x.snippet.description || '').slice(0, 300), tags: (x.snippet.tags || []).slice(0, 15),
        channel: x.snippet.channelTitle, publishedAt: x.snippet.publishedAt, duration: isoDur(x.contentDetails?.duration),
        views: Number(x.statistics?.viewCount || 0), likes: x.statistics?.likeCount != null ? Number(x.statistics.likeCount) : null, comments: Number(x.statistics?.commentCount || 0),
      }));
    }
    try { localStorage.setItem(ck, JSON.stringify({ t: Date.now(), v: raw })); } catch { /* */ }
  }
  const scored = scoreVideos(raw, query);
  return { total: raw.length, best: scored.filter((v) => !v.drop.length).slice(0, 3), dropped: scored.filter((v) => v.drop.length) };
}
