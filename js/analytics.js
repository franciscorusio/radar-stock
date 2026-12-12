// =============================================================
// StockRadar · Motor de análisis
// Funciones puras: reciben filas ya validadas y devuelven resultados.
// Nada aquí inventa datos: si faltan datos, se devuelve null / avisos.
// =============================================================

export const DEFAULTS = {
  serviceLevel: 0.95,      // nivel de servicio para stock de seguridad
  deadDays: 90,            // días sin ventas para "dejar de pedir"
  maxCoverMonths: 6,       // meses de cobertura considerados sobre-stock
  declinePct: 0.5,         // caída de ventas (últ. 3m vs 3m previos) para "revisar"
  defaultLeadDays: 15,     // solo si la planilla no trae días de reposición (se marca como supuesto)
  abcA: 0.8,
  abcB: 0.95,
};

const Z_TABLE = { 0.8: 0.842, 0.85: 1.036, 0.9: 1.282, 0.95: 1.645, 0.975: 1.96, 0.99: 2.326 };
export const zFor = (sl) => Z_TABLE[sl] ?? 1.645;

export const monthKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

export function monthRange(fromKey, toKey) {
  const out = [];
  let [y, m] = fromKey.split('-').map(Number);
  const [ty, tm] = toKey.split('-').map(Number);
  while (y < ty || (y === ty && m <= tm)) {
    out.push(`${y}-${String(m).padStart(2, '0')}`);
    m++; if (m > 12) { m = 1; y++; }
  }
  return out;
}

export function addMonths(key, n) {
  let [y, m] = key.split('-').map(Number);
  m += n;
  while (m > 12) { m -= 12; y++; }
  while (m < 1) { m += 12; y--; }
  return `${y}-${String(m).padStart(2, '0')}`;
}

const sum = (a) => a.reduce((s, x) => s + x, 0);
const mean = (a) => (a.length ? sum(a) / a.length : 0);
function stdev(a) {
  if (a.length < 2) return 0;
  const m = mean(a);
  return Math.sqrt(sum(a.map((x) => (x - m) ** 2)) / (a.length - 1));
}

// Costo unitario de una venta: el de la fila; si no viene, el del stock.
function unitCost(row, stockBySku) {
  if (row.costo_unitario != null) return row.costo_unitario;
  const s = stockBySku.get(row.sku);
  return s && s.costo_unitario != null ? s.costo_unitario : null;
}

