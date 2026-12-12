// =============================================================
// StockRadar · Panel
// Cada sección es una función en VIEWS. Para agregar un módulo nuevo:
//   1) añade una entrada en NAV  2) añade su función en VIEWS.
// =============================================================
import { store } from './store.js';
import { APP } from './config.js';
import { SCHEMAS, readFile, validateRows, serialize, deserialize } from './data.js';
import { DEFAULTS, summarize, purchasePlan, eliminationList, forecast, matchTrends } from './analytics.js';

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clp = new Intl.NumberFormat(APP.locale, { style: 'currency', currency: APP.currency, maximumFractionDigits: 0 });
const nf = new Intl.NumberFormat(APP.locale, { maximumFractionDigits: 0 });
const nf1 = new Intl.NumberFormat(APP.locale, { maximumFractionDigits: 1 });
const money = (v) => (v == null ? '—' : clp.format(v));
const pct = (v) => (v == null ? '—' : `${nf1.format(v * 100)}%`);
const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const mLabel = (k) => `${MONTHS[Number(k.slice(5)) - 1]} ${k.slice(2, 4)}`;
const fdate = (d) => (d ? new Date(d).toLocaleDateString(APP.locale, { day: '2-digit', month: 'short', year: 'numeric' }) : '—');
const fdatetime = (d) => new Date(d).toLocaleString(APP.locale, { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });

// Paleta de gráficos (validada para fondo oscuro; ver skill dataviz)
const C = { s1: '#338ced', s2: '#e76624', s3: '#00a888', grid: '#26303b', axis: '#3a4653', ink: '#eef2f6', ink2: '#9aa6b2' };

const I = {
  home: '<path d="M3 11 12 3l9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  upload: '<path d="M12 16V4M6 10l6-6 6 6M4 20h16"/>',
  cart: '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
  trash: '<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/>',
  trend: '<path d="m3 17 6-6 4 4 8-8"/><path d="M14 7h7v7"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  money: '<path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1A1.7 1.7 0 0 0 9 19.4a1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
};
const icon = (k, sz = 18) => `<svg width="${sz}" height="${sz}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${I[k]}</svg>`;

const NAV = [
  { sep: 'Análisis' },
  { id: 'resumen', label: 'Resumen', icon: 'home' },
  { id: 'compras', label: 'Compras del mes', icon: 'cart' },
  { id: 'eliminar', label: 'Dejar de pedir', icon: 'trash' },
  { id: 'pronostico', label: 'Pronóstico', icon: 'trend' },
  { id: 'mercado', label: 'Mercado y tendencias', icon: 'globe' },
  { sep: 'Gestión' },
  { id: 'contabilidad', label: 'Contabilidad', icon: 'money' },
  { id: 'datos', label: 'Cargar datos', icon: 'upload' },
  { id: 'registro', label: 'Registro de actividad', icon: 'list' },
  { id: 'ajustes', label: 'Ajustes', icon: 'gear' },
];

const state = { S: null, user: null, profile: null, sales: [], stock: [], meta: {}, cfg: { ...DEFAULTS }, charts: [], trends: null };

