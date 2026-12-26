// =============================================================
// StockRadar · Oportunidades de mercado (reglas, sin IA)
// Cruza tu catálogo con datos reales de YouTube, Mercado Libre,
// AliExpress y Google Trends (data/viral.json, data/trends.json).
// Nada se inventa: cada recomendación lista su evidencia y enlace.
// =============================================================
import { tokens } from './analytics.js?v=202612260142';

// palabras sin plural simple (zapatillas → zapatilla, cargadores → cargador)
const stem = (w) => (w.length > 4 ? w.replace(/(es|s)$/, '') : w);
const stk = (t) => tokens(t).map(stem);
const nrm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

// ¿Qué rubros tiene el negocio? Por coincidencia de palabras clave con categorías y productos.
export function detectRubros(rubros, catalogTexts) {
  const text = ` ${catalogTexts.map(nrm).join(' | ')} `;
  return rubros
    .map((r) => ({ id: r.id, hits: r.kw.filter((k) => new RegExp(`(^|[^a-z])${nrm(k)}(s|es)?([^a-z]|$)`).test(text)).length }))
    .filter((x) => x.hits > 0)
    .sort((a, b) => b.hits - a.hits)
    .map((x) => x.id);
}

// ¿Ya vendes algo parecido? Coincidencia de al menos 2 palabras (o 1 si el título es muy corto).
export function ownedMatch(title, productNames) {
  const t = new Set(stk(title));
  if (!t.size) return null;
  let best = null, bestHits = 0;
  for (const p of productNames) {
    const hits = stk(p).filter((w) => t.has(w)).length;
    if (hits > bestHits) { best = p; bestHits = hits; }
  }
  return bestHits >= Math.min(2, t.size) ? best : null;
}

const rubroMatchesMl = (rubro, catName) => rubro.ml.some((k) => nrm(catName).includes(k));
const rubroMatchesText = (rubro, text) => { const t = ` ${nrm(text)} `; return rubro.kw.some((k) => t.includes(` ${nrm(k)}`)); };

// Calendario comercial de Chile (fechas aproximadas donde se indica)
function nthWeekday(y, m, wd, n) { const d = new Date(y, m, 1); const off = (wd - d.getDay() + 7) % 7; return new Date(y, m, 1 + off + (n - 1) * 7); }
function lastWeekday(y, m, wd, back = 0) { const d = new Date(y, m + 1, 0); const off = (d.getDay() - wd + 7) % 7; return new Date(y, m, d.getDate() - off - back * 7); }
export function commercialCalendar(from = new Date()) {
  const out = [];
  for (const y of [from.getFullYear(), from.getFullYear() + 1]) {
    out.push(
      { name: 'San Valentín', date: new Date(y, 1, 14) },
      { name: 'Vuelta a clases', date: new Date(y, 2, 1) },
      { name: 'Día de la Madre', date: nthWeekday(y, 4, 0, 2) },
      { name: 'CyberDay Chile', date: nthWeekday(y, 5, 1, 1), approx: true },
      { name: 'Día del Padre', date: nthWeekday(y, 5, 0, 3) },
      { name: 'Día del Niño', date: nthWeekday(y, 7, 0, 2) },
      { name: 'Fiestas Patrias', date: new Date(y, 8, 18) },
      { name: 'Black Friday', date: lastWeekday(y, 10, 5), approx: true },
      { name: 'Navidad', date: new Date(y, 11, 25) },
    );
  }
  const today = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  return out.filter((e) => e.date >= today).sort((a, b) => a.date - b.date)
    .map((e) => ({ ...e, days: Math.round((e.date - today) / 86400000) }));
}

const hashtags = (text) => [...new Set(tokens(text))].slice(0, 3).map((w) => `#${w}`).join(' ');