// ---------- Resumen / contabilidad ----------
export function summarize(sales, stock) {
  if (!sales.length) return null;
  const stockBySku = new Map(stock.map((s) => [s.sku, s]));
  const byMonth = new Map();
  const byCat = new Map();
  const byProd = new Map();
  const bySucursal = new Map();
  let revenue = 0, cost = 0, units = 0, costKnownRevenue = 0, missingCost = 0;
  const tickets = new Set();
  let hasTicket = false;
  let minD = sales[0].fecha, maxD = sales[0].fecha;

  for (const r of sales) {
    const rev = r.cantidad * r.precio_unitario;
    const uc = unitCost(r, stockBySku);
    const c = uc == null ? null : r.cantidad * uc;
    revenue += rev; units += r.cantidad;
    if (c == null) missingCost++; else { cost += c; costKnownRevenue += rev; }
    if (r.boleta) { hasTicket = true; tickets.add(r.boleta); }
    if (r.fecha < minD) minD = r.fecha;
    if (r.fecha > maxD) maxD = r.fecha;

    const mk = monthKey(r.fecha);
    const m = byMonth.get(mk) || { month: mk, revenue: 0, cost: 0, units: 0, lines: 0, costMissing: 0 };
    m.revenue += rev; m.units += r.cantidad; m.lines++;
    if (c == null) m.costMissing++; else m.cost += c;
    byMonth.set(mk, m);

    const cat = r.categoria || 'Sin categoría';
    const k = byCat.get(cat) || { categoria: cat, revenue: 0, units: 0, cost: 0 };
    k.revenue += rev; k.units += r.cantidad; if (c != null) k.cost += c;
    byCat.set(cat, k);

    const p = byProd.get(r.sku) || { sku: r.sku, producto: r.producto, categoria: cat, revenue: 0, units: 0, cost: 0, last: r.fecha };
    p.revenue += rev; p.units += r.cantidad; if (c != null) p.cost += c;
    if (r.fecha > p.last) p.last = r.fecha;
    byProd.set(r.sku, p);

    if (r.sucursal) {
      const s = bySucursal.get(r.sucursal) || { sucursal: r.sucursal, revenue: 0, units: 0, prods: new Map() };
      s.revenue += rev; s.units += r.cantidad;
      const sp = s.prods.get(r.sku) || { sku: r.sku, producto: r.producto, units: 0, revenue: 0 };
      sp.units += r.cantidad; sp.revenue += rev;
      s.prods.set(r.sku, sp);
      bySucursal.set(r.sucursal, s);
    }
  }

  const months = monthRange(monthKey(minD), monthKey(maxD)).map(
    (k) => byMonth.get(k) || { month: k, revenue: 0, cost: 0, units: 0, lines: 0, costMissing: 0 }
  );
  for (const m of months) m.margin = m.revenue - m.cost;

  const inventoryValue = sum(stock.map((s) => (s.costo_unitario != null ? s.stock_actual * s.costo_unitario : 0)));

  const eom = new Date(maxD.getFullYear(), maxD.getMonth() + 1, 0).getDate();
  return {
    from: minD, to: maxD,
    lastMonthComplete: maxD.getDate() >= eom - 1,
    completeMonths: maxD.getDate() >= eom - 1 ? months : months.slice(0, -1),
    revenue, cost, units,
    grossMargin: revenue - cost,
    // margen % solo sobre ventas con costo conocido (honesto)
    marginPct: costKnownRevenue > 0 ? (costKnownRevenue - cost) / costKnownRevenue : null,
    missingCost,
    lines: sales.length,
    tickets: hasTicket ? tickets.size : null,
    avgTicket: hasTicket ? revenue / tickets.size : null,
    months,
    categories: [...byCat.values()].sort((a, b) => b.revenue - a.revenue),
    products: [...byProd.values()].sort((a, b) => b.revenue - a.revenue),
    sucursales: [...bySucursal.values()]
      .map((s) => ({ ...s, top: [...s.prods.values()].sort((a, b) => b.units - a.units).slice(0, 5), prods: undefined }))
      .sort((a, b) => b.revenue - a.revenue),
    inventoryValue,
  };
}

// ---------- Serie mensual de unidades por SKU ----------
export function unitsBySkuMonth(sales, months) {
  const idx = new Map(months.map((m, i) => [m, i]));
  const map = new Map();
  for (const r of sales) {
    let arr = map.get(r.sku);
    if (!arr) { arr = new Array(months.length).fill(0); map.set(r.sku, arr); }
    const i = idx.get(monthKey(r.fecha));
    if (i != null) arr[i] += r.cantidad;
  }
  return map;
}

// ---------- Clasificación ABC por ingreso (últimos 12 meses) ----------
export function abcClasses(sales, endDate, cfg = DEFAULTS) {
  const from = new Date(endDate); from.setFullYear(from.getFullYear() - 1);
  const rev = new Map();
  for (const r of sales) if (r.fecha > from) rev.set(r.sku, (rev.get(r.sku) || 0) + r.cantidad * r.precio_unitario);
  const total = sum([...rev.values()]);
  const sorted = [...rev.entries()].sort((a, b) => b[1] - a[1]);
  const out = new Map();
  let acc = 0;
  for (const [sku, v] of sorted) {
    const before = acc / (total || 1);
    acc += v;
    out.set(sku, before < cfg.abcA ? 'A' : before < cfg.abcB ? 'B' : 'C');
  }
  return out;
}