// ---------------- utilidades UI ----------------
function toast(msg) {
  document.querySelectorAll('.toast').forEach((x) => x.remove());
  const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
  document.body.append(t); setTimeout(() => t.remove(), 3800);
}
function log(type, text) { state.S.logEvent(state.user.uid, type, text).catch(() => {}); }
function destroyCharts() { state.charts.forEach((c) => c.destroy()); state.charts = []; }
function chart(canvas, cfg) { const c = new window.Chart(canvas, cfg); state.charts.push(c); return c; }
function emptyState(title, text, btn = true) {
  return `<div class="card empty"><div class="ico">${icon('upload', 26)}</div><h3>${title}</h3><p class="muted" style="max-width:460px;margin:6px auto 18px">${text}</p>
  ${btn ? '<button class="btn btn-primary" data-go="datos">Cargar mis datos</button>' : ''}</div>`;
}
function header(title, sub, actions = '') {
  return `<div class="topbar"><div><h1>${title}</h1><div class="sub">${sub}</div></div><div style="display:flex;gap:8px;flex-wrap:wrap">${actions}</div></div>`;
}
// Guarda un archivo: dentro de claude.ai usa la capacidad "downloads"; en cualquier otro sitio, descarga normal.
async function saveFile(filename, data) {
  const dl = window.claude?.use ? await window.claude.use('downloads').catch(() => null) : null;
  if (dl) {
    try { await dl.save({ filename, data }); return true; } catch (e) { if (e?.code !== 'declined') toast('No se pudo descargar en esta vista.'); return false; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(data instanceof Blob ? data : new Blob([data])); a.download = filename;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  return true;
}
async function exportXlsx(rows, name) {
  const ws = window.XLSX.utils.json_to_sheet(rows);
  const wb = window.XLSX.utils.book_new();
  window.XLSX.utils.book_append_sheet(wb, ws, name.slice(0, 30));
  const buf = window.XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
  const d = new Date(), today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  if (await saveFile(`stockradar-${name}-${today}.xlsx`, new Blob([buf]))) log('descarga', `Descargó ${name}.xlsx`);
}
const dataSourceNote = () => {
  const v = state.meta.ventas, s = state.meta.stock;
  return `Fuente: ${v ? `${esc(v.fileName)} (${nf.format(v.count)} filas, cargado ${fdate(v.updatedAt)})` : 'sin ventas'}${s ? ` · ${esc(s.fileName)} (${nf.format(s.count)} productos)` : ''}`;
};

// Opciones base de Chart.js (tema oscuro, ejes recesivos)
function baseOpts(extra = {}) {
  return {
    responsive: true, maintainAspectRatio: false, animation: { duration: 500 },
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: { display: false },
      tooltip: { backgroundColor: '#18212b', borderColor: 'rgba(255,255,255,.14)', borderWidth: 1, titleColor: C.ink, bodyColor: C.ink, padding: 10, cornerRadius: 10, boxPadding: 4 },
    },
    scales: {
      x: { grid: { display: false }, border: { color: C.axis }, ticks: { color: C.ink2, font: { size: 11 } } },
      y: { grid: { color: C.grid }, border: { display: false }, ticks: { color: C.ink2, font: { size: 11 } }, beginAtZero: true },
    },
    ...extra,
  };
}
const moneyTick = (v) => (Math.abs(v) >= 1e6 ? `$${nf1.format(v / 1e6)}M` : Math.abs(v) >= 1e3 ? `$${nf.format(v / 1e3)}k` : `$${v}`);

// ---------------- VISTAS ----------------
const VIEWS = {
  resumen() {
    const s = summarize(state.sales, state.stock);
    const name = state.profile.business || `@${state.profile.username}`;
    if (!s) return header(`Hola, ${esc(name)}`, 'Tu panel se llenará con tus datos reales.') +
      emptyState('Aún no hay ventas cargadas', 'Sube tu planilla de ventas (Excel o CSV) y, si puedes, la de stock. StockRadar no muestra cifras inventadas: todo sale de tus archivos.');
    const ms = s.months, last = ms[ms.length - 1], prev = ms[ms.length - 2];
    const delta = s.lastMonthComplete && prev && prev.revenue > 0 ? (last.revenue - prev.revenue) / prev.revenue : null;
    const plan = purchasePlan(state.sales, state.stock, state.cfg);
    const elim = eliminationList(state.sales, state.stock, state.cfg);
    const urgent = plan.rows.filter((r) => r.urgente).length;
    const buyCost = plan.rows.reduce((a, r) => a + (r.costo || 0), 0);
    const elimCap = elim.rows.filter((r) => r.level === 'eliminar').reduce((a, r) => a + (r.capital || 0), 0);
    return header(`Hola, ${esc(name)}`, `Datos del ${fdate(s.from)} al ${fdate(s.to)}`, '<button class="btn btn-sm" data-go="datos">' + icon('upload', 15) + ' Actualizar datos</button>') +
      `<div class="grid g4" style="margin-bottom:18px">
        <div class="card stat"><div class="label">Ventas ${mLabel(last.month)}${s.lastMonthComplete ? '' : ` <span class="faint">(hasta el ${s.to.getDate()})</span>`}</div><div class="value">${money(last.revenue)}</div>
          <div class="hint">${delta == null ? (s.lastMonthComplete ? 'Sin mes anterior para comparar' : 'Mes incompleto: no se compara') : `<span class="${delta >= 0 ? 'delta-up' : 'delta-down'}">${delta >= 0 ? '▲' : '▼'} ${pct(Math.abs(delta))}</span> vs ${mLabel(prev.month)}`}</div></div>
        <div class="card stat"><div class="label">Margen bruto (período)</div><div class="value">${pct(s.marginPct)}</div><div class="hint">${money(s.grossMargin)}${s.missingCost ? ` · ${nf.format(s.missingCost)} filas sin costo` : ''}</div></div>
        <div class="card stat"><div class="label">Compra sugerida próximo mes</div><div class="value">${state.stock.length ? money(buyCost) : '—'}</div><div class="hint">${state.stock.length ? `${urgent} producto(s) bajo punto de reorden` : 'Requiere planilla de stock'}</div></div>
        <div class="card stat"><div class="label">Capital en productos sin salida</div><div class="value">${state.stock.length ? money(elimCap) : '—'}</div><div class="hint">${state.stock.length ? `${elim.rows.filter((r) => r.level === 'eliminar').length} producto(s) para dejar de pedir` : 'Requiere planilla de stock'}</div></div>
      </div>
      <div class="grid g3">
        <div class="card span2"><div class="card-head"><div><h3>Ventas por mes</h3><p class="card-sub">Ingresos en ${APP.currency}${s.lastMonthComplete ? '' : ` · ${mLabel(last.month)} incompleto (barra clara)`} · pasa el cursor para ver el detalle</p></div></div><div class="chart-box"><canvas id="cMonth"></canvas></div></div>
        <div class="card"><h3>Top productos</h3><p class="card-sub">Por ingresos en el período</p>
          <ul class="list">${s.products.slice(0, 7).map((p, i) => `<li><span><span class="faint">${i + 1}.</span> ${esc(p.producto)}</span><b class="num">${money(p.revenue)}</b></li>`).join('')}</ul></div>
        <div class="card span2"><h3>Ventas por categoría</h3><p class="card-sub">Ingresos del período</p><div class="chart-box"><canvas id="cCat"></canvas></div></div>
        <div class="card"><h3>Acciones recomendadas</h3><p class="card-sub">Según tus datos de hoy</p><ul class="list">
          ${state.stock.length ? `
          <li><span>${urgent ? '<span class="tag crit">● Urgente</span>' : '<span class="tag good">✓ OK</span>'} Reponer stock</span><a href="#" data-go="compras">${urgent} SKU →</a></li>
          <li><span><span class="tag warn">▲ Revisar</span> Sin rotación</span><a href="#" data-go="eliminar">${elim.rows.length} SKU →</a></li>` :
          '<li><span class="muted">Sube tu planilla de stock para ver compras y eliminaciones.</span></li>'}
          <li><span><span class="tag A">↗</span> Pronóstico 3 meses</span><a href="#" data-go="pronostico">Ver →</a></li>
          <li><span><span class="tag B">◎</span> Tendencias Chile</span><a href="#" data-go="mercado">Ver →</a></li>
        </ul></div>
      </div><p class="faint small" style="margin-top:16px">${dataSourceNote()}</p>`;
  },
  'resumen:after'() {
    const s = summarize(state.sales, state.stock); if (!s) return;
    chart($('#cMonth'), { type: 'bar', data: { labels: s.months.map((m) => mLabel(m.month)), datasets: [{ label: 'Ventas', data: s.months.map((m) => m.revenue), backgroundColor: s.months.map((m, i) => (i === s.months.length - 1 && !s.lastMonthComplete ? 'rgba(51,140,237,.45)' : C.s1)), borderRadius: 4, maxBarThickness: 38 }] },
      options: baseOpts({ scales: { ...baseOpts().scales, y: { ...baseOpts().scales.y, ticks: { ...baseOpts().scales.y.ticks, callback: moneyTick } } },
        plugins: { ...baseOpts().plugins, tooltip: { ...baseOpts().plugins.tooltip, callbacks: { label: (c) => ` Ventas: ${money(c.raw)}`, afterLabel: (c) => ` Unidades: ${nf.format(s.months[c.dataIndex].units)}` } } } }) });
    const cats = s.categories.slice(0, 8);
    chart($('#cCat'), { type: 'bar', data: { labels: cats.map((c) => c.categoria), datasets: [{ label: 'Ventas', data: cats.map((c) => c.revenue), backgroundColor: C.s1, borderRadius: 4, maxBarThickness: 22 }] },
      options: baseOpts({ indexAxis: 'y', interaction: { mode: 'nearest', axis: 'y', intersect: false },
        scales: { x: { grid: { color: C.grid }, border: { display: false }, ticks: { color: C.ink2, callback: moneyTick } }, y: { grid: { display: false }, ticks: { color: C.ink } } },
        plugins: { ...baseOpts().plugins, tooltip: { ...baseOpts().plugins.tooltip, callbacks: { label: (c) => ` ${money(c.raw)} · ${pct(c.raw / s.revenue)} del total` } } } }) });
  },

  compras() {
    if (!state.sales.length) return header('Compras del mes', 'Cuánto pedir de cada producto') + emptyState('Faltan tus ventas', 'Necesitamos tu historial de ventas para calcular la demanda.');
    if (!state.stock.length) return header('Compras del mes', 'Cuánto pedir de cada producto') + emptyState('Falta tu planilla de stock', 'Para saber cuánto comprar necesitamos tu stock actual y, de preferencia, el costo y los días de reposición de cada producto.');
    const p = purchasePlan(state.sales, state.stock, state.cfg);
    const toBuy = p.rows.filter((r) => r.comprar > 0);
    const total = toBuy.reduce((a, r) => a + (r.costo || 0), 0);
    state._export = () => exportXlsx(p.rows.map((r) => ({ SKU: r.sku, Producto: r.producto, ABC: r.abc, 'Demanda mensual': Math.round(r.demandaMes * 10) / 10, 'Stock actual': r.stockActual, 'Stock seguridad': r.stockSeguridad, 'Punto reorden': r.puntoReorden, 'Comprar (u)': r.comprar, 'Costo compra': r.costo, 'Días reposición': r.leadDays, 'Días supuestos': r.leadAssumed ? 'sí' : 'no', Proveedor: r.proveedor })), 'compras');
    return header('Compras del mes', `Recomendación para ${mLabel(p.nextMonth)} · nivel de servicio ${pct(state.cfg.serviceLevel)}`, `<button class="btn btn-sm" data-export>${icon('upload', 15)} Descargar Excel</button>`) +
      p.warnings.map((w) => `<div class="banner">${esc(w)}</div>`).join('') +
      `<div class="grid g3" style="margin-bottom:18px">
        <div class="card stat"><div class="label">Productos a comprar</div><div class="value">${nf.format(toBuy.length)}</div><div class="hint">de ${nf.format(p.rows.length)} SKU analizados</div></div>
        <div class="card stat"><div class="label">Inversión estimada</div><div class="value">${money(total)}</div><div class="hint">${toBuy.some((r) => r.costo == null) ? 'Algunos productos no tienen costo en la planilla' : 'Según costos de tu planilla'}</div></div>
        <div class="card stat"><div class="label">Urgentes (bajo punto de reorden)</div><div class="value">${nf.format(p.rows.filter((r) => r.urgente).length)}</div><div class="hint">Pídelos primero</div></div>
      </div>
      <div class="card"><div class="toolbar"><div class="field"><label>Mostrar</label><select id="fBuy"><option value="buy">Solo los que hay que comprar</option><option value="all">Todos</option></select></div>
        <div class="field" style="flex:1"><label>Buscar</label><input id="qBuy" placeholder="Producto o SKU"></div></div>
        <div class="table-wrap"><table><thead><tr><th>Producto</th><th>ABC</th><th class="r">Demanda/mes</th><th class="r">Stock</th><th class="r">Seguridad</th><th class="r">Reorden</th><th class="r">Comprar</th><th class="r">Costo</th><th>Proveedor</th></tr></thead>
        <tbody id="tBuy"></tbody></table></div>
        <details class="how"><summary>¿Cómo se calcula?</summary><p>Demanda = promedio ponderado de los últimos 3 meses completos (50/30/20%). Stock de seguridad = Z × desviación mensual × √((días reposición + 30)/30), con Z = ${p.z} para ${pct(state.cfg.serviceLevel)} de servicio. Nivel objetivo = demanda × (días reposición + 30)/30 + seguridad. Comprar = nivel objetivo − stock actual. Si la planilla no trae días de reposición se usan ${state.cfg.defaultLeadDays} días y se marca con *. Clase ABC: A = 80% de los ingresos, B = siguiente 15%, C = resto.</p></details>
      </div>`;
  },
  'compras:after'() {
    if (!state.stock.length || !state.sales.length) return;
    const p = purchasePlan(state.sales, state.stock, state.cfg);
    const draw = () => {
      const f = $('#fBuy').value, q = $('#qBuy').value.toLowerCase();
      const rows = p.rows.filter((r) => (f === 'all' || r.comprar > 0) && (!q || `${r.producto} ${r.sku}`.toLowerCase().includes(q)));
      $('#tBuy').innerHTML = rows.length ? rows.map((r) => `<tr><td>${r.urgente ? '<span class="tag crit" title="Bajo punto de reorden">● </span> ' : ''}${esc(r.producto)}<div class="faint small">${esc(r.sku)}</div></td>
        <td><span class="tag ${r.abc}">${r.abc}</span></td><td class="r">${nf1.format(r.demandaMes)}</td><td class="r">${r.stockActual == null ? '—' : nf.format(r.stockActual)}</td>
        <td class="r">${nf.format(r.stockSeguridad)}</td><td class="r">${nf.format(r.puntoReorden)}${r.leadAssumed ? '*' : ''}</td><td class="r"><b>${r.comprar == null ? '—' : nf.format(r.comprar)}</b></td>
        <td class="r">${money(r.costo)}</td><td>${esc(r.proveedor) || '<span class="faint">—</span>'}</td></tr>`).join('') : '<tr><td colspan="9" class="muted" style="text-align:center;padding:30px">No hay productos que comprar con estos filtros.</td></tr>';
    };
    $('#fBuy').onchange = draw; $('#qBuy').oninput = draw; draw();
  },

  eliminar() {
    if (!state.stock.length) return header('Dejar de pedir', 'Productos que no rotan') + emptyState('Falta tu planilla de stock', 'Con tu stock actual y tus ventas detectamos qué productos no se venden y cuánto capital tienen inmovilizado.');
    const e = eliminationList(state.sales, state.stock, state.cfg);
    const del = e.rows.filter((r) => r.level === 'eliminar'), rev = e.rows.filter((r) => r.level === 'revisar');
    const cap = (a) => a.reduce((s, r) => s + (r.capital || 0), 0);
    state._export = () => exportXlsx(e.rows.map((r) => ({ SKU: r.sku, Producto: r.producto, Recomendación: r.level === 'eliminar' ? 'Dejar de pedir' : 'Revisar', Motivo: r.reasons.join('; '), 'Stock actual': r.stockActual, 'Capital inmovilizado': r.capital, 'Días sin venta': r.daysSince, ABC: r.abc })), 'dejar-de-pedir');
    return header('Dejar de pedir', `Sin ventas en ${state.cfg.deadDays} días, cobertura mayor a ${state.cfg.maxCoverMonths} meses o caída fuerte`, `<button class="btn btn-sm" data-export>${icon('upload', 15)} Descargar Excel</button>`) +
      `<div class="grid g3" style="margin-bottom:18px">
        <div class="card stat"><div class="label"><span class="tag crit">✕ Dejar de pedir</span></div><div class="value">${nf.format(del.length)}</div><div class="hint">${money(cap(del))} inmovilizados</div></div>
        <div class="card stat"><div class="label"><span class="tag warn">▲ Revisar</span></div><div class="value">${nf.format(rev.length)}</div><div class="hint">${money(cap(rev))} inmovilizados</div></div>
        <div class="card stat"><div class="label">Productos en stock analizados</div><div class="value">${nf.format(state.stock.length)}</div><div class="hint">Umbrales editables en Ajustes</div></div>
      </div>
      <div class="card">${e.rows.length ? `<div class="table-wrap"><table><thead><tr><th>Producto</th><th>Recomendación</th><th>Motivo</th><th class="r">Stock</th><th class="r">Capital</th><th>ABC</th></tr></thead><tbody>
        ${e.rows.map((r) => `<tr><td>${esc(r.producto)}<div class="faint small">${esc(r.sku)}</div></td><td>${r.level === 'eliminar' ? '<span class="tag crit">✕ Dejar de pedir</span>' : '<span class="tag warn">▲ Revisar</span>'}</td>
        <td class="small" style="white-space:normal;min-width:220px">${r.reasons.map(esc).join('<br>')}</td><td class="r">${nf.format(r.stockActual)}</td><td class="r">${money(r.capital)}</td><td><span class="tag ${r.abc}">${r.abc}</span></td></tr>`).join('')}
        </tbody></table></div>` : '<div class="empty"><div class="ico" style="color:#53c556">✓</div><h3>Todo tu stock está rotando</h3><p class="muted">Ningún producto cumple los criterios de eliminación.</p></div>'}
        <details class="how"><summary>¿Cómo se decide?</summary><p><b>Dejar de pedir</b>: el producto no registra ventas en los datos cargados, o lleva ${state.cfg.deadDays}+ días sin venderse (contado hasta la última fecha de tus ventas). <b>Revisar</b>: stock que cubre más de ${state.cfg.maxCoverMonths} meses al ritmo de los últimos 3 meses, o productos clase C cuyas ventas cayeron más de ${pct(state.cfg.declinePct)}. Capital = stock × costo unitario.</p></details></div>`;
  },

  pronostico() {
    const s = summarize(state.sales, state.stock);
    if (!s) return header('Pronóstico de ventas', 'Estimado de los próximos meses') + emptyState('Faltan tus ventas', 'Con al menos 3 meses de historial podemos estimar tus próximas ventas.');
    const f = forecast(s.completeMonths, 3);
    if (!f.points.length) return header('Pronóstico de ventas', 'Estimado de los próximos meses') + `<div class="banner">${esc(f.warning)}</div>`;
    const tot = f.points.reduce((a, p) => a + p.value, 0);
    return header('Pronóstico de ventas', `Método: ${f.method} · rango ≈ 80% de confianza`) +
      (!s.lastMonthComplete ? `<div class="banner info">${mLabel(s.months[s.months.length - 1].month)} está incompleto en tus datos (último registro: ${fdate(s.to)}); no se usa para estimar.</div>` : '') +
      (f.warning ? `<div class="banner">${esc(f.warning)}</div>` : '') +
      `<div class="grid g4" style="margin-bottom:18px">${f.points.map((p) => `<div class="card stat"><div class="label">${mLabel(p.month)}</div><div class="value">${money(p.value)}</div><div class="hint">Entre ${money(p.low)} y ${money(p.high)}</div></div>`).join('')}
        <div class="card stat"><div class="label">Total 3 meses</div><div class="value">${money(tot)}</div><div class="hint">Tendencia: <span class="${f.slope >= 0 ? 'delta-up' : 'delta-down'}">${f.slope >= 0 ? '▲' : '▼'} ${money(Math.abs(f.slope))}/mes</span></div></div></div>
      <div class="card"><h3>Historia y proyección</h3><div class="legend"><span><i style="background:${C.s1}"></i>Ventas reales</span><span><i style="background:${C.s2}"></i>Pronóstico</span><span><i style="background:rgba(231,102,36,.25)"></i>Rango probable</span></div>
      <div class="chart-box tall"><canvas id="cFc"></canvas></div>
      <p class="faint small">El pronóstico usa solo tus ventas pasadas. Promociones, quiebres de stock o cambios del mercado pueden alterarlo. ${dataSourceNote()}</p></div>`;
  },
  'pronostico:after'() {
    const s = summarize(state.sales, state.stock); if (!s) return;
    const f = forecast(s.completeMonths, 3); if (!f.points.length) return;
    const hist = s.completeMonths.slice(-24);
    const labels = [...hist.map((m) => mLabel(m.month)), ...f.points.map((p) => mLabel(p.month))];
    const pad = (arr, before) => [...new Array(before).fill(null), ...arr];
    const lastV = hist[hist.length - 1].revenue;
    const fcLine = pad([lastV, ...f.points.map((p) => p.value)], hist.length - 1);
    const o = baseOpts();
    chart($('#cFc'), { type: 'line', data: { labels, datasets: [
      { label: 'Rango alto', data: pad([lastV, ...f.points.map((p) => p.high)], hist.length - 1), borderWidth: 0, pointRadius: 0, fill: '+1', backgroundColor: 'rgba(231,102,36,.18)' },
      { label: 'Rango bajo', data: pad([lastV, ...f.points.map((p) => p.low)], hist.length - 1), borderWidth: 0, pointRadius: 0, fill: false },
      { label: 'Ventas reales', data: hist.map((m) => m.revenue), borderColor: C.s1, backgroundColor: C.s1, borderWidth: 2, pointRadius: 3, pointHoverRadius: 6, tension: .25 },
      { label: 'Pronóstico', data: fcLine, borderColor: C.s2, backgroundColor: C.s2, borderWidth: 2, borderDash: [6, 5], pointRadius: 4, pointHoverRadius: 7, tension: .25 },
    ] }, options: { ...o, scales: { ...o.scales, y: { ...o.scales.y, ticks: { ...o.scales.y.ticks, callback: moneyTick } } },
      plugins: { ...o.plugins, tooltip: { ...o.plugins.tooltip, filter: (i) => i.raw != null && !(i.datasetIndex === 3 && i.dataIndex === hist.length - 1) && !(i.datasetIndex < 2 && i.dataIndex === hist.length - 1), callbacks: { label: (c) => ` ${c.dataset.label}: ${money(c.raw)}` } } } } });
  },

  mercado() {
    const s = summarize(state.sales, state.stock);
    const t = state.trends;
    const catalog = s ? [...s.categories.map((c) => c.categoria), ...s.products.map((p) => p.producto)] : state.stock.map((x) => `${x.producto || ''} ${x.categoria || ''}`);
    const block = (src, title, sub) => {
      if (!src || !src.items?.length) return `<div class="card"><h3>${title}</h3><p class="card-sub">${sub}</p><div class="banner info">${esc(src?.note || 'Aún no hay datos de esta fuente. Se actualizan automáticamente cada día (ver README).')}</div></div>`;
      const items = matchTrends(src.items, catalog);
      return `<div class="card"><div class="card-head"><div><h3>${title}</h3><p class="card-sub">${sub}</p></div></div>
        <ul class="list">${items.slice(0, 15).map((it, i) => `<li><div class="trend-item"><span class="trend-rank">${i + 1}</span><div><div>${it.url ? `<a href="${esc(it.url)}" target="_blank" rel="noopener">${esc(it.title)}</a>` : esc(it.title)} ${it.related ? `<span class="tag good" title="Coincide con: ${esc(it.hits.join(', '))}">✓ Relacionado con tu catálogo</span>` : ''}</div>
          <div class="faint small">${[it.traffic && `${esc(it.traffic)} búsquedas`, it.geo && esc(it.geo), it.news?.[0] && esc(it.news[0].source)].filter(Boolean).join(' · ')}</div></div></div></li>`).join('')}</ul>
        <p class="faint small">Fuente: <a href="${esc(src.url)}" target="_blank" rel="noopener">${esc(src.label)}</a> · actualizado ${src.fetchedAt ? fdatetime(src.fetchedAt) : '—'}</p></div>`;
    };
    const near = s && s.sucursales.length
      ? `<div class="grid g2">${s.sucursales.slice(0, 6).map((x) => `<div class="card"><h3>${esc(x.sucursal)}</h3><p class="card-sub">${money(x.revenue)} · ${nf.format(x.units)} unidades</p><ul class="list">${x.top.map((p, i) => `<li><span><span class="faint">${i + 1}.</span> ${esc(p.producto)}</span><span class="num muted">${nf.format(p.units)} u</span></li>`).join('')}</ul></div>`).join('')}</div>`
      : `<div class="card"><p class="muted" style="margin:0">Para comparar tu mercado cercano por zona, agrega a tu planilla de ventas una columna <code>sucursal</code> o <code>comuna</code>. Así verás qué se vende más en cada lugar.</p></div>`;
    return header('Mercado y tendencias', 'Lo que se vende en tu zona, en Chile y en el mundo') +
      `<h3 style="margin:6px 0 12px">Tu mercado cercano <span class="faint small">(según tus ventas por sucursal/comuna)</span></h3>${near}
      <h3 style="margin:28px 0 12px">Chile y el mundo</h3>
      <div class="banner info">Las tendencias vienen de fuentes públicas oficiales y se marcan <b>✓ Relacionado</b> cuando coinciden con tus categorías o productos: son candidatas para probar como productos nuevos. Google no publica tendencias diarias por región dentro de Chile, por eso el nivel regional usa tus propias ventas por sucursal.</div>
      <div class="grid g2">
        ${block(t?.sources?.ml_cl, 'Más buscado en Mercado Libre Chile', 'Términos en tendencia en el marketplace más grande del país')}
        ${block(t?.sources?.google_cl, 'Tendencias de búsqueda · Chile', 'Google Trends, búsquedas en alza hoy')}
        ${block(t?.sources?.google_world, 'Tendencias de búsqueda · Mundo', 'Google Trends en EE.UU., México, España, Brasil, Argentina y Reino Unido')}
      </div>`;
  },

  contabilidad() {
    const s = summarize(state.sales, state.stock);
    if (!s) return header('Contabilidad', 'Ingresos, costos y margen') + emptyState('Sin movimientos', 'Carga tus ventas para ver tu estado de resultados mensual.');
    const rows = [...s.months].reverse();
    state._export = () => exportXlsx(s.months.map((m) => ({ Mes: m.month, Ingresos: Math.round(m.revenue), Costo: Math.round(m.cost), 'Margen bruto': Math.round(m.margin), 'Margen %': m.revenue ? Math.round((m.margin / m.revenue) * 1000) / 10 : null, Unidades: m.units, 'Líneas de venta': m.lines, 'Filas sin costo': m.costMissing })), 'contabilidad');
    return header('Contabilidad', `Del ${fdate(s.from)} al ${fdate(s.to)}`, `<button class="btn btn-sm" data-export>${icon('upload', 15)} Descargar Excel</button>`) +
      (s.missingCost ? `<div class="banner">${nf.format(s.missingCost)} filas de venta no tienen costo (ni en la venta ni en la planilla de stock): su costo no se suma y el margen se calcula solo sobre ventas con costo conocido.</div>` : '') +
      `<div class="grid g4" style="margin-bottom:18px">
        <div class="card stat"><div class="label">Ingresos totales</div><div class="value">${money(s.revenue)}</div><div class="hint">${nf.format(s.units)} unidades</div></div>
        <div class="card stat"><div class="label">Costo de ventas</div><div class="value">${money(s.cost)}</div><div class="hint">Costo de lo vendido</div></div>
        <div class="card stat"><div class="label">Margen bruto</div><div class="value">${money(s.grossMargin)}</div><div class="hint">${pct(s.marginPct)}</div></div>
        <div class="card stat"><div class="label">${s.avgTicket != null ? 'Ticket promedio' : 'Valor del inventario'}</div><div class="value">${s.avgTicket != null ? money(s.avgTicket) : state.stock.length ? money(s.inventoryValue) : '—'}</div><div class="hint">${s.avgTicket != null ? `${nf.format(s.tickets)} boletas` : 'Stock × costo'}</div></div>
      </div>
      <div class="card"><h3>Estado de resultados mensual</h3><p class="card-sub">No incluye gastos fijos (arriendo, sueldos); agrégalos en tu contabilidad formal.</p>
      <div class="table-wrap"><table><thead><tr><th>Mes</th><th class="r">Ingresos</th><th class="r">Costo</th><th class="r">Margen bruto</th><th class="r">Margen %</th><th class="r">Unidades</th></tr></thead><tbody>
      ${rows.map((m) => `<tr><td>${mLabel(m.month)}</td><td class="r">${money(m.revenue)}</td><td class="r">${money(m.cost)}${m.costMissing ? ' <span class="tag warn" title="Filas sin costo">!</span>' : ''}</td><td class="r">${money(m.margin)}</td><td class="r">${m.revenue ? pct(m.margin / m.revenue) : '—'}</td><td class="r">${nf.format(m.units)}</td></tr>`).join('')}
      <tr><td><b>Total</b></td><td class="r"><b>${money(s.revenue)}</b></td><td class="r"><b>${money(s.cost)}</b></td><td class="r"><b>${money(s.grossMargin)}</b></td><td class="r"><b>${pct(s.marginPct)}</b></td><td class="r"><b>${nf.format(s.units)}</b></td></tr>
      </tbody></table></div></div>`;
  },

  datos() {
    const card = (kind) => {
      const m = state.meta[kind], sc = SCHEMAS[kind];
      const req = Object.entries(sc.fields).filter(([, d]) => d.req).map(([f]) => `<code>${f}</code>`).join(' ');
      const opt = Object.entries(sc.fields).filter(([, d]) => !d.req).map(([f]) => `<code>${f}</code>`).join(' ');
      return `<div class="card"><h3>Planilla de ${sc.label.toLowerCase()}</h3><p class="card-sub">Obligatorias: ${req}<br>Opcionales: ${opt}</p>
        <label class="drop" data-drop="${kind}"><input type="file" accept=".xlsx,.xls,.csv" data-file="${kind}">${icon('upload', 28)}<b>Arrastra tu archivo o haz clic</b><span class="muted small">Excel (.xlsx, .xls) o CSV · reemplaza la carga anterior</span></label>
        <div class="status-line" id="st-${kind}">${m ? `<span class="tag good">✓ Cargado</span> ${esc(m.fileName)} · ${nf.format(m.count)} filas · ${fdate(m.updatedAt)}${m.errors ? ` · <span class="tag warn">${m.errors} filas descartadas</span>` : ''}` : '<span class="faint">Sin archivo cargado</span>'}</div>
        <div id="err-${kind}"></div></div>`;
    };
    return header('Cargar datos', 'Tus planillas son la única fuente de las cifras del panel') +
      `<div class="banner info">Exporta tus ventas desde tu sistema, caja o tienda online a Excel/CSV. Los nombres de columna pueden variar (ej. <code>codigo</code> en vez de <code>sku</code>); los reconocemos automáticamente. Las filas con errores se muestran y no se usan.
      <br>Plantillas (se abren en Excel): <a href="data/plantilla-ventas.csv" data-tpl="data/plantilla-ventas.csv">ventas</a> · <a href="data/plantilla-stock.csv" data-tpl="data/plantilla-stock.csv">stock</a></div>
      <div class="grid g2">${card('ventas')}${card('stock')}</div>`;
  },
  'datos:after'() {
    document.querySelectorAll('[data-file]').forEach((inp) => inp.addEventListener('change', () => inp.files[0] && handleFile(inp.dataset.file, inp.files[0])));
    document.querySelectorAll('[data-drop]').forEach((d) => {
      d.addEventListener('dragover', (e) => { e.preventDefault(); d.classList.add('over'); });
      d.addEventListener('dragleave', () => d.classList.remove('over'));
      d.addEventListener('drop', (e) => { e.preventDefault(); d.classList.remove('over'); const f = e.dataTransfer.files[0]; if (f) handleFile(d.dataset.drop, f); });
    });
  },

  registro() {
    return header('Registro de actividad', 'Todo lo que se ha hecho en tu cuenta') + '<div class="card"><div id="logBox"><span class="loader"></span></div></div>';
  },
  async 'registro:after'() {
    const l = await state.S.getLog(state.user.uid);
    const box = $('#logBox'); if (!box) return;
    box.innerHTML = l.length ? `<div class="table-wrap"><table><thead><tr><th>Fecha</th><th>Tipo</th><th>Detalle</th></tr></thead><tbody>${l.map((e) => `<tr><td class="num">${fdatetime(e.at)}</td><td><span class="tag C">${esc(e.type)}</span></td><td style="white-space:normal">${esc(e.text)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">Sin actividad aún.</p>';
  },

  ajustes() {
    const c = state.cfg;
    const opt = (v, cur, lbl) => `<option value="${v}" ${Number(cur) === v ? 'selected' : ''}>${lbl}</option>`;
    return header('Ajustes', 'Parámetros de las recomendaciones') + `<div class="card" style="max-width:640px"><form id="cfgForm">
      <div class="field"><label>Nivel de servicio (probabilidad de no quedarse sin stock)</label><select name="serviceLevel">${[0.8, 0.85, 0.9, 0.95, 0.975, 0.99].map((v) => opt(v, c.serviceLevel, pct(v))).join('')}</select></div>
      <div class="field"><label>Días sin ventas para "dejar de pedir"</label><input name="deadDays" type="number" min="15" max="720" value="${c.deadDays}"></div>
      <div class="field"><label>Meses de cobertura considerados sobre-stock</label><input name="maxCoverMonths" type="number" min="1" max="36" step="0.5" value="${c.maxCoverMonths}"></div>
      <div class="field"><label>Días de reposición a suponer si la planilla no los trae</label><input name="defaultLeadDays" type="number" min="1" max="180" value="${c.defaultLeadDays}"></div>
      <button class="btn btn-primary" type="submit">Guardar ajustes</button></form></div>`;
  },
  'ajustes:after'() {
    $('#cfgForm').onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      for (const [k, v] of fd) state.cfg[k] = Number(v);
      await state.S.saveSettings(state.user.uid, state.cfg);
      log('ajustes', `Ajustes guardados: servicio ${pct(state.cfg.serviceLevel)}, ${state.cfg.deadDays} días sin venta, cobertura ${state.cfg.maxCoverMonths} meses, reposición ${state.cfg.defaultLeadDays} días`);
      toast('Ajustes guardados');
    };
  },
};

// ---------------- carga de archivos ----------------
async function handleFile(kind, file) {
  const st = $(`#st-${kind}`), errBox = $(`#err-${kind}`);
  st.innerHTML = '<span class="loader"></span> Leyendo archivo…'; errBox.innerHTML = '';
  try {
    if (file.size > 25 * 1024 * 1024) throw new Error('El archivo supera 25 MB.');
    const raw = await readFile(file);
    if (!raw.length) throw new Error('El archivo no tiene filas.');
    const v = validateRows(raw, kind);
    if (v.missing.length) throw new Error(`Faltan columnas obligatorias: ${v.missing.join(', ')}. Columnas encontradas: ${Object.keys(raw[0]).join(', ')}`);
    if (!v.ok.length) throw new Error('Ninguna fila es válida. Revisa el formato.');
    let rows = v.ok;
    if (kind === 'stock') { // SKU duplicado: se suma el stock
      const m = new Map();
      for (const r of rows) { const p = m.get(r.sku); if (p) p.stock_actual += r.stock_actual; else m.set(r.sku, { ...r }); }
      rows = [...m.values()];
    }
    const meta = { fileName: file.name, errors: v.errors.length };
    await state.S.saveDataset(state.user.uid, kind, serialize(rows), meta);
    state[kind === 'ventas' ? 'sales' : 'stock'] = rows;
    state.meta[kind] = { ...meta, count: rows.length, updatedAt: new Date().toISOString() };
    log('carga', `Cargó ${SCHEMAS[kind].label.toLowerCase()}: ${file.name} (${rows.length} filas válidas, ${v.errors.length} descartadas)`);
    toast(`${SCHEMAS[kind].label}: ${nf.format(rows.length)} filas cargadas`);
    render('datos');
    if (v.errors.length) {
      $(`#err-${kind}`).innerHTML = `<div class="banner" style="margin-top:12px"><b>${v.errors.length} filas descartadas</b> (no se usan en los cálculos):<ul style="margin:6px 0 0;padding-left:18px">${v.errors.slice(0, 12).map((e) => `<li>Fila ${e.row}: ${esc(e.msg)}</li>`).join('')}${v.errors.length > 12 ? `<li>…y ${v.errors.length - 12} más</li>` : ''}</ul></div>`;
    }
  } catch (e) {
    st.innerHTML = '<span class="tag crit">✕ Error</span>';
    errBox.innerHTML = `<div class="banner" style="margin-top:12px">${esc(e.message)}</div>`;
  }
}

// ---------------- navegación ----------------
function renderNav(active) {
  $('#nav').innerHTML = NAV.map((n) => (n.sep ? `<div class="nav-sep">${n.sep}</div>` : `<button class="navbtn ${n.id === active ? 'active' : ''}" data-go="${n.id}">${icon(n.icon)}${n.label}</button>`)).join('');
}
function render(view) {
  if (!VIEWS[view]) view = 'resumen';
  destroyCharts(); state._export = null;
  renderNav(view);
  $('#main').innerHTML = VIEWS[view]();
  if (VIEWS[`${view}:after`]) VIEWS[`${view}:after`]();
  $('#sidebar').classList.remove('open');
  if (location.hash.slice(1) !== view) history.replaceState(null, '', `#${view}`);
  window.scrollTo(0, 0);
}
document.addEventListener('click', (e) => {
  const go = e.target.closest('[data-go]');
  if (go) { e.preventDefault(); render(go.dataset.go); return; }
  if (e.target.closest('[data-export]') && state._export) state._export();
  const tpl = e.target.closest('[data-tpl]');
  if (tpl) { e.preventDefault(); fetch(tpl.dataset.tpl).then((r) => r.blob()).then((b) => saveFile(tpl.dataset.tpl.split('/').pop(), b)); }
});
window.addEventListener('hashchange', () => render(location.hash.slice(1)));
$('#menuBtn').onclick = () => $('#sidebar').classList.toggle('open');

// ---------------- inicio ----------------
(async function init() {
  state.S = await store();
  $('#logout').onclick = async () => { await state.S.signOut(); location.href = 'index.html'; };
  state.S.onUser(async (u) => {
    if (!u) { location.href = 'index.html#entrar'; return; }
    if (state.user?.uid === u.uid) return;
    state.user = u;
    state.profile = await state.S.getProfile(u.uid);
    if (!state.profile?.username) { location.href = 'index.html'; return; }
    Object.assign(state.cfg, state.profile.settings || {});
    $('#meUser').textContent = `@${state.profile.username}`;
    $('#meBiz').textContent = state.profile.business || u.email;
    const av = $('#meAvatar');
    if (u.photo) { const i = new Image(); i.src = u.photo; i.alt = ''; i.referrerPolicy = 'no-referrer'; av.append(i); } else av.textContent = state.profile.username[0].toUpperCase();
    $('#modeTag').textContent = state.S.mode === 'local' ? 'Modo local · datos solo en este navegador' : 'Sincronizado en la nube';
    const [v, s] = await Promise.all([state.S.loadDataset(u.uid, 'ventas'), state.S.loadDataset(u.uid, 'stock')]);
    if (v) { state.sales = deserialize(v.rows).filter((r) => r.fecha); state.meta.ventas = v.meta; }
    if (s) { state.stock = s.rows; state.meta.stock = s.meta; }
    try { const r = await fetch('data/trends.json', { cache: 'no-cache' }); if (r.ok) state.trends = await r.json(); } catch { /* sin tendencias */ }
    $('#pageLoader').remove();
    render(location.hash.slice(1) || 'resumen');
  });
})();