// Recomendaciones por rubro
// Devuelve: { rubro, best: [...], novelties: [...], viralVideos: [...] }
export function recommend({ rubros, selected, viral, trends, productNames, topSellerByRubro, today = new Date() }) {
  const vs = viral?.sources || {};
  const ml = vs.ml?.categories || [];
  const yt = vs.youtube?.byRubro || {};
  const ali = vs.aliexpress?.byRubro || {};
  const gtrends = [...(trends?.sources?.google_cl?.items || []), ...(trends?.sources?.google_world?.items || [])];
  const nextEvent = commercialCalendar(today).find((e) => e.days >= 10) || null;
  const evTxt = nextEvent ? ` Faltan ${nextEvent.days} días para ${nextEvent.name}${nextEvent.approx ? ' (fecha aprox.)' : ''}: lanza la campaña 2–3 semanas antes.` : '';

  return selected.map((id) => rubros.find((r) => r.id === id)).filter(Boolean).map((r) => {
    const cats = ml.filter((c) => rubroMatchesMl(r, c.name));
    const videos = yt[r.id] || [];
    const aliItems = ali[r.id] || [];
    const gt = gtrends.filter((g) => rubroMatchesText(r, g.title));
    const pair = topSellerByRubro?.[r.id];

    // 1) Ya se vende mucho (más vendidos de Mercado Libre en la categoría, que aún no vendes)
    const best = cats.flatMap((c) => c.best.map((b) => ({ ...b, cat: c.name })))
      .filter((b) => !ownedMatch(b.title, productNames))
      .slice(0, 3)
      .map((b) => ({
        title: b.title, url: b.url, thumb: b.thumb, price: b.price,
        evidence: [{ src: 'Mercado Libre', text: `#${b.position ?? '?'} más vendido en ${b.cat}`, url: b.url }],
        promo: `Producto de demanda probada.${b.price ? ` En Mercado Libre se vende cerca de $${Math.round(b.price).toLocaleString('es-CL')}: iguala o mejora ese precio, o compite con entrega inmediata y retiro en tienda.` : ''}${pair ? ` Ofrécelo en pack con "${pair}", tu producto más vendido del rubro.` : ''} Publícalo en Mercado Libre, Instagram y WhatsApp Business con foto propia.${evTxt}`,
      }));

    // 2) Novedad con proyección: búsquedas de mayor crecimiento en ML, confirmadas por otras fuentes
    const cands = cats.flatMap((c) => c.growing.map((g, i) => ({ title: g.keyword, url: g.url, rank: i, cat: c.name })));
    const scored = cands.filter((c) => !ownedMatch(c.title, productNames)).map((c) => {
      const tk = stk(c.title);
      const has = (txt) => { const t = new Set(stk(txt)); return tk.filter((w) => t.has(w)).length >= Math.min(2, tk.length); };
      const ev = [{ src: 'Mercado Libre', text: `Búsqueda en fuerte alza en ${c.cat} (puesto ${c.rank + 1} de 10)`, url: c.url }];
      const v = videos.find((x) => has(x.title)); if (v) ev.push({ src: 'YouTube', text: `Video con ${v.viewsPerDay.toLocaleString('es-CL')} vistas/día: "${v.title}"`, url: v.url });
      const a = aliItems.find((x) => has(x.title)); if (a) ev.push({ src: 'AliExpress', text: `${a.orders ?? '?'} pedidos recientes: "${a.title}"`, url: a.url });
      const g = gt.find((x) => has(x.title)); if (g) ev.push({ src: 'Google Trends', text: `Búsqueda en alza: "${g.title}"`, url: g.url });
      return { ...c, ev, score: ev.length * 10 - c.rank };
    }).sort((a, b) => b.score - a.score);
    // Si Mercado Libre no está conectado, la novedad sale de productos con muchos pedidos en AliExpress
    const aliNovel = cands.length ? [] : aliItems.filter((a) => !ownedMatch(a.title, productNames)).slice(0, 3).map((a) => ({
      title: a.title, url: a.url, ev: [{ src: 'AliExpress', text: `${a.orders ?? '?'} pedidos recientes${a.rating ? ` · ${a.rating} valoración` : ''}`, url: a.url }], score: 10, thumb: a.thumb,
    }));
    const novelties = [...scored, ...aliNovel].slice(0, 3).map((c) => {
      const vid = c.ev.find((e) => e.src === 'YouTube');
      return {
        title: c.title, url: c.url, thumb: c.thumb,
        projection: c.ev.length >= 3 ? 'Alta' : c.ev.length === 2 ? 'Media' : 'Inicial',
        evidence: c.ev,
        promo: `Prueba con stock chico (5–10 unidades) antes de comprar en volumen. Graba un video corto mostrándolo en uso para TikTok, Reels y Shorts${vid ? ' (toma como referencia el video viral enlazado)' : ''}, con ${hashtags(c.title)} #chile. Abre preventa con abono para medir la demanda.${evTxt}`,
      };
    });

    return { rubro: r, best, novelties, videos: videos.slice(0, 6), mlConnected: !!vs.ml?.fetchedAt, catsFound: cats.length };
  });
}