// ---------- Compra óptima del próximo mes ----------
// Política de revisión mensual (order-up-to):
//   d = demanda mensual proyectada (prom. ponderado de los últimos 3 meses completos)
//   SS = Z · σ_mensual · √((L + R)/30), R = 30 días de revisión
//   Nivel objetivo S = d · (L + 30)/30 + SS
//   Compra sugerida Q = max(0, S − stock actual)
export function purchasePlan(sales, stock, cfg = DEFAULTS) {
  const s = summarize(sales, stock);
  if (!s) return { rows: [], warnings: ['Sin ventas cargadas.'] };
  const months = s.months.map((m) => m.month);
  // excluir mes en curso si está incompleto (el último mes de datos podría estar a medias)
  const lastDay = s.to;
  const endOfMonth = new Date(lastDay.getFullYear(), lastDay.getMonth() + 1, 0).getDate();
  const lastComplete = lastDay.getDate() >= endOfMonth - 1;
  const useMonths = lastComplete ? months : months.slice(0, -1);
  const warnings = [];
  if (!lastComplete) warnings.push(`El mes ${months[months.length - 1]} está incompleto en los datos y no se usa para proyectar.`);
  if (useMonths.length < 3) warnings.push('Hay menos de 3 meses completos de ventas: las sugerencias son poco confiables.');

  const series = unitsBySkuMonth(sales, months);
  const abc = abcClasses(sales, s.to, cfg);
  const z = zFor(cfg.serviceLevel);
  const stockBySku = new Map(stock.map((x) => [x.sku, x]));
  const names = new Map(s.products.map((p) => [p.sku, p]));
  const skus = new Set([...series.keys(), ...stockBySku.keys()]);
  const rows = [];

  for (const sku of skus) {
    const full = series.get(sku) || new Array(months.length).fill(0);
    const hist = full.slice(0, useMonths.length);
    const last3 = hist.slice(-3);
    const w = [0.2, 0.3, 0.5].slice(-last3.length);
    const d = last3.length ? sum(last3.map((x, i) => x * w[i])) / sum(w) : 0;
    const sigma = stdev(hist.slice(-12));
    const st = stockBySku.get(sku);
    const leadAssumed = !st || st.dias_reposicion == null;
    const L = leadAssumed ? cfg.defaultLeadDays : st.dias_reposicion;
    const ss = z * sigma * Math.sqrt((L + 30) / 30);
    const target = d * (L + 30) / 30 + ss;
    const onHand = st ? st.stock_actual : null;
    const qty = onHand == null ? null : Math.max(0, Math.ceil(target - onHand));
    const unitC = st?.costo_unitario ?? null;
    const p = names.get(sku);
    rows.push({
      sku,
      producto: p?.producto || st?.producto || sku,
      categoria: p?.categoria || st?.categoria || '',
      abc: abc.get(sku) || 'C',
      demandaMes: d,
      sigma,
      stockSeguridad: Math.ceil(ss),
      puntoReorden: Math.ceil(d * L / 30 + ss),
      stockActual: onHand,
      comprar: qty,
      costo: qty != null && unitC != null ? qty * unitC : null,
      leadDays: L,
      leadAssumed,
      proveedor: st?.proveedor || '',
      urgente: onHand != null && onHand <= Math.ceil(d * L / 30 + ss) && d > 0,
    });
  }
  rows.sort((a, b) => (b.urgente - a.urgente) || ((b.costo ?? -1) - (a.costo ?? -1)));
  const noStock = rows.filter((r) => r.stockActual == null && r.demandaMes > 0).length;
  if (noStock) warnings.push(`${noStock} producto(s) con ventas no aparecen en la planilla de stock: no se puede calcular cuánto comprar.`);
  return { rows, warnings, nextMonth: addMonths(months[months.length - 1], 1), z };
}

// ---------- Recomendaciones de eliminación ----------
export function eliminationList(sales, stock, cfg = DEFAULTS) {
  if (!stock.length) return { rows: [], warnings: ['Carga tu planilla de stock para detectar productos a eliminar.'] };
  const s = summarize(sales, stock);
  const ref = s ? s.to : new Date();
  const months = s ? s.months.map((m) => m.month) : [];
  const series = s ? unitsBySkuMonth(sales, months) : new Map();
  const abc = s ? abcClasses(sales, s.to, cfg) : new Map();
  const prods = new Map(s ? s.products.map((p) => [p.sku, p]) : []);
  const rows = [];
  for (const st of stock) {
    const p = prods.get(st.sku);
    const arr = series.get(st.sku) || [];
    const last3 = sum(arr.slice(-3));
    const prev3 = sum(arr.slice(-6, -3));
    const avg3 = last3 / 3;
    const daysSince = p ? Math.floor((ref - p.last) / 86400000) : null;
    const cover = avg3 > 0 ? st.stock_actual / avg3 : (st.stock_actual > 0 ? Infinity : 0);
    const capital = st.costo_unitario != null ? st.stock_actual * st.costo_unitario : null;
    const reasons = [];
    let level = null;
    if (!p) { reasons.push('Nunca registra ventas en los datos cargados'); level = 'eliminar'; }
    else if (daysSince >= cfg.deadDays) { reasons.push(`${daysSince} días sin ventas`); level = 'eliminar'; }
    if (st.stock_actual > 0 && cover > cfg.maxCoverMonths && level !== 'eliminar') {
      reasons.push(cover === Infinity ? 'Stock sin ventas recientes' : `Cobertura de ${cover.toFixed(1)} meses`);
      level = 'revisar';
    }
    if (prev3 > 0 && last3 < prev3 * (1 - cfg.declinePct) && (abc.get(st.sku) || 'C') === 'C') {
      reasons.push(`Ventas cayeron ${Math.round((1 - last3 / prev3) * 100)}% (últ. 3 meses) y es clase C`);
      level = level || 'revisar';
    }
    if (level) rows.push({
      sku: st.sku, producto: p?.producto || st.producto || st.sku, level, reasons,
      stockActual: st.stock_actual, capital, daysSince, cover, abc: abc.get(st.sku) || 'C',
    });
  }
  rows.sort((a, b) => (a.level === b.level ? (b.capital ?? 0) - (a.capital ?? 0) : a.level === 'eliminar' ? -1 : 1));
  return { rows, warnings: [] };
}

// ---------- Pronóstico de ventas ($) ----------
// Tendencia lineal (mínimos cuadrados) + estacionalidad si hay >= 24 meses.
// Rango = ±1.28·RMSE (≈80%).
export function forecast(monthsArr, horizon = 3) {
  const y = monthsArr.map((m) => m.revenue);
  const n = y.length;
  if (n < 3) return { points: [], warning: 'Se necesitan al menos 3 meses de ventas para estimar.' };
  const win = y.slice(-Math.min(n, 24));
  const off = n - win.length;
  const xs = win.map((_, i) => i + off);
  const mx = mean(xs), my = mean(win);
  const b = sum(xs.map((x, i) => (x - mx) * (win[i] - my))) / (sum(xs.map((x) => (x - mx) ** 2)) || 1);
  const a = my - b * mx;
  let seasonal = null;
  if (n >= 24) {
    const ratios = Array.from({ length: 12 }, () => []);
    y.forEach((v, i) => {
      const t = a + b * i;
      if (t > 0) ratios[Number(monthsArr[i].month.slice(5)) - 1].push(v / t);
    });
    seasonal = ratios.map((r) => (r.length ? mean(r) : 1));
  }
  const fit = (i, mk) => Math.max(0, (a + b * i) * (seasonal ? seasonal[Number(mk.slice(5)) - 1] : 1));
  const resid = win.map((v, j) => v - fit(j + off, monthsArr[j + off].month));
  const rmse = Math.sqrt(mean(resid.map((r) => r * r)));
  const last = monthsArr[n - 1].month;
  const points = [];
  for (let h = 1; h <= horizon; h++) {
    const mk = addMonths(last, h);
    const v = fit(n - 1 + h, mk);
    points.push({ month: mk, value: v, low: Math.max(0, v - 1.28 * rmse), high: v + 1.28 * rmse });
  }
  return {
    points,
    method: seasonal ? 'Tendencia lineal + estacionalidad mensual' : 'Tendencia lineal',
    slope: b,
    warning: n < 6 ? 'Pocos meses de historia: el rango de error es amplio.' : null,
  };
}

// ---------- Cruce tendencias de mercado vs catálogo ----------
const STOP = new Set(['de', 'la', 'el', 'los', 'las', 'y', 'en', 'para', 'con', 'del', 'a', 'un', 'una', 'the', 'and', 'of', 'for']);
export const tokens = (t) =>
  String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .split(/[^a-z0-9ñ]+/).filter((w) => w.length > 2 && !STOP.has(w));

export function matchTrends(trendItems, catalogText) {
  const catTokens = new Set(catalogText.flatMap(tokens));
  return trendItems.map((it) => {
    const hits = tokens(it.title).filter((w) => catTokens.has(w));
    return { ...it, related: hits.length > 0, hits };
  });
}
