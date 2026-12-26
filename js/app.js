// =============================================================
// StockRadar · Panel
// Cada sección es una función en VIEWS. Para agregar un módulo nuevo:
//   1) añade una entrada en NAV  2) añade su función en VIEWS.
// =============================================================
import { store } from './store.js?v=202612260151';
import { APP } from './config.js?v=202612260151';
import { SCHEMAS, readFile, validateRows, serialize, deserialize, rowsFromCsvText, mapHeaders, aoaToRows } from './data.js?v=202612260151';
import { sellar, abrir, validarMaestra, parseRut } from './vault.js?v=202612260151';
import { DEFAULTS, summarize, purchasePlan, eliminationList, forecast, matchTrends } from './analytics.js?v=202612260151';
import { FIN_DEFAULTS, GASTO_CATS, IVA, resultadoMensual, puntoEquilibrio, gastosFijosMensuales, gastosDelMes, avanceMeta, precioSugerido, desglosePrecio, alertas, netoVenta, netoCosto } from './finance.js?v=202612260151';
import { detectRubros, recommend, commercialCalendar } from './market.js?v=202612260151';
import { demoStore } from './demo.js?v=202612260151';
import { accionesSemana, semanaKey as semanaKeyActual } from './week.js?v=202612260151';
import { cuentasPorCobrar, antiguedad, proyeccion, textoCobro, ymd as ymdCash } from './cash.js?v=202612260151';
import { rcvKind, parseRCV, mergeDocs, resumenRCV, periodoLabel, venceF29, perfilEmpresa, sugerenciasEmpresa, TIPO_DOC } from './sii.js?v=202612260151';
import { clientes, patronesSemana, patronesMes, simularDescuento, ordenesPorProveedor, textoPedido, waPhone, resumenPagos } from './ops.js?v=202612260151';
import { COLORES, FONDOS, applyBrand, compressImage, validHex } from './brand.js?v=202612260151';
import { productVerdicts, relatedTrending, tiktokSearchUrl, analyzeVideos } from './assistant.js?v=202612260151';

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
  bot: '<rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 8V4M8 14h.01M16 14h.01M9 18h6"/>',
  doc: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>',
  cash: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 12h.01M18 12h.01"/>',
  bank: '<path d="M3 10 12 4l9 6M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  clip: '<rect x="5" y="4" width="14" height="18" rx="2"/><path d="M9 4V2h6v2M9 11h6M9 15h6"/>',
  wallet: '<rect x="3" y="6" width="18" height="14" rx="2"/><path d="M3 10h18M16 15h2"/>',
  spark: '<path d="M12 2l2.4 6.6L21 11l-6.6 2.4L12 20l-2.4-6.6L3 11l6.6-2.4z"/>',
  receipt: '<path d="M5 2h14v20l-3-2-2 2-2-2-2 2-2-2-3 2z"/><path d="M9 7h6M9 11h6M9 15h4"/>',
  tag: '<path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1A1.7 1.7 0 0 0 9 19.4a1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
};
const icon = (k, sz = 18) => `<svg width="${sz}" height="${sz}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${I[k]}</svg>`;

const NAV = [
  { sep: 'Análisis' },
  { id: 'resumen', label: 'Resumen', icon: 'home' },
  { id: 'caja', label: 'Flujo de caja', icon: 'cash' },
  { id: 'sii', label: 'SII: compras y ventas', icon: 'bank', req: 'rcv' },
  { id: 'asistente', label: 'Asistente de productos', icon: 'bot', prod: true, req: 'stock' },
  { id: 'compras', label: 'Compras del mes', icon: 'cart', prod: true, req: 'ventasStock' },
  { id: 'eliminar', label: 'Dejar de pedir', icon: 'trash', prod: true, req: 'stock' },
  { id: 'pronostico', label: 'Pronóstico', icon: 'trend', prod: true, req: 'ventas' },
  { id: 'virales', label: 'Productos virales', icon: 'spark', prod: true, req: 'productos' },
  { id: 'clientes', label: 'Clientes', icon: 'users', req: 'clientes' },
  { id: 'patrones', label: 'Días de venta', icon: 'cal', prod: true, req: 'ventas' },
  { id: 'mercado', label: 'Mercado y tendencias', icon: 'globe', prod: true, req: 'productos' },
  { sep: 'Gestión' },
  { id: 'contabilidad', label: 'Contabilidad', icon: 'money', req: 'contab' },
  { id: 'reporte', label: 'Reporte mensual', icon: 'doc', req: 'contab' },
  { id: 'ordenes', label: 'Órdenes de compra', icon: 'clip', prod: true, req: 'ventasStock' },
  { id: 'pagos', label: 'Pagos a proveedores', icon: 'wallet' },
  { id: 'gastos', label: 'Gastos y equilibrio', icon: 'receipt' },
  { id: 'precios', label: 'Calculadora de precios', icon: 'tag', prod: true, req: 'productos' },
  { id: 'datos', label: 'Cargar datos', icon: 'upload' },
  { id: 'registro', label: 'Registro de actividad', icon: 'list' },
  { id: 'ajustes', label: 'Ajustes', icon: 'gear' },
];

// Qué planilla necesita cada sección para funcionar
const REQ = {
  ventas: { ok: (c) => c.ventas, falta: 'tu planilla de ventas por producto' },
  stock: { ok: (c) => c.stock, falta: 'tu planilla de stock' },
  ventasStock: { ok: (c) => c.ventas && c.stock, falta: (c) => (c.ventas ? 'tu planilla de stock' : c.stock ? 'tu planilla de ventas por producto' : 'tus planillas de ventas y de stock') },
  productos: { ok: (c) => c.ventas || c.stock, falta: 'tu planilla de ventas o de stock' },
  rcv: { ok: (c) => c.rcv, falta: 'las planillas del SII (Registro de Compras y Ventas)' },
  clientes: { ok: (c) => c.rcv || c.clientesCol, falta: 'las planillas del SII o una planilla de ventas con columna "cliente"' },
  contab: { ok: (c) => c.ventas || c.rcv, falta: 'tu planilla de ventas o las planillas del SII' },
};
const datosCargados = () => ({ ventas: state.sales.length > 0, stock: state.stock.length > 0, rcv: state.rcv.length > 0, clientesCol: state.sales.some((r) => r.cliente) });
// Estado de una sección: 'ok' (se muestra), 'bloq' (falta una planilla) u 'oculta' (no aplica al tipo de empresa)
function estadoSeccion(n, k = ctx(), c = datosCargados()) {
  if (n.sep || !n.req) return 'ok';
  if (n.prod && k.perfil.tipo === 'servicios' && !state.cfg.verTodo) return 'oculta';
  return REQ[n.req].ok(c) ? 'ok' : 'bloq';
}
const faltaDe = (n, c = datosCargados()) => { const f = REQ[n.req].falta; return typeof f === 'function' ? f(c) : f; };

const state = { S: null, user: null, profile: null, sales: [], stock: [], gastos: [], pagos: [], ordenes: [], rcv: [], cobros: [], meta: {}, cfg: { ...DEFAULTS, ...FIN_DEFAULTS }, charts: [], trends: null, viral: null, rubros: [], brand: { logo: null, foto: null }, vault: { bloque: null, abierta: null, timer: null } };

// Todo lo que se calcula a partir de los datos, en un solo lugar
function ctx() {
  const cfg = state.cfg;
  const s = summarize(state.sales, state.stock);
  const plan = purchasePlan(state.sales, state.stock, cfg);
  const elim = eliminationList(state.sales, state.stock, cfg);
  const res = s ? resultadoMensual(s.months, state.gastos, cfg) : [];
  const resComp = s ? resultadoMensual(s.completeMonths, state.gastos, cfg) : [];
  const last12 = resComp.slice(-12);
  const vn = last12.reduce((a, m) => a + m.ventasNetas, 0), mb = last12.reduce((a, m) => a + m.margenBruto, 0);
  const rcv = state.rcv.length ? resumenRCV(state.rcv) : null;
  // Sin planilla por producto: margen aproximado con el RCV (ventas netas − compras netas)
  let margenNeto = vn > 0 ? mb / vn : null;
  if (margenNeto == null && rcv) {
    const ps = rcv.porPeriodo.slice(-12), v = ps.reduce((a, p) => a + p.ventasNetas, 0), c = ps.reduce((a, p) => a + p.comprasNetas, 0);
    margenNeto = v > 0 ? (v - c) / v : null;
  }
  const fijos = gastosFijosMensuales(state.gastos);
  const eq = puntoEquilibrio(fijos, margenNeto, cfg);
  const metaInfo = s ? avanceMeta(cfg.metaMensual, s.months[s.months.length - 1], s.to, s.lastMonthComplete) : null;
  const pagos = resumenPagos(state.pagos);
  const al = alertas({ summary: s, plan, elim, gastos: state.gastos, cfg, metaInfo, eq, pagos });
  const caja = cajaCtx(s, rcv);
  if (caja.atraso.length) al.unshift({ level: caja.atraso.some((i) => i.diasAtraso > 30) ? 'crit' : 'warn', text: `Tienes ${money(caja.aging.vencido)} por cobrar vencido en ${caja.atraso.length} documento(s)${caja.atraso[0] ? `; el más atrasado: ${caja.atraso[0].cliente} (${caja.atraso[0].diasAtraso} días)` : ''}.`, go: 'caja' });
  if (caja.tieneSaldo && caja.p.primerNegativo) al.unshift({ level: 'crit', text: `Según tu flujo de caja, el ${fdate(caja.p.primerNegativo.fecha + 'T00:00:00')} tu caja quedaría en ${money(caja.p.primerNegativo.saldo)}. Adelanta cobros o reprograma pagos.`, go: 'caja' });
  const perfil = perfilEmpresa({ elegido: cfg.tipoEmpresa, haySalesProductos: state.sales.length > 0, hayStock: state.stock.length > 0, rcv });
  const sug = sugerenciasEmpresa({ perfil, rcv, gastos: state.gastos, pagos: state.pagos, hayStock: state.stock.length > 0, haySalesProductos: state.sales.length > 0, money });
  return { s, plan, elim, res, margenNeto, fijos, eq, metaInfo, alerts: al, pagos, rcv, perfil, sug, caja };
}
// Flujo de caja: cuentas por cobrar (RCV + manuales), pagos, gastos fijos, F29 y ventas estimadas
function cajaCtx(s, rcv) {
  const c = state.cfg, hoy = new Date();
  const cobrar = cuentasPorCobrar(state.rcv, state.cobros, { plazo: Number(c.plazoCobro) || 30, hoy });
  const aging = antiguedad(cobrar);
  const atraso = cobrar.filter((i) => i.saldo > 0 && i.diasAtraso > 0);
  const pend = resumenPagos(state.pagos).pend;
  const ivas = rcv ? rcv.porPeriodo.map((p) => ({ fecha: venceF29(p.periodo), monto: p.ivaPagar + (c.ppmTasa > 0 ? Math.round((p.ventasNetas * c.ppmTasa) / 100) : 0), etiqueta: `F29 ${periodoLabel(p.periodo)}` })).filter((i) => i.monto > 0 && i.fecha >= new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate())) : [];
  // Ventas al contado estimadas (boletas, caja): promedio diario de los últimos 3 meses completos
  // Si además hay facturas en el SII, solo se cuenta la parte de las ventas que no se factura (para no contarla dos veces)
  let ventaDiaria = 0;
  const usaVentas = c.ventasEnCaja == null ? !!s : !!c.ventasEnCaja;
  if (s && usaVentas) {
    const ms = s.completeMonths.slice(-3); const dias = ms.length * 30.4;
    ventaDiaria = dias ? ms.reduce((a, m) => a + m.revenue, 0) / dias : 0;
    if (rcv) {
      const ps = rcv.porPeriodo.slice(-3), tot = ps.reduce((a, p) => a + p.ventas.reduce((b, d) => b + Math.max(0, d.total), 0), 0);
      const fac = ps.reduce((a, p) => a + p.ventas.filter((d) => [33, 34, 110].includes(d.tipo)).reduce((b, d) => b + Math.max(0, d.total), 0), 0);
      if (tot > 0) ventaDiaria *= 1 - fac / tot;
    }
  }
  const tieneSaldo = c.saldoCaja != null && c.saldoCaja !== '';
  const p = proyeccion({ saldo: tieneSaldo ? Number(c.saldoCaja) : 0, hoy, dias: 90, cobrar, pagar: pend, gastos: state.gastos, diaGastos: Number(c.diaGastos) || 5, ivas, ventaDiaria });
  return { cobrar, aging, atraso, pend, ivas, ventaDiaria, usaVentas, tieneSaldo, p, hayVentas: !!s };
}

const agTag = (i) => (i.saldo <= 0 ? (i.anulada ? '<span class="tag C">Anulada con NC</span>' : '<span class="tag good">✓ Pagada</span>') : i.diasAtraso > 30 ? `<span class="tag crit">Vencida ${i.diasAtraso} d</span>` : i.diasAtraso > 0 ? `<span class="tag warn">Vencida ${i.diasAtraso} d</span>` : `<span class="tag C">Vence en ${-i.diasAtraso} d</span>`);

// ---------------- Tu semana en 1 minuto ----------------
function semanaCard(k) {
  const fmt = (d) => (d instanceof Date ? d : new Date(`${String(d).slice(0, 10)}T00:00:00`)).toLocaleDateString(APP.locale, { day: 'numeric', month: 'short' });
  const w = accionesSemana({ caja: k.caja, plan: k.plan, elim: k.elim, metaInfo: k.metaInfo, eq: k.eq, rcv: k.rcv, hayStock: state.stock.length > 0, money, fmt });
  const hechas = new Set(state.cfg.semanaHechas?.[w.semana] || []);
  const pend = w.items.filter((a) => !hechas.has(a.id)).length;
  const lunes = new Date(`${w.semana}T00:00:00`).toLocaleDateString(APP.locale, { day: 'numeric', month: 'long' });
  return `<div class="card semana" style="margin-bottom:18px"><div class="card-head"><div><h3>Tu semana en 1 minuto</h3><p class="card-sub">Semana del ${lunes} · ${w.items.length ? `${pend} de ${w.items.length} pendiente(s) · ${money(w.total)} en juego` : 'según tus datos de hoy'}</p></div>${w.items.length && !pend ? '<span class="tag good">✓ Semana al día</span>' : ''}</div>
    ${w.items.length ? `<ol class="acciones">${w.items.map((a, i) => `<li class="${hechas.has(a.id) ? 'hecha' : ''}"><label class="acc-check"><input type="checkbox" data-hecha="${esc(a.id)}" ${hechas.has(a.id) ? 'checked' : ''} aria-label="Marcar como hecha"></label>
      <div class="acc-txt"><div class="acc-tit"><span class="acc-n">${i + 1}</span>${ALVL[a.level]} <b>${esc(a.verbo)}</b></div><div class="small muted">${esc(a.texto)}</div></div>
      <div class="acc-monto"><b class="num">${money(a.monto)}</b><a href="#" data-go="${a.go}" class="small">Ir →</a></div></li>`).join('')}</ol>${w.resto ? `<p class="faint small" style="margin:8px 0 0">Y ${w.resto} acción(es) más de menor prioridad en tus alertas.</p>` : ''}`
      : `<p class="muted" style="margin:0">No hay acciones urgentes esta semana. ${state.cfg.saldoCaja == null ? 'Para que te avise antes de quedarte sin caja, ingresa tu saldo en <a href="#" data-go="caja">Flujo de caja</a>.' : 'Sigue así.'}</p>`}</div>`;
}
// ---------------- Guía de inicio ----------------
function guiaInicio() {
  const t = state.cfg.tipoEmpresa || 'auto', c = state.cfg;
  const opt = (v, titulo, sub, ico) => `<button class="tipo-btn ${t === v ? 'on' : ''}" data-tipo="${v}">${icon(ico, 22)}<b>${titulo}</b><span class="small muted">${sub}</span></button>`;
  const subir = t === 'servicios'
    ? `<p class="small muted">Descarga desde sii.cl tu <b>Registro de Compras y Ventas</b> (ventas y compras del mes) y súbelo. Con eso verás tu IVA, quién te debe y tu flujo de caja.</p><button class="btn btn-primary btn-sm" data-go="datos">Subir planillas del SII</button> <a href="#" data-go="sii" class="small">¿Cómo las descargo?</a>`
    : t === 'comercio' || t === 'mixto'
      ? `<p class="small muted">Exporta tus <b>ventas por producto</b> desde tu caja o sistema a Excel/CSV y, si puedes, tu <b>stock</b>. ${t === 'mixto' ? 'Suma también tus planillas del SII. ' : ''}No tiene que estar perfecto: reconocemos los nombres de columnas.</p><button class="btn btn-primary btn-sm" data-go="datos">Subir mis planillas</button> <a href="#" data-tpl="data/plantilla-ventas.csv" class="small">Plantilla de ventas</a>`
      : '<p class="small muted">Elige primero qué vende tu empresa para mostrarte qué subir.</p>';
  return `<div class="card guia"><h2 style="font-size:22px;margin:0 0 4px">Empecemos en 3 pasos</h2><p class="muted" style="margin:0 0 18px">En 5 minutos tendrás tu primer resumen. No necesitas cargar todo: la página se adapta a lo que subas.</p>
    <div class="paso"><span class="paso-n ${t !== 'auto' ? 'ok' : ''}">${t !== 'auto' ? '✓' : '1'}</span><div style="flex:1"><b>¿Qué vende tu empresa?</b>
      <div class="tipos">${opt('comercio', 'Productos', 'Tienda, almacén, ferretería, e-commerce', 'cart')}${opt('servicios', 'Servicios', 'Consultoría, construcción, transporte, salud', 'users')}${opt('mixto', 'Ambos', 'Vendo productos y presto servicios', 'spark')}</div></div></div>
    <div class="paso"><span class="paso-n">2</span><div style="flex:1"><b>Sube lo que tengas</b>${subir}</div></div>
    <div class="paso"><span class="paso-n ${c.saldoCaja != null ? 'ok' : ''}">${c.saldoCaja != null ? '✓' : '3'}</span><div style="flex:1"><b>Anota cuánta plata tienes hoy</b><p class="small muted">Con tu saldo en banco y caja te avisamos antes de que falte plata.</p><button class="btn btn-sm" data-go="caja">Ir a Flujo de caja</button></div></div>
    <p class="small muted" style="margin:14px 0 0">¿Quieres ver primero cómo se ve con datos? Abre una empresa de ejemplo: <a href="app.html?demo=comercio">comercio</a> · <a href="app.html?demo=servicios">servicios</a></p></div>`;
}
function primerosPasos() {
  if (state.cfg.guiaOculta || DEMO) return '';
  const c = datosCargados();
  const pasos = [
    ['Cargar tus datos', c.ventas || c.stock || c.rcv, 'datos'],
    ['Ingresar tu saldo de caja', state.cfg.saldoCaja != null, 'caja'],
    ['Registrar tus gastos fijos', state.gastos.length > 0, 'gastos'],
    ['Anotar facturas de proveedores', state.pagos.length > 0, 'pagos'],
    ['Poner tu logo y color', !!(state.brand.logo || state.cfg.accent), 'ajustes'],
  ];
  const hechos = pasos.filter((p) => p[1]).length;
  if (hechos === pasos.length) return '';
  return `<div class="card" style="margin-bottom:18px"><div class="card-head"><div><h3>Primeros pasos · ${hechos} de ${pasos.length}</h3><p class="card-sub">Mientras más completes, más precisas son tus recomendaciones</p></div><button class="btn btn-sm btn-ghost" id="guiaOff">Ocultar</button></div>
    <div class="bar" style="margin:0 0 12px"><div class="bar-fill" style="width:${(hechos / pasos.length) * 100}%"></div></div>
    <div class="activa">${pasos.map(([t, ok, go]) => `<a href="#" data-go="${go}" class="tag ${ok ? 'good' : 'C'}" style="text-decoration:none">${ok ? '✓' : '○'} ${t}</a>`).join('')}</div></div>`;
}

function semanaAfter() {
  document.querySelectorAll('[data-tipo]').forEach((b) => (b.onclick = async () => { state.cfg.tipoEmpresa = b.dataset.tipo; await state.S.saveSettings(state.user.uid, state.cfg); log('ajustes', `Eligió tipo de empresa: ${b.dataset.tipo}`); render('resumen'); }));
  if ($('#guiaOff')) $('#guiaOff').onclick = async () => { state.cfg.guiaOculta = 1; await state.S.saveSettings(state.user.uid, state.cfg); render('resumen'); };
  document.querySelectorAll('[data-hecha]').forEach((c) => (c.onchange = async () => {
    const key = semanaKeyActual(); const h = new Set(state.cfg.semanaHechas?.[key] || []);
    if (c.checked) h.add(c.dataset.hecha); else h.delete(c.dataset.hecha);
    state.cfg.semanaHechas = { [key]: [...h] }; // solo se guarda la semana actual
    await state.S.saveSettings(state.user.uid, state.cfg);
    if (c.checked) log('semana', `Marcó como hecha: ${c.closest('li').querySelector('b').textContent}`);
    render('resumen');
  }));
}

function selectedRubros() {
  if (Array.isArray(state.cfg.rubros) && state.cfg.rubros.length) return state.cfg.rubros;
  const texts = [...state.sales.map((r) => `${r.producto} ${r.categoria || ''}`), ...state.stock.map((r) => `${r.producto || ''} ${r.categoria || ''}`)];
  return detectRubros(state.rubros, [...new Set(texts)]).slice(0, 3);
}
// ---------------- marca de la empresa ----------------
const bizName = () => state.cfg.businessName || state.profile?.business || `@${state.profile?.username || ''}`;
const brandOf = () => ({ accent: state.cfg.accent, fondo: state.cfg.fondo || 'ninguno', fondoOscuro: state.cfg.fondoOscuro ?? 0.6, logo: state.brand.logo, foto: state.brand.foto });
const DEFAULT_MARK = '<span class="logo"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M4 18V9M10 18V5M16 18v-6M22 18H2"/></svg></span>';
function renderBrand() {
  applyBrand(brandOf());
  const custom = !!(state.cfg.businessName || state.profile?.business);
  const mark = state.brand.logo ? `<img class="brand-logo" src="${esc(state.brand.logo)}" alt="">` : DEFAULT_MARK;
  const name = custom ? `<span class="brand-name">${esc(bizName())}<span class="brand-by">con StockRadar</span></span>` : 'StockRadar';
  document.querySelectorAll('[data-brand]').forEach((a) => { a.innerHTML = mark + name; });
  document.title = custom ? `${bizName()} · StockRadar` : 'Panel · StockRadar';
}
function welcome(sub, actions) {
  const mark = state.brand.logo ? `<img class="w-logo" src="${esc(state.brand.logo)}" alt="Logo">` : `<div class="w-mono">${esc((bizName().replace('@', '')[0] || 'S').toUpperCase())}</div>`;
  return `<div class="welcome">${mark}<div class="w-text"><div class="faint small">${new Date().toLocaleDateString(APP.locale, { weekday: 'long', day: 'numeric', month: 'long' })}</div><h1>Hola, ${esc(bizName())}</h1><div class="muted">${sub}</div></div><div class="w-actions">${actions}</div></div>`;
}
const chip = (k) => `<span class="chip">${icon(k, 17)}</span>`;

const ALVL = { crit: '<span class="tag crit">● Urgente</span>', warn: '<span class="tag warn">▲ Atención</span>', info: '<span class="tag C">i Sugerencia</span>' };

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
// ---------------- SII / tipo de empresa ----------------
function sugCard(k, max = 8) {
  if (!k.sug.length) return '';
  return `<div class="card" style="margin-bottom:18px"><div class="card-head"><div><h3>Recomendado para tu empresa</h3><p class="card-sub">Tipo detectado: <b>${esc(k.perfil.etiqueta)}</b>${k.perfil.razones.length ? ` · ${esc(k.perfil.razones.join('; '))}` : ''} · <a href="#" data-go="ajustes">cambiar</a></p></div></div>
    <ul class="list">${k.sug.slice(0, max).map((a) => `<li style="align-items:flex-start"><span style="white-space:normal">${ALVL[a.level]} ${esc(a.text)}</span><a href="#" data-go="${a.go}" style="flex:none">Ver →</a></li>`).join('')}</ul></div>`;
}
const perLbl = (p) => { const l = periodoLabel(p); return l[0].toUpperCase() + l.slice(1); };
function rcvResumen() {
  const k = ctx(), r = k.rcv, u = r.ultimo, prev = r.porPeriodo[r.porPeriodo.length - 2];
  const delta = prev && prev.ventasNetas > 0 ? (u.ventasNetas - prev.ventasNetas) / prev.ventasNetas : null;
  const gastosMes = gastosDelMes(state.gastos, `${u.periodo.slice(0, 4)}-${u.periodo.slice(4)}`).reduce((a, g) => a + Number(g.monto || 0), 0);
  const resultado = u.ventasNetas - u.comprasNetas - gastosMes;
  const vence = venceF29(u.periodo);
  return welcome(`${esc(k.perfil.etiqueta)} · datos del SII ${r.periodos.length > 1 ? `de ${periodoLabel(r.periodos[0])} a ${periodoLabel(u.periodo)}` : `de ${periodoLabel(u.periodo)}`}`, `<button class="btn btn-sm" data-go="sii">${icon('bank', 15)} Ver detalle SII</button><button class="btn btn-sm" data-go="datos">${icon('upload', 15)} Cargar más meses</button>`) + semanaCard(k) + primerosPasos() +
    `<div class="grid g4" style="margin-bottom:18px">
      <div class="card stat">${chip('money')}<div class="label">Facturación neta · ${periodoLabel(u.periodo)}</div><div class="value">${money(u.ventasNetas)}</div><div class="hint">${delta == null ? `${u.ventas.length} documentos de venta` : `<span class="${delta >= 0 ? 'delta-up' : 'delta-down'}">${delta >= 0 ? '▲' : '▼'} ${pct(Math.abs(delta))}</span> vs ${periodoLabel(prev.periodo)}`}</div></div>
      <div class="card stat">${chip('bank')}<div class="label">IVA estimado a pagar (F29)</div><div class="value">${money(u.ivaPagar)}</div><div class="hint">Vence el ${vence.toLocaleDateString(APP.locale, { day: 'numeric', month: 'short' })}${u.remanente ? ` · remanente ${money(u.remanente)}` : ''}</div></div>
      <div class="card stat">${chip('cart')}<div class="label">Compras netas</div><div class="value">${money(u.comprasNetas)}</div><div class="hint">${u.compras.length} documentos de compra</div></div>
      <div class="card stat">${chip('trend')}<div class="label">Resultado aproximado</div><div class="value ${resultado < 0 ? 'delta-down' : ''}">${money(resultado)}</div><div class="hint">${gastosMes ? 'Ventas − compras − gastos' : 'Ventas − compras (sin gastos registrados)'}</div></div>
    </div>
    ${sugCard({ ...k, sug: [...k.alerts, ...k.sug] })}
    <div class="grid g3">
      <div class="card span2"><h3>Facturación neta por mes</h3><p class="card-sub">Según el Registro de Compras y Ventas del SII (notas de crédito descontadas)</p><div class="chart-box"><canvas id="cRcv"></canvas></div></div>
      <div class="card"><h3>Principales clientes</h3><p class="card-sub">Facturación neta acumulada</p><ul class="list">${r.clientes.slice(0, 6).map((c) => `<li><span style="min-width:0;overflow:hidden;text-overflow:ellipsis">${esc(c.razon)}<div class="faint small">${esc(c.rut)}</div></span><span style="text-align:right"><b class="num">${money(c.neto)}</b><div class="faint small">${pct(c.share)}</div></span></li>`).join('')}</ul></div>
    </div>`;
}
function rcvChart() {
  const r = ctx().rcv; if (!r || !$('#cRcv')) return;
  const o = baseOpts();
  chart($('#cRcv'), { type: 'bar', data: { labels: r.porPeriodo.map((p) => mLabel(`${p.periodo.slice(0, 4)}-${p.periodo.slice(4)}`)), datasets: [{ label: 'Facturación neta', data: r.porPeriodo.map((p) => p.ventasNetas), backgroundColor: C.s1, borderRadius: 4, maxBarThickness: 46 }] },
    options: { ...o, scales: { ...o.scales, y: { ...o.scales.y, ticks: { ...o.scales.y.ticks, callback: moneyTick } } }, plugins: { ...o.plugins, tooltip: { ...o.plugins.tooltip, callbacks: { label: (c) => ` Neto: ${money(c.raw)}`, afterLabel: (c) => ` Compras: ${money(r.porPeriodo[c.dataIndex].comprasNetas)}` } } } } });
}

// ---------------- Conexión directa con el SII (bóveda cifrada + conector) ----------------
const LOCK_MS = 10 * 60 * 1000;
function bloquearBoveda() { state.vault.abierta = null; clearTimeout(state.vault.timer); }
function tocarBoveda() { clearTimeout(state.vault.timer); state.vault.timer = setTimeout(() => { bloquearBoveda(); if (location.hash === '#sii') render('sii'); }, LOCK_MS); }
function periodosRecientes(n = 13) {
  const out = [], d = new Date();
  for (let i = 0; i < n; i++) { const x = new Date(d.getFullYear(), d.getMonth() - i, 1); out.push(`${x.getFullYear()}${String(x.getMonth() + 1).padStart(2, '0')}`); }
  return out;
}
function siiConnectCard() {
  const v = state.vault, local = state.S.mode === 'local';
  const head = (sub) => `<div class="card-head"><div><h3>${icon('bank', 18)} Conexión directa con el SII <span class="tag warn">Beta</span></h3><p class="card-sub">${sub}</p></div></div>`;
  if (!APP.siiWorkerUrl) return `<div class="card" style="margin-bottom:18px">${head('Descarga tu Registro de Compras y Ventas sin entrar a sii.cl')}<p class="muted" style="margin:0">Aún no está activada en esta página: falta publicar el conector (ver <code>worker/README.md</code>). Mientras tanto, descarga las planillas desde sii.cl y súbelas en <a href="#" data-go="datos">Cargar datos</a>.</p></div>`;
  const seguridad = `<details class="how"><summary>¿Cómo se protege mi clave tributaria?</summary><ul style="margin:8px 0 0;padding-left:18px;line-height:1.7">
    <li>Se cifra <b>en tu navegador</b> con tu contraseña maestra (AES-256-GCM, clave derivada con PBKDF2 de 600.000 iteraciones). Solo se guarda el resultado cifrado.</li>
    <li>Ni StockRadar ni el conector pueden leerla guardada. Se descifra solo cuando tú pides una descarga y se envía cifrada (HTTPS) al conector, que entra al SII y no la guarda ni la registra.</li>
    <li>La bóveda se bloquea sola a los 10 minutos. Si olvidas la contraseña maestra no se puede recuperar: bórrala y créala de nuevo.</li>
    <li>El SII no tiene una conexión oficial para esto: si cambia su sitio, la descarga puede fallar. Siempre puedes subir las planillas a mano.</li></ul></details>`;
  const aviso = local ? '<div class="banner">Estás en modo local: la bóveda se guarda solo en este navegador. Con las cuentas en la nube (Firebase) te sigue a cualquier dispositivo.</div>' : '';
  if (!v.bloque) return `<div class="card" style="margin-bottom:18px">${head('Guarda tu RUT y clave tributaria en una bóveda cifrada y descarga tu RCV con un clic')}${aviso}
    <form id="vNew" autocomplete="off"><div class="grid g2" style="gap:12px">
      <div class="field"><label for="vRut">RUT de la empresa</label><input id="vRut" required placeholder="12.345.678-5" autocomplete="off"></div>
      <div class="field"><label for="vClave">Clave tributaria del SII</label><input id="vClave" type="password" required autocomplete="new-password"></div>
      <div class="field"><label for="vM1">Contraseña maestra (para abrir la bóveda)</label><input id="vM1" type="password" required autocomplete="new-password" placeholder="Mín. 10 caracteres, letras y números"></div>
      <div class="field"><label for="vM2">Repite la contraseña maestra</label><input id="vM2" type="password" required autocomplete="new-password"></div></div>
      <label class="chk" style="align-items:flex-start"><input type="checkbox" id="vOk" required style="margin-top:3px"> <span class="small">Autorizo a StockRadar a usar mi RUT y clave tributaria <b>solo para descargar mi Registro de Compras y Ventas cuando yo lo pida</b>. Entiendo que se guardan cifradas con mi contraseña maestra, que nadie más puede leerlas y que, si la olvido, deberé ingresarlas de nuevo. Ver <a href="terminos.html" target="_blank" rel="noopener">Términos</a> (punto 5) y <a href="privacidad.html" target="_blank" rel="noopener">Privacidad</a>.</span></label>
      <button class="btn btn-primary" type="submit">Guardar en mi bóveda cifrada</button><p class="error-msg" id="vErr"></p></form>${seguridad}</div>`;
  if (!v.abierta) return `<div class="card" style="margin-bottom:18px">${head('Tu bóveda está cifrada y bloqueada')}${aviso}
    <form id="vOpen" style="display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end" autocomplete="off"><div class="field" style="margin:0;flex:1;min-width:220px"><label for="vPw">Contraseña maestra</label><input id="vPw" type="password" required autocomplete="current-password"></div>
    <button class="btn btn-primary" type="submit">Desbloquear</button><button class="btn btn-ghost" type="button" id="vDel">Borrar bóveda</button></form><p class="error-msg" id="vErr"></p>${seguridad}</div>`;
  const emp = v.abierta.empresas[0], pr = parseRut(emp.rut);
  return `<div class="card" style="margin-bottom:18px">${head(`Bóveda abierta · RUT ${esc(pr ? pr.fmt : emp.rut)} · se bloquea sola en 10 minutos`)}
    <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end">
      <div class="field" style="margin:0"><label for="vPer">Período</label><select id="vPer">${periodosRecientes().map((p) => `<option value="${p}">${perLbl(p)}</option>`).join('')}</select></div>
      <label class="chk" style="margin:0 0 10px"><input type="checkbox" id="vV" checked> Ventas</label><label class="chk" style="margin:0 0 10px"><input type="checkbox" id="vC" checked> Compras</label>
      <button class="btn btn-primary" id="vGo">${icon('upload', 15)} Descargar del SII</button><button class="btn btn-sm" id="vLock">Bloquear</button><button class="btn btn-sm btn-ghost" id="vDel">Borrar bóveda</button></div>
    <div id="vOut" class="small" style="margin-top:10px"></div>${seguridad}</div>`;
}
function siiConnectAfter() {
  const v = state.vault, err = (m) => { const e = $('#vErr'); if (e) e.textContent = m; };
  const guardar = (bloque) => state.S.saveDataset(state.user.uid, 'boveda', bloque ? [bloque] : [], { fileName: 'boveda' });
  if ($('#vNew')) $('#vNew').onsubmit = async (e) => {
    e.preventDefault(); err('');
    const pr = parseRut($('#vRut').value), clave = $('#vClave').value, m1 = $('#vM1').value;
    if (!pr) return err('RUT inválido: revisa el dígito verificador.');
    if (!clave) return err('Ingresa la clave tributaria.');
    const bad = validarMaestra(m1, clave); if (bad) return err(bad);
    if (m1 !== $('#vM2').value) return err('Las contraseñas maestras no coinciden.');
    if (!$('#vOk').checked) return err('Debes aceptar la autorización para continuar.');
    const btn = e.target.querySelector('button[type=submit]'); btn.disabled = true; btn.innerHTML = '<span class="loader"></span> Cifrando…';
    try {
      const datos = { empresas: [{ rut: `${pr.cuerpo}-${pr.dv}`, clave }], consentimiento: new Date().toISOString() };
      v.bloque = await sellar(datos, m1); await guardar(v.bloque); v.abierta = datos; tocarBoveda();
      log('sii', `Creó su bóveda cifrada de credenciales del SII (RUT ${pr.fmt}) y autorizó su uso`); toast('Bóveda creada y cifrada');
      render('sii');
    } catch (x) { err(x.message); btn.disabled = false; btn.textContent = 'Guardar en mi bóveda cifrada'; }
  };
  if ($('#vOpen')) $('#vOpen').onsubmit = async (e) => {
    e.preventDefault(); err('');
    const btn = e.target.querySelector('button[type=submit]'); btn.disabled = true; btn.innerHTML = '<span class="loader"></span>';
    try { v.abierta = await abrir(v.bloque, $('#vPw').value); tocarBoveda(); render('sii'); }
    catch (x) { err(x.message); btn.disabled = false; btn.textContent = 'Desbloquear'; }
  };
  if ($('#vDel')) $('#vDel').onclick = async () => {
    const b = $('#vDel');
    if (!b.dataset.ok) { b.dataset.ok = 1; b.textContent = '¿Seguro? Toca de nuevo para borrar'; return; }
    v.bloque = null; bloquearBoveda(); await guardar(null); log('sii', 'Borró su bóveda de credenciales del SII'); toast('Bóveda borrada'); render('sii');
  };
  if ($('#vLock')) $('#vLock').onclick = () => { bloquearBoveda(); render('sii'); };
  if ($('#vGo')) $('#vGo').onclick = async () => {
    const out = $('#vOut'), periodo = $('#vPer').value, lados = [...($('#vV').checked ? ['venta'] : []), ...($('#vC').checked ? ['compra'] : [])];
    if (!lados.length) { out.textContent = 'Elige ventas, compras o ambos.'; return; }
    if (!v.abierta) { render('sii'); return; }
    tocarBoveda();
    const btn = $('#vGo'); btn.disabled = true; out.innerHTML = '<span class="loader"></span> Conectando con el SII… (puede tardar unos segundos)';
    try {
      const emp = v.abierta.empresas[0];
      const token = await state.S.getIdToken().catch(() => null);
      const res = await fetch(`${APP.siiWorkerUrl.replace(/\/$/, '')}/rcv`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify({ rut: emp.rut, clave: emp.clave, periodo, lados }) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok || !j.ok) throw new Error(j.error || `El conector respondió con error ${res.status}.`);
      const nuevos = [], notas = [];
      for (const lado of lados) {
        const x = j[lado]; if (!x) continue;
        const rows = rowsFromCsvText(x.csv);
        if (!rows.length) { notas.push(`${lado === 'venta' ? 'Ventas' : 'Compras'}: sin documentos en ${periodoLabel(periodo)}`); continue; }
        const r = parseRCV(rows, x.nombre);
        if (!r.lado) throw new Error(`El SII entregó un formato que no reconozco (${lado}).`);
        nuevos.push(...r.docs); notas.push(`${lado === 'venta' ? 'Ventas' : 'Compras'}: ${r.docs.length} documentos`);
      }
      if (nuevos.length) {
        state.rcv = mergeDocs(state.rcv, nuevos);
        const periodos = [...new Set(state.rcv.map((d) => d.periodo))].sort();
        state.meta.rcv = { fileName: 'Descargado del SII', count: state.rcv.length, periodos, updatedAt: new Date().toISOString() };
        await state.S.saveDataset(state.user.uid, 'rcv', state.rcv, { fileName: state.meta.rcv.fileName, periodos });
        state._per = periodo;
      }
      log('sii', `Descargó desde el SII el registro de ${periodoLabel(periodo)} (${notas.join('; ')})`);
      toast(`SII ${periodoLabel(periodo)}: ${notas.join(' · ')}`);
      render('sii');
    } catch (x) { out.innerHTML = `<span class="delta-down">${esc(x.message)}</span>`; btn.disabled = false; }
  };
}

function promoDefaults() {
  const { margenNeto, res, s } = ctx();
  const lastC = s ? res.filter((m) => s.completeMonths.some((c) => c.month === m.month)).slice(-1)[0] : null;
  return { margen: margenNeto ? Math.round(margenNeto * 1000) / 10 : 35, ventas: lastC ? Math.round(lastC.ventasNetas) : 0 };
}
function metaCard(m) {
  const w = Math.min(100, m.pct * 100), wp = Math.min(100, m.pctProy * 100);
  return `<div class="card" style="margin-bottom:18px"><div class="card-head"><div><h3>Meta de ventas del mes</h3><p class="card-sub">${m.complete ? 'Mes cerrado' : `Datos hasta el día ${m.dia} de ${m.dim} · proyección al ritmo actual`}</p></div>
    <div style="text-align:right"><div class="stat"><span class="value" style="font-size:22px">${pct(m.pct)}</span></div><div class="faint small">${money(m.real)} de ${money(m.meta)}</div></div></div>
    <div class="bar"><div class="bar-fill" style="width:${w}%"></div>${m.complete ? '' : `<div class="bar-proj" style="left:${w}%;width:${Math.max(0, wp - w)}%"></div>`}</div>
    ${m.complete ? '' : `<p class="small ${m.pctProy >= 1 ? 'delta-up' : 'delta-down'}" style="margin:8px 0 0">Proyección de cierre: ${money(m.proyeccion)} (${pct(m.pctProy)} de la meta)</p>`}</div>`;
}

const VIEWS = {
  resumen() {
    const s = summarize(state.sales, state.stock);
    const name = state.profile.business || `@${state.profile.username}`;
    if (!s && state.rcv.length) return rcvResumen();
    if (!s) return welcome('Tu panel se llenará con tus datos reales.', `<button class="btn btn-primary btn-sm" data-go="datos">${icon('upload', 15)} Cargar mis datos</button><button class="btn btn-sm" data-go="ajustes">Personalizar marca</button>`) + (state.pagos.length || state.cobros.length ? semanaCard(ctx()) : '') +
      guiaInicio();
    const ms = s.months, last = ms[ms.length - 1], prev = ms[ms.length - 2];
    const delta = s.lastMonthComplete && prev && prev.revenue > 0 ? (last.revenue - prev.revenue) / prev.revenue : null;
    const { plan, elim, margenNeto, metaInfo, alerts: al, eq } = ctx();
    const urgent = plan.rows.filter((r) => r.urgente).length;
    const buyCost = plan.rows.reduce((a, r) => a + (r.costo || 0), 0);
    const elimCap = elim.rows.filter((r) => r.level === 'eliminar').reduce((a, r) => a + (r.capital || 0), 0);
    return welcome(`Datos del ${fdate(s.from)} al ${fdate(s.to)} · ${nf.format(s.products.length)} productos vendidos`, `<button class="btn btn-sm" data-go="datos">${icon('upload', 15)} Actualizar datos</button><button class="btn btn-sm" data-go="ajustes">Personalizar marca</button>`) + semanaCard(ctx()) + primerosPasos() +
      `<div class="grid g4" style="margin-bottom:18px">
        <div class="card stat">${chip('money')}<div class="label">Ventas ${mLabel(last.month)}${s.lastMonthComplete ? '' : ` <span class="faint">(hasta el ${s.to.getDate()})</span>`}</div><div class="value">${money(last.revenue)}</div>
          <div class="hint">${delta == null ? (s.lastMonthComplete ? 'Sin mes anterior para comparar' : 'Mes incompleto: no se compara') : `<span class="${delta >= 0 ? 'delta-up' : 'delta-down'}">${delta >= 0 ? '▲' : '▼'} ${pct(Math.abs(delta))}</span> vs ${mLabel(prev.month)}`}</div></div>
        <div class="card stat">${chip('trend')}<div class="label">Margen bruto (últ. 12 meses, sin IVA)</div><div class="value">${pct(margenNeto)}</div><div class="hint">${eq ? `Equilibrio: vender ${money(eq.conIva)}/mes` : 'Registra gastos para ver tu equilibrio'}</div></div>
        ${state.stock.length ? `<div class="card stat">${chip('cart')}<div class="label">Compra sugerida próximo mes</div><div class="value">${money(buyCost)}</div><div class="hint">${urgent} producto(s) bajo punto de reorden</div></div>
        <div class="card stat">${chip('trash')}<div class="label">Capital en productos sin salida</div><div class="value">${money(elimCap)}</div><div class="hint">${elim.rows.filter((r) => r.level === 'eliminar').length} producto(s) para dejar de pedir</div></div>`
        : `<div class="card stat">${chip('cart')}<div class="label">Unidades vendidas · ${mLabel(last.month)}</div><div class="value">${nf.format(last.units)}</div><div class="hint">${nf.format(s.units)} en todo el período</div></div>
        <div class="card stat">${chip('users')}<div class="label">${s.avgTicket != null ? 'Ticket promedio' : 'Productos distintos vendidos'}</div><div class="value">${s.avgTicket != null ? money(s.avgTicket) : nf.format(s.products.length)}</div><div class="hint">${s.avgTicket != null ? `${nf.format(s.tickets)} boletas` : 'en el período'}</div></div>`}
      </div>
      ${metaInfo ? metaCard(metaInfo) : ''}
      ${sugCard(ctx())}
      <div class="grid g3">
        <div class="card span2"><div class="card-head"><div><h3>Ventas por mes</h3><p class="card-sub">Ingresos en ${APP.currency}${s.lastMonthComplete ? '' : ` · ${mLabel(last.month)} incompleto (barra clara)`} · pasa el cursor para ver el detalle</p></div></div><div class="chart-box"><canvas id="cMonth"></canvas></div></div>
        <div class="card"><h3>Top productos</h3><p class="card-sub">Por ingresos en el período</p>
          <ul class="list">${s.products.slice(0, 7).map((p, i) => `<li><span><span class="faint">${i + 1}.</span> ${esc(p.producto)}</span><b class="num">${money(p.revenue)}</b></li>`).join('')}</ul></div>
        <div class="card span2"><h3>Ventas por categoría</h3><p class="card-sub">Ingresos del período</p><div class="chart-box"><canvas id="cCat"></canvas></div></div>
        <div class="card"><h3>Alertas</h3><p class="card-sub">Lo que conviene resolver primero</p><ul class="list">
          ${al.length ? al.slice(0, 7).map((a) => `<li style="align-items:flex-start"><span style="white-space:normal">${ALVL[a.level]} ${esc(a.text)}</span><a href="#" data-go="${a.go}" style="flex:none">Ver →</a></li>`).join('') : '<li><span><span class="tag good">✓ OK</span> Sin alertas por ahora</span></li>'}
          ${state.stock.length ? '' : '<li><span class="muted">Sube tu planilla de stock para activar las alertas de quiebre.</span></li>'}
          <li><span><span class="tag B">✦</span> Productos virales para tu rubro</span><a href="#" data-go="virales">Ver →</a></li>
        </ul></div>
      </div><p class="faint small" style="margin-top:16px">${dataSourceNote()}</p>`;
  },
  'resumen:after'() {
    semanaAfter();
    const s = summarize(state.sales, state.stock);
    if (!s) { rcvChart(); return; }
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

  reporte() {
    const k = ctx(), c = state.cfg, s = k.s, r = k.rcv;
    const hoy = new Date(), actual = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}`;
    const mesesS = s ? s.months.map((m) => m.month) : [];
    const mesesR = r ? r.periodos.map((p) => `${p.slice(0, 4)}-${p.slice(4)}`) : [];
    const meses = [...new Set([...mesesS, ...mesesR])].sort();
    const completos = meses.filter((m) => m < actual);
    const mes = state._repMes && meses.includes(state._repMes) ? state._repMes : completos[completos.length - 1] || meses[meses.length - 1];
    const idx = meses.indexOf(mes), prevMes = meses[idx - 1];
    const nombreMes = (m) => { const l = periodoLabel(m.replace('-', '')); return l[0].toUpperCase() + l.slice(1); };
    // Cifras del mes: con ventas por producto se usa el estado de resultados; si no, el RCV del SII
    const datosMes = (m) => {
      if (!m) return null;
      const rp = r?.porPeriodo.find((p) => p.periodo === m.replace('-', ''));
      const rm = s ? k.res.find((x) => x.month === m) : null;
      if (rm) return { ventas: rm.ventasNetas, costo: rm.costoNeto, margen: rm.margenBruto, gastos: rm.gastos, resultado: rm.utilidad, unidades: rm.units, iva: rp ? rp.ivaPagar : rm.ivaPagar, ivaFuente: rp ? 'SII' : 'estimado', fuente: 'ventas' };
      if (rp) { const g = gastosDelMes(state.gastos, m).reduce((a, x) => a + Number(x.monto || 0), 0); return { ventas: rp.ventasNetas, costo: rp.comprasNetas, margen: rp.ventasNetas - rp.comprasNetas, gastos: g, resultado: rp.ventasNetas - rp.comprasNetas - g, iva: rp.ivaPagar, ivaFuente: 'SII', fuente: 'sii', anulado: rp.anulado, reclamos: rp.reclamos.length } ;}
      return null;
    };
    const d = datosMes(mes), dp = datosMes(prevMes);
    if (!d) return header('Reporte mensual', 'Resumen para el dueño, el socio, el contador o el banco') + emptyState('Sin datos para el reporte', 'Sube tus ventas o tus planillas del SII.');
    const delta = dp && dp.ventas > 0 ? (d.ventas - dp.ventas) / dp.ventas : null;
    const hist = meses.slice(Math.max(0, idx - 5), idx + 1).map((m) => ({ m, v: datosMes(m)?.ventas || 0 }));
    const maxH = Math.max(1, ...hist.map((x) => x.v));
    // Top productos y clientes del mes
    const vm = s ? state.sales.filter((x) => `${x.fecha.getFullYear()}-${String(x.fecha.getMonth() + 1).padStart(2, '0')}` === mes) : [];
    const agg = (rows, key) => { const mp = new Map(); for (const x of rows) { const kk = x[key]; if (!kk) continue; mp.set(kk, (mp.get(kk) || 0) + x.cantidad * x.precio_unitario); } return [...mp.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5); };
    const topP = agg(vm, 'producto');
    let topC = agg(vm, 'cliente');
    if (!topC.length && r) { const rp = r.porPeriodo.find((p) => p.periodo === mes.replace('-', '')); const mp = new Map(); for (const x of rp?.ventas || []) mp.set(x.razon, (mp.get(x.razon) || 0) + x.neto + x.exento); topC = [...mp.entries()].filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 5); }
    const cj = k.caja, saldo30 = cj.p.dias[29]?.saldo;
    const fmt = (x) => (x instanceof Date ? x : new Date(`${String(x).slice(0, 10)}T00:00:00`)).toLocaleDateString(APP.locale, { day: 'numeric', month: 'short' });
    const acciones = accionesSemana({ caja: cj, plan: k.plan, elim: k.elim, metaInfo: k.metaInfo, eq: k.eq, rcv: r, hayStock: state.stock.length > 0, money, fmt }).items;
    // Resumen ejecutivo en frases simples
    const pctTxt = (x) => `${Math.round(Math.abs(x) * 100)}%`;
    const frases = [
      `Las ventas netas de ${nombreMes(mes).toLowerCase()} fueron ${money(d.ventas)}${delta == null ? '' : `, ${delta >= 0 ? 'un alza' : 'una baja'} de ${pctTxt(delta)} respecto a ${nombreMes(prevMes).toLowerCase()}`}.`,
      d.ventas > 0 ? `${d.fuente === 'sii' ? 'Las ventas menos las compras del mes dejaron' : 'El margen bruto fue'} ${money(d.margen)} (${pct(d.margen / d.ventas)} de las ventas)${d.gastos ? ` y, descontando ${money(d.gastos)} de gastos registrados, el resultado del mes fue ${money(d.resultado)}` : ''}.` : null,
      d.iva > 0 ? `El IVA a pagar en el F29 es ${money(d.iva)}${d.ivaFuente === 'SII' ? ' según el Registro de Compras y Ventas' : ' (estimado)'}.` : null,
      cj.aging.total > 0 ? `Quedan ${money(cj.aging.total)} por cobrar${cj.aging.vencido ? `, de los cuales ${money(cj.aging.vencido)} están vencidos` : ''}.` : null,
      cj.tieneSaldo && saldo30 != null ? `Si se cumplen los cobros y pagos registrados, en 30 días la caja tendría ${money(saldo30)}${cj.p.primerNegativo ? `; ojo: el ${fmt(cj.p.primerNegativo.fecha)} quedaría en negativo` : ''}.` : null,
      d.anulado > 0 ? `Se anularon ${money(d.anulado)} con notas de crédito.` : null,
    ].filter(Boolean);
    const kpi = (l, v, h, neg) => `<div class="rp-kpi"><div class="label">${l}</div><div class="value ${neg ? 'delta-down' : ''}">${v}</div>${h ? `<div class="hint">${h}</div>` : ''}</div>`;
    const lista = (t, arr) => `<div><h4 class="sub-h">${t}</h4>${arr.length ? `<table class="rp-table"><tbody>${arr.map(([n, v], i) => `<tr><td>${i + 1}. ${esc(n)}</td><td class="r">${money(v)}</td></tr>`).join('')}</tbody></table>` : '<p class="muted small">Sin datos en el mes.</p>'}</div>`;
    const mark = state.brand.logo ? `<img src="${esc(state.brand.logo)}" alt="" class="rp-logo">` : `<div class="w-mono rp-mono">${esc((bizName().replace('@', '')[0] || 'S').toUpperCase())}</div>`;
    return `<div class="topbar no-print"><div><h1>Reporte mensual</h1><div class="sub">Para el dueño, el socio, el contador o el banco. Se imprime o se guarda como PDF.</div></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><select id="repMes" aria-label="Mes">${[...meses].reverse().map((m) => `<option value="${m}" ${m === mes ? 'selected' : ''}>${nombreMes(m)}${m >= actual ? ' (en curso)' : ''}</option>`).join('')}</select><button class="btn btn-primary btn-sm" id="repPrint">${icon('doc', 15)} Imprimir / Guardar PDF</button></div></div>
      <article class="reporte card">
        <header class="rp-head">${mark}<div style="flex:1"><div class="faint small">Reporte mensual</div><h2>${esc(bizName().replace(/^@/, ''))}</h2><div class="muted">${nombreMes(mes)}${mes >= actual ? ' (mes en curso)' : ''}</div></div><div class="faint small" style="text-align:right">Emitido el ${hoy.toLocaleDateString(APP.locale, { day: 'numeric', month: 'long', year: 'numeric' })}<br>${d.fuente === 'sii' ? 'Fuente: Registro de Compras y Ventas (SII)' : 'Fuente: planillas de ventas de la empresa'}</div></header>
        <section><h3>Resumen</h3><ul class="rp-frases">${frases.map((f) => `<li>${esc(f)}</li>`).join('')}</ul></section>
        <section class="rp-kpis">
          ${kpi('Ventas netas', money(d.ventas), delta == null ? '' : `${delta >= 0 ? '▲' : '▼'} ${pctTxt(delta)} vs ${nombreMes(prevMes).toLowerCase()}`)}
          ${kpi(d.fuente === 'sii' ? 'Ventas − compras' : 'Margen bruto', money(d.margen), d.ventas ? pct(d.margen / d.ventas) : '')}
          ${kpi('Gastos registrados', money(d.gastos), d.gastos ? '' : 'Sin gastos registrados')}
          ${kpi('Resultado del mes', money(d.resultado), 'Antes de impuestos a la renta', d.resultado < 0)}
          ${d.iva ? kpi('IVA a pagar (F29)', money(d.iva), d.ivaFuente === 'SII' ? 'Según SII' : 'Estimado') : ''}
          ${kpi('Por cobrar', money(cj.aging.total), cj.aging.vencido ? `${money(cj.aging.vencido)} vencido` : 'Nada vencido', cj.aging.vencido > 0)}
          ${cj.tieneSaldo && saldo30 != null ? kpi('Caja en 30 días', money(saldo30), `Hoy: ${money(Number(c.saldoCaja))}`, saldo30 < 0) : ''}
        </section>
        <section><h3>Ventas netas · últimos ${hist.length} meses</h3><div class="rp-bars">${hist.map((x) => `<div class="rp-bar ${x.m === mes ? 'on' : ''}"><span class="rp-bl">${esc(nombreMes(x.m).slice(0, 3))} ${x.m.slice(2, 4)}</span><span class="rp-bt"><span style="width:${(x.v / maxH) * 100}%"></span></span><span class="rp-bv num">${money(x.v)}</span></div>`).join('')}</div></section>
        <section class="rp-two">${topP.length ? lista('Productos más vendidos', topP) : ''}${lista('Principales clientes', topC)}</section>
        <section><h3>Qué hacer ahora</h3>${acciones.length ? `<ol class="rp-acc">${acciones.map((a) => `<li><b>${esc(a.verbo)}</b> · ${money(a.monto)}<div class="small muted">${esc(a.texto)}</div></li>`).join('')}</ol>` : '<p class="muted">Sin acciones urgentes.</p>'}</section>
        <footer class="rp-foot">Generado con StockRadar a partir de los datos cargados por la empresa. Las cifras de IVA, caja y proyecciones son estimaciones referenciales; confírmalas con tu contador antes de declarar o decidir.</footer>
      </article>`;
  },
  'reporte:after'() {
    if ($('#repMes')) $('#repMes').onchange = (e) => { state._repMes = e.target.value; render('reporte'); };
    if ($('#repPrint')) $('#repPrint').onclick = () => {
      log('reporte', `Imprimió/guardó el reporte de ${$('#repMes').value}`);
      const t = document.title; document.title = `Reporte ${bizName().replace(/^@/, '')} ${$('#repMes').value}`;
      try { window.print(); } catch { toast('Tu navegador no permite imprimir aquí.'); }
      setTimeout(() => { document.title = t; }, 1000);
    };
  },

  contabilidad() {
    const { s, res, margenNeto } = ctx();
    const kr = ctx().rcv;
    if (!s && kr) {
      const rows = kr.porPeriodo.map((p) => { const g = gastosDelMes(state.gastos, `${p.periodo.slice(0, 4)}-${p.periodo.slice(4)}`).reduce((a, x) => a + Number(x.monto || 0), 0); return { ...p, gastos: g, resultado: p.ventasNetas - p.comprasNetas - g }; });
      return header('Contabilidad', 'Según el Registro de Compras y Ventas del SII · montos netos') +
        `<div class="banner info">El RCV no incluye sueldos, honorarios ni otros gastos sin factura. Regístralos en <a href="#" data-go="gastos">Gastos</a> para ver tu resultado real.</div>
        <div class="card"><div class="table-wrap"><table><thead><tr><th>Mes</th><th class="r">Ventas netas</th><th class="r">Compras netas</th><th class="r">Gastos registrados</th><th class="r">Resultado</th><th class="r">IVA a pagar</th></tr></thead><tbody>
        ${[...rows].reverse().map((p) => `<tr><td>${perLbl(p.periodo)}</td><td class="r">${money(p.ventasNetas)}</td><td class="r">${money(p.comprasNetas)}</td><td class="r">${money(p.gastos)}</td><td class="r ${p.resultado < 0 ? 'delta-down' : ''}">${money(p.resultado)}</td><td class="r">${money(p.ivaPagar)}</td></tr>`).join('')}</tbody></table></div></div>`;
    }
    if (!s) return header('Contabilidad', 'Ingresos, costos, gastos y utilidad') + emptyState('Sin movimientos', 'Carga tus ventas o las planillas del SII para ver tu estado de resultados mensual.');
    const c = state.cfg, rows = [...res].reverse();
    const sum = (k) => res.reduce((a, m) => a + m[k], 0);
    const lastC = resultadoMensual(s.completeMonths.slice(-1), state.gastos, c)[0];
    state._export = () => exportXlsx(res.map((m) => ({ Mes: m.month, 'Ventas (como en tus boletas)': Math.round(m.revenue), 'Ventas netas': Math.round(m.ventasNetas), 'Costo neto': Math.round(m.costoNeto), 'Margen bruto': Math.round(m.margenBruto), Gastos: Math.round(m.gastos), 'Utilidad': Math.round(m.utilidad), 'IVA débito': Math.round(m.ivaDebito), 'IVA crédito (estim.)': Math.round(m.ivaCredito), Unidades: m.units, 'Filas sin costo': m.costMissing })), 'contabilidad');
    return header('Contabilidad', `Del ${fdate(s.from)} al ${fdate(s.to)} · montos netos (sin IVA)`, `<button class="btn btn-sm" data-export>${icon('upload', 15)} Descargar Excel</button>`) +
      `<div class="banner info">Según tus ajustes, tus precios de venta ${c.preciosConIva ? '<b>incluyen</b>' : '<b>no incluyen</b>'} IVA y tus costos ${c.costosConIva ? '<b>incluyen</b>' : '<b>son netos</b>'}. Cámbialo en <a href="#" data-go="ajustes">Ajustes</a> si no es así.</div>` +
      (s.missingCost ? `<div class="banner">${nf.format(s.missingCost)} filas de venta no tienen costo: su costo no se suma.</div>` : '') +
      `<div class="grid g4" style="margin-bottom:18px">
        <div class="card stat"><div class="label">Ventas netas (período)</div><div class="value">${money(sum('ventasNetas'))}</div><div class="hint">${nf.format(s.units)} unidades${s.avgTicket != null ? ` · ticket ${money(s.avgTicket)}` : ''}</div></div>
        <div class="card stat"><div class="label">Margen bruto</div><div class="value">${money(sum('margenBruto'))}</div><div class="hint">${pct(margenNeto)} en los últimos 12 meses</div></div>
        <div class="card stat"><div class="label">Gastos registrados</div><div class="value">${money(sum('gastos'))}</div><div class="hint">${state.gastos.length ? `${state.gastos.length} gasto(s)` : '<a href="#" data-go="gastos">Agregar gastos →</a>'}</div></div>
        <div class="card stat"><div class="label">Utilidad del período</div><div class="value ${sum('utilidad') < 0 ? 'delta-down' : ''}">${money(sum('utilidad'))}</div><div class="hint">Margen bruto − gastos</div></div>
      </div>
      ${lastC ? `<div class="card" style="margin-bottom:18px"><h3>IVA estimado · ${mLabel(lastC.month)}</h3><p class="card-sub">Referencia para tu F29; tu contador usa las facturas de compra reales del mes, no el costo de lo vendido.</p>
        <div class="grid g3"><div class="stat"><div class="label">IVA débito (ventas)</div><div class="value" style="font-size:22px">${money(lastC.ivaDebito)}</div></div>
        <div class="stat"><div class="label">IVA crédito estimado (costo de lo vendido)</div><div class="value" style="font-size:22px">${money(lastC.ivaCredito)}</div></div>
        <div class="stat"><div class="label">IVA a pagar estimado</div><div class="value" style="font-size:22px">${money(lastC.ivaPagar)}</div></div></div></div>` : ''}
      <div class="card"><h3>Estado de resultados mensual</h3><p class="card-sub">Montos netos. Gastos según lo registrado en "Gastos y equilibrio".</p>
      <div class="table-wrap"><table><thead><tr><th>Mes</th><th class="r">Ventas netas</th><th class="r">Costo</th><th class="r">Margen bruto</th><th class="r">Margen %</th><th class="r">Gastos</th><th class="r">Utilidad</th><th class="r">IVA débito</th></tr></thead><tbody>
      ${rows.map((m) => `<tr><td>${mLabel(m.month)}${m.month === s.months[s.months.length - 1].month && !s.lastMonthComplete ? ' <span class="faint">(parcial)</span>' : ''}</td><td class="r">${money(m.ventasNetas)}</td><td class="r">${money(m.costoNeto)}${m.costMissing ? ' <span class="tag warn" title="Filas sin costo">!</span>' : ''}</td><td class="r">${money(m.margenBruto)}</td><td class="r">${m.ventasNetas ? pct(m.margenBruto / m.ventasNetas) : '—'}</td><td class="r">${money(m.gastos)}</td><td class="r ${m.utilidad < 0 ? 'delta-down' : ''}">${money(m.utilidad)}</td><td class="r">${money(m.ivaDebito)}</td></tr>`).join('')}
      <tr><td><b>Total</b></td><td class="r"><b>${money(sum('ventasNetas'))}</b></td><td class="r"><b>${money(sum('costoNeto'))}</b></td><td class="r"><b>${money(sum('margenBruto'))}</b></td><td class="r"><b>${sum('ventasNetas') ? pct(sum('margenBruto') / sum('ventasNetas')) : '—'}</b></td><td class="r"><b>${money(sum('gastos'))}</b></td><td class="r"><b>${money(sum('utilidad'))}</b></td><td class="r"><b>${money(sum('ivaDebito'))}</b></td></tr>
      </tbody></table></div></div>`;
  },

  datos() {
    const k = ctx(), c = datosCargados();
    const del = (kind, txt = 'Eliminar planilla') => `<button class="btn btn-sm btn-del" data-del="${kind}" title="Deja este espacio vacío">${icon('trash', 14)} ${txt}</button>`;
    const activa = (lista) => `<div class="activa">${lista.map(([lbl, ok]) => `<span class="tag ${ok ? 'good' : 'C'}">${ok ? '✓' : '○'} ${lbl}</span>`).join('')}</div>`;
    const card = (kind) => {
      const m = state.meta[kind], sc = SCHEMAS[kind];
      const cargado = kind === 'ventas' ? c.ventas : c.stock;
      const req = kind === 'ventas' ? 'fecha, producto, cantidad y precio (o total de la línea)' : 'stock actual y código o nombre del producto';
      const opt = kind === 'ventas' ? 'código, categoría, costo, boleta, sucursal, cliente' : 'categoría, costo, proveedor, días de reposición';
      const act = kind === 'ventas'
        ? [['Pronóstico', c.ventas], ['Días de venta', c.ventas], ['Contabilidad', c.ventas || c.rcv], ['Productos virales', c.ventas || c.stock], ['Compras del mes (+ stock)', c.ventas && c.stock]]
        : [['Asistente de productos', c.stock], ['Dejar de pedir', c.stock], ['Compras del mes (+ ventas)', c.ventas && c.stock], ['Órdenes de compra (+ ventas)', c.ventas && c.stock]];
      return `<div class="card"><div class="card-head"><div><h3>Planilla de ${sc.label.toLowerCase()}</h3><p class="card-sub">Obligatorias: ${req}<br>Opcionales: ${opt}</p></div>${cargado ? del(kind) : ''}</div>
        ${activa(act)}
        <label class="drop" data-drop="${kind}"><input type="file" accept=".xlsx,.xls,.csv" data-file="${kind}">${icon('upload', 28)}<b>${cargado ? 'Reemplazar con otro archivo' : 'Arrastra tu archivo o haz clic'}</b><span class="muted small">Excel (.xlsx, .xls) o CSV${cargado ? ' · reemplaza la carga anterior' : ''}</span></label>
        <div class="status-line" id="st-${kind}">${cargado && m ? `<span class="tag good">✓ Cargado</span> ${esc(m.fileName)} · ${nf.format(m.count)} filas · ${fdate(m.updatedAt)}${m.errors ? ` · <span class="tag warn">${m.errors} filas descartadas</span>` : ''}<span style="flex:1"></span>${del(kind, 'Eliminar')}` : '<span class="faint">Espacio vacío: sin planilla cargada</span>'}</div>
        <div id="err-${kind}"></div></div>`;
    };
    const per = c.rcv ? [...new Set(state.rcv.map((d) => d.periodo))].sort() : [];
    const siiCard = `<div class="card" style="margin-bottom:18px"><div class="card-head"><div><h3>${icon('bank', 18)} Planillas del SII (Registro de Compras y Ventas)</h3><p class="card-sub">Los archivos <code>RCV_VENTA_…csv</code> y <code>RCV_COMPRA_…csv</code> que descargas desde sii.cl. Puedes subir varios meses juntos.</p></div>${c.rcv ? del('rcv', 'Eliminar todo lo del SII') : '<a href="#" data-go="sii" class="small">¿Cómo los descargo?</a>'}</div>
        ${activa([['SII: compras y ventas', c.rcv], ['IVA y F29', c.rcv], ['Clientes por RUT', c.rcv], ['Contabilidad', c.ventas || c.rcv]])}
        <label class="drop" data-drop="rcv"><input type="file" accept=".csv,.xlsx" multiple data-file="rcv">${icon('upload', 28)}<b>Arrastra tus planillas del SII o haz clic</b><span class="muted small">Se juntan con las que ya subiste, sin duplicar documentos</span></label>
        <div class="status-line" id="st-rcv">${c.rcv ? `<span class="tag good">✓ Cargado</span> ${nf.format(state.rcv.length)} documentos<span style="flex:1"></span>${del('rcv', 'Eliminar todo')}` : '<span class="faint">Espacio vacío: sin planillas del SII</span>'}</div>
        ${per.length ? `<div class="activa" style="margin-top:8px"><span class="faint small">Meses cargados:</span>${per.map((p) => `<span class="chip-del">${perLbl(p)} <button data-delper="${p}" title="Eliminar ${esc(periodoLabel(p))}" aria-label="Eliminar ${esc(periodoLabel(p))}">✕</button></span>`).join('')}</div>` : ''}
        <div id="err-rcv"></div></div>`;
    const prodCards = `<div class="grid g2">${card('ventas')}${card('stock')}</div>`;
    const ninguno = !c.ventas && !c.stock && !c.rcv;
    const servicios = k.perfil.tipo === 'servicios' && !c.ventas && !c.stock;
    const estado = `<div class="card detect" style="margin-bottom:18px"><div><div class="faint small">Tu empresa según lo que cargaste</div><b style="font-size:17px">${ninguno ? 'Aún no cargas planillas' : esc(k.perfil.etiqueta)}</b>
        <div class="small muted">${ninguno ? 'Sube lo que tengas: la página se adapta sola y muestra solo las funciones que sirven con eso.' : `El menú muestra solo lo que funciona con tus datos${k.perfil.razones.length ? ` (${esc(k.perfil.razones.join('; '))})` : ''}.`}</div></div>
        <div class="activa">${[['Ventas por producto', c.ventas], ['Stock', c.stock], ['SII', c.rcv]].map(([l, ok]) => `<span class="tag ${ok ? 'good' : 'C'}">${ok ? '✓' : '—'} ${l}</span>`).join('')}<a href="#" data-go="ajustes" class="small" style="margin-left:6px">Cambiar tipo</a></div></div>`;
    return header('Cargar datos', 'Sube solo lo que tengas: la página reconoce qué funciones mostrar') + estado +
      (servicios
        ? `${siiCard}<details class="card more"><summary><b>¿También vendes productos?</b> <span class="muted small">Sube tus planillas de ventas y stock para activar compras, stock y pronósticos</span></summary><div style="margin-top:14px">${prodCards}</div></details>`
        : `${c.ventas || c.stock ? prodCards + '<div style="height:18px"></div>' + siiCard : siiCard + prodCards}`) +
      `<div class="banner info" style="margin-top:18px">Exporta tus ventas desde tu sistema, caja o tienda online a Excel/CSV. Los nombres de columna pueden variar (ej. <code>codigo</code> en vez de <code>sku</code>); los reconocemos automáticamente. Las filas con errores se muestran y no se usan.
      <br>Plantillas (se abren en Excel): <a href="data/plantilla-ventas.csv" data-tpl="data/plantilla-ventas.csv">ventas</a> · <a href="data/plantilla-stock.csv" data-tpl="data/plantilla-stock.csv">stock</a></div>`;
  },
  'datos:after'() {
    const confirmar = (b) => { if (b.dataset.ok) return true; b.dataset.ok = 1; b.innerHTML = '¿Seguro? Toca de nuevo'; b.classList.add('danger'); setTimeout(() => { if (b.isConnected) { delete b.dataset.ok; render('datos'); } }, 5000); return false; };
    document.querySelectorAll('[data-del]').forEach((b) => (b.onclick = async () => {
      if (!confirmar(b)) return;
      const kind = b.dataset.del;
      await state.S.saveDataset(state.user.uid, kind, [], { fileName: '' });
      if (kind === 'ventas') state.sales = []; else if (kind === 'stock') state.stock = []; else state.rcv = [];
      state.meta[kind] = null; state._ords = null;
      log('carga', `Eliminó ${kind === 'rcv' ? 'todas las planillas del SII' : `su planilla de ${kind}`}`);
      toast(kind === 'rcv' ? 'Datos del SII eliminados' : `Planilla de ${kind} eliminada`); render('datos');
    }));
    document.querySelectorAll('[data-delper]').forEach((b) => (b.onclick = async () => {
      if (!confirmar(b)) return;
      const p = b.dataset.delper;
      state.rcv = state.rcv.filter((d) => d.periodo !== p);
      const periodos = [...new Set(state.rcv.map((d) => d.periodo))].sort();
      state.meta.rcv = state.rcv.length ? { ...(state.meta.rcv || {}), count: state.rcv.length, periodos } : null;
      await state.S.saveDataset(state.user.uid, 'rcv', state.rcv, { fileName: state.meta.rcv?.fileName || '', periodos });
      if (state._per === p) state._per = null;
      log('carga', `Eliminó del SII el mes ${periodoLabel(p)}`); toast(`${perLbl(p)} eliminado`); render('datos');
    }));
    document.querySelectorAll('[data-file]').forEach((inp) => inp.addEventListener('change', () => (inp.dataset.file === 'rcv' ? inp.files.length && handleRcv([...inp.files]) : inp.files[0] && handleFile(inp.dataset.file, inp.files[0]))));
    document.querySelectorAll('[data-drop]').forEach((d) => {
      d.addEventListener('dragover', (e) => { e.preventDefault(); d.classList.add('over'); });
      d.addEventListener('dragleave', () => d.classList.remove('over'));
      d.addEventListener('drop', (e) => { e.preventDefault(); d.classList.remove('over'); const fs = [...e.dataTransfer.files]; if (!fs.length) return; if (d.dataset.drop === 'rcv') handleRcv(fs); else handleFile(d.dataset.drop, fs[0]); });
    });
  },

  asistente() {
    const { s: sum, plan, elim } = ctx();
    if (!state.stock.length) return header('Asistente de productos', 'Revisa tu stock producto por producto') + emptyState('Sube tu planilla de stock', 'El asistente revisa cada producto de tu stock y te dice qué hacer con él, qué productos parecidos están en tendencia y te muestra un video viral real.');
    const ver = productVerdicts({ summary: sum, plan, elim, stock: state.stock });
    const prods = [...new Set([...state.sales.map((r) => r.producto), ...state.stock.map((r) => r.producto).filter(Boolean)])];
    state._ver = ver; state._prods = prods;
    const conn = state.viral?.sources?.ml?.fetchedAt || state.viral?.sources?.aliexpress?.fetchedAt;
    const tagL = { crit: 'crit', warn: 'warn', good: 'good', info: 'C' };
    return header('Asistente de productos', 'Analiza tu planilla de stock y te recomienda qué hacer con cada producto') +
      `<div class="chat">
        <div class="msg bot"><div class="avatar">${icon('bot', 18)}</div><div class="bubble">Revisé tus <b>${nf.format(state.stock.length)} productos</b> en stock. <b>${ver.filter((v) => v.level === 'crit').length}</b> conviene reemplazarlos, <b>${ver.filter((v) => v.level === 'warn').length}</b> necesitan atención y <b>${ver.filter((v) => v.level === 'good').length}</b> son tus estrellas.
          ${conn ? 'Para cada uno te muestro productos parecidos que se están vendiendo mucho.' : '<br><span class="faint small">Los productos en tendencia aparecerán cuando conectes Mercado Libre o AliExpress (ver README).</span>'}
          ${APP.youtubeKey ? 'Toca <b>"Video viral"</b> para ver un video corto real del producto.' : '<br><span class="faint small">Los videos virales se activan al poner la clave de YouTube en js/config.js. Mientras tanto te dejo el enlace a la búsqueda en TikTok.</span>'}</div></div>
        <form class="msg me" id="askForm"><div class="bubble ask"><input id="askQ" placeholder="Pregúntame por cualquier producto, ej: freidora de aire" maxlength="80" aria-label="Producto a consultar"><button class="btn btn-primary btn-sm" type="submit">Analizar</button></div></form>
        ${APP.youtubeKey ? `<div class="vid-filters"><span class="faint small">Filtrar videos:</span>
          <select id="fDays" aria-label="Periodo"><option value="30">Últimos 30 días</option><option value="90">Últimos 90 días</option><option value="180" selected>Últimos 6 meses</option></select>
          <select id="fRegion" aria-label="Región"><option value="CL" selected>Populares en Chile</option><option value="">Todo el mundo</option></select></div>` : ''}
        <div id="askOut"></div>
        ${ver.slice(0, 30).map((v, i) => `<div class="msg bot"><div class="avatar">${icon('bot', 18)}</div><div class="bubble prod">
          <div class="card-head"><div><b>${esc(v.name)}</b> <span class="faint small">${esc(v.sku)}</span></div><span class="tag ${tagL[v.level]}">${esc(v.verdict)}</span></div>
          <p class="small muted" style="margin:6px 0 10px">${esc(v.why)}</p>
          <div data-rel="${i}"></div>
          <div class="vid-slot" id="vs-${i}"></div>
          <div class="row-actions">${APP.youtubeKey ? `<button class="btn btn-sm" data-vid="${i}">▶ Analizar videos virales</button>` : ''}<a class="btn btn-sm btn-ghost" href="${esc(tiktokSearchUrl(v.name))}" target="_blank" rel="noopener">Ver en TikTok ↗</a></div></div></div>`).join('')}
      </div>`;
  },
  'asistente:after'() {
    if (!state.stock.length) return;
    const relHtml = (name, cat) => {
      const r = relatedTrending({ name, cat, rubros: state.rubros, viral: state.viral, productNames: state._prods });
      if (!r.items.length) return r.connected ? `<p class="faint small">No encontré productos en tendencia parecidos${r.rubros.length ? ` en ${esc(r.rubros.join(', '))}` : ''}.</p>` : '';
      return `<div class="sub-h" style="margin-top:4px">Productos en tendencia parecidos</div>${r.items.map((x) => `<div class="ev"><span class="faint small">${esc(x.src)} · ${esc(x.detail)}</span> <a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.title)}</a>${x.price ? ` <span class="muted">${money(x.price)}</span>` : ''}</div>`).join('')}`;
    };
    document.querySelectorAll('[data-rel]').forEach((el) => { const v = state._ver[Number(el.dataset.rel)]; el.innerHTML = relHtml(v.name, v.cat); });
    const vidCard = (v, main) => `<div class="vcard ${main ? 'main' : ''}">
        ${main ? `<div class="vid-embed"><iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(v.id)}" title="${esc(v.title)}" allow="encrypted-media; picture-in-picture" allowfullscreen loading="lazy"></iframe></div>` : ''}
        <div class="vmeta"><span class="tag ${v.level === 'Muy viral' ? 'good' : v.level === 'Viral' ? 'warn' : 'C'}">${esc(v.level)}</span>
          <a href="https://www.youtube.com/watch?v=${encodeURIComponent(v.id)}" target="_blank" rel="noopener"><b>${esc(v.title)}</b></a>
          <div class="faint small">${esc(v.channel)} · hace ${nf.format(v.days)} días</div>
          <div class="vstats"><span><b>${nf.format(v.views)}</b> vistas</span><span><b>${nf.format(v.vpd)}</b> por día</span><span><b>${v.likes != null ? nf1.format(v.engagement * 100) + '%' : '—'}</b> interacción</span></div>
          <div class="small muted">Por qué: ${esc(v.reasons.join(' · '))}</div></div></div>`;
    const showVid = async (q, slot, btn) => {
      if (btn) btn.disabled = true;
      slot.innerHTML = '<span class="loader"></span> <span class="faint small">Analizando videos…</span>';
      try {
        const r = await analyzeVideos(q, APP.youtubeKey, { days: Number($('#fDays')?.value || 180), region: $('#fRegion')?.value ?? 'CL' });
        slot.innerHTML = r.best.length
          ? `<div class="sub-h" style="margin-top:10px">Analicé ${r.total} videos · los ${r.best.length} mejores para vender</div>${r.best.map((v, k) => vidCard(v, k === 0)).join('')}
             ${r.dropped.length ? `<details class="how"><summary>${r.dropped.length} videos descartados</summary><ul class="small">${r.dropped.slice(0, 10).map((v) => `<li>${esc(v.title)} — <span class="faint">${esc(v.drop.join(', '))}</span></li>`).join('')}</ul></details>` : ''}`
          : `<p class="faint small">Analicé ${r.total} videos y ninguno pasó el filtro (deben hablar del producto, tener más de 1.000 vistas y no ser música ni noticias). Prueba con "Todo el mundo" o un periodo más largo.</p>`;
        if (btn) btn.disabled = false;
        log('asistente', `Analizó videos de: ${q} (${r.total} revisados, ${r.best.length} seleccionados)`);
      } catch (e) { slot.innerHTML = `<p class="faint small">No pude analizar los videos: ${esc(e.message)}</p>`; if (btn) btn.disabled = false; }
    };
    document.querySelectorAll('[data-vid]').forEach((b) => (b.onclick = () => { const i = Number(b.dataset.vid); showVid(state._ver[i].name, $(`#vs-${i}`), b); }));
    $('#askForm').onsubmit = (e) => {
      e.preventDefault();
      const q = $('#askQ').value.trim(); if (q.length < 3) return;
      const owned = state._prods.find((p) => p.toLowerCase().includes(q.toLowerCase()));
      $('#askOut').innerHTML = `<div class="msg me"><div class="bubble">${esc(q)}</div></div><div class="msg bot"><div class="avatar">${icon('bot', 18)}</div><div class="bubble prod">
        ${owned ? `<p>Ya vendes <b>${esc(owned)}</b>: lo encuentras más abajo con su recomendación.</p>` : `<p>No está en tu stock. Esto es lo que encontré sobre <b>${esc(q)}</b>:</p>`}
        ${relHtml(q, '') || '<p class="faint small">Conecta Mercado Libre o AliExpress para ver productos en tendencia parecidos.</p>'}
        <div class="vid-slot" id="vs-ask"></div><div class="row-actions"><a class="btn btn-sm btn-ghost" href="${esc(tiktokSearchUrl(q))}" target="_blank" rel="noopener">Ver en TikTok ↗</a></div></div></div>`;
      if (APP.youtubeKey) showVid(q, $('#vs-ask'));
    };
  },

  virales() {
    const sel = selectedRubros();
    const v = state.viral?.sources || {};
    const prods = [...new Set([...state.sales.map((r) => r.producto), ...state.stock.map((r) => r.producto).filter(Boolean)])];
    const s = summarize(state.sales, state.stock);
    const topSellerByRubro = {};
    if (s) for (const id of sel) { const r = state.rubros.find((x) => x.id === id); const p = s.products.find((pp) => detectRubros([r], [`${pp.producto} ${pp.categoria}`]).length); if (p) topSellerByRubro[id] = p.producto; }
    const recs = recommend({ rubros: state.rubros, selected: sel, viral: state.viral, trends: state.trends, productNames: prods, topSellerByRubro });
    const ev = commercialCalendar().slice(0, 4);
    const src = (k) => v[k] || {};
    const status = ['youtube', 'ml', 'aliexpress', 'tiktok', 'amazon'].map((k) => {
      const x = src(k);
      const ok = x.fetchedAt && !x.unavailable;
      return `<li><span>${ok ? '<span class="tag good">✓ Conectado</span>' : x.unavailable ? '<span class="tag C">— Sin API gratis</span>' : '<span class="tag warn">○ Pendiente</span>'} <b>${esc(x.label || k)}</b></span><span class="faint small" style="white-space:normal;text-align:right">${ok ? `actualizado ${fdatetime(x.fetchedAt)}` : esc((x.note || '').split('.')[0])}${x.url ? ` · <a href="${esc(x.url)}" target="_blank" rel="noopener">abrir</a>` : ''}</span></li>`;
    }).join('');
    const evBlock = (e) => `<div class="ev"><span class="faint small">${esc(e.src)}</span> <a href="${esc(e.url)}" target="_blank" rel="noopener">${esc(e.text)}</a></div>`;
    const recCard = (x, kind) => `<div class="rec">${x.thumb ? `<img src="${esc(x.thumb)}" alt="" loading="lazy" onerror="this.remove()">` : ''}<div style="min-width:0">
      <div class="rec-title">${kind === 'nov' ? `<span class="tag ${x.projection === 'Alta' ? 'good' : x.projection === 'Media' ? 'warn' : 'C'}">Proyección ${x.projection.toLowerCase()}</span> ` : '<span class="tag A">Se vende mucho</span> '}<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.title)}</a>${x.price ? ` <span class="muted">· ${money(x.price)}</span>` : ''}</div>
      ${x.evidence.map(evBlock).join('')}<div class="promo"><b>Cómo promocionarlo:</b> ${esc(x.promo)}</div></div></div>`;
    const rubroBlock = (r) => `<div class="card" style="margin-bottom:18px"><h3>${esc(r.rubro.nombre)}</h3>
      <div class="grid g2" style="margin-top:12px"><div><h4 class="sub-h">Ya se vende mucho en tu categoría</h4>${r.best.length ? r.best.map((x) => recCard(x, 'best')).join('') : `<p class="muted small">${r.mlConnected ? (r.catsFound ? 'Ya vendes los más vendidos de esta categoría, o no hay datos hoy.' : 'Mercado Libre no tiene una categoría equivalente.') : 'Se activa al conectar Mercado Libre (ver README).'}</p>`}</div>
      <div><h4 class="sub-h">Novedad con proyección</h4>${r.novelties.length ? r.novelties.map((x) => recCard(x, 'nov')).join('') : '<p class="muted small">Se activa al conectar Mercado Libre o AliExpress (ver README).</p>'}</div></div>
      ${r.videos.length ? `<h4 class="sub-h" style="margin-top:16px">Videos más virales del rubro (últimos 14 días, YouTube Chile)</h4><div class="vids">${r.videos.map((x) => `<a class="vid" href="${esc(x.url)}" target="_blank" rel="noopener">${x.thumb ? `<img src="${esc(x.thumb)}" alt="" loading="lazy" onerror="this.remove()">` : ''}<span class="vid-t">${esc(x.title)}</span><span class="faint small">${nf.format(x.viewsPerDay)} vistas/día · ${esc(x.channel)}</span></a>`).join('')}</div>` : ''}</div>`;
    const noRub = !sel.length;
    return header('Productos virales', 'Qué se vende y qué está despegando en tu rubro, con datos reales de cada plataforma') +
      `<div class="grid g2" style="margin-bottom:18px"><div class="card"><h3>Fuentes</h3><p class="card-sub">Se actualizan solas una vez al día</p><ul class="list">${status}</ul></div>
       <div class="card"><h3>Próximas fechas comerciales</h3><p class="card-sub">Para planificar compras y campañas</p><ul class="list">${ev.map((e) => `<li><span>${esc(e.name)}${e.approx ? ' <span class="faint small">(aprox.)</span>' : ''}</span><span class="muted">${e.date.toLocaleDateString(APP.locale, { day: 'numeric', month: 'short' })} · en ${e.days} días</span></li>`).join('')}</ul></div></div>
      <div class="banner info">Rubros analizados: <b>${noRub ? 'ninguno' : sel.map((id) => esc(state.rubros.find((r) => r.id === id)?.nombre)).join(', ')}</b>${Array.isArray(state.cfg.rubros) && state.cfg.rubros.length ? '' : ' (detectados desde tus productos)'}. Cámbialos en <a href="#" data-go="ajustes">Ajustes</a>. Las recomendaciones se basan en reglas: cruzan señales de varias plataformas y muestran su evidencia; no son una garantía de venta.</div>
      ${noRub ? emptyState('Elige tu rubro', 'Sube tus ventas para detectarlo automáticamente, o elígelo en Ajustes.', false) : recs.map(rubroBlock).join('')}`;
  },

  gastos() {
    const { fijos, eq, margenNeto, s } = ctx();
    const mk = s ? s.months[s.months.length - 1].month : `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;
    const g = [...state.gastos].sort((a, b) => (a.tipo === b.tipo ? b.monto - a.monto : a.tipo === 'mensual' ? -1 : 1));
    const lastComp = s && s.completeMonths.length ? s.completeMonths[s.completeMonths.length - 1] : null;
    return header('Gastos y punto de equilibrio', 'Tus costos fijos y cuánto necesitas vender para no perder') +
      `<div class="grid g3" style="margin-bottom:18px">
        <div class="card stat"><div class="label">Gastos fijos mensuales</div><div class="value">${money(fijos)}</div><div class="hint">${state.gastos.filter((x) => x.tipo === 'mensual' && !x.hasta).length} gasto(s) recurrentes</div></div>
        <div class="card stat"><div class="label">Punto de equilibrio</div><div class="value">${eq ? money(eq.conIva) : '—'}</div><div class="hint">${eq ? `ventas al mes${state.cfg.preciosConIva ? ' (con IVA)' : ''} · margen ${pct(margenNeto)}` : margenNeto == null ? 'Necesita ventas con costo' : 'Agrega gastos mensuales'}</div></div>
        <div class="card stat"><div class="label">${lastComp ? `Ventas ${mLabel(lastComp.month)}` : 'Último mes'}</div><div class="value">${lastComp ? money(lastComp.revenue) : '—'}</div><div class="hint">${eq && lastComp ? (lastComp.revenue >= eq.conIva ? `<span class="delta-up">▲ ${money(lastComp.revenue - eq.conIva)} sobre el equilibrio</span>` : `<span class="delta-down">▼ faltaron ${money(eq.conIva - lastComp.revenue)}</span>`) : 'Comparación con el equilibrio'}</div></div>
      </div>
      <div class="grid g3">
        <div class="card"><h3>Agregar gasto</h3><form id="gForm">
          <div class="field"><label for="gN">Nombre</label><input id="gN" required maxlength="60" placeholder="Ej: Arriendo local"></div>
          <div class="field"><label for="gC">Categoría</label><select id="gC">${GASTO_CATS.map((c) => `<option>${c}</option>`).join('')}</select></div>
          <div class="field"><label for="gM">Monto (CLP)</label><input id="gM" type="number" min="1" step="1" required placeholder="450000"></div>
          <div class="field"><label for="gT">Tipo</label><select id="gT"><option value="mensual">Mensual (se repite)</option><option value="unico">Único (un solo mes)</option></select></div>
          <div class="field"><label for="gD" id="gDl">Desde el mes</label><input id="gD" type="month" value="${mk}" required></div>
          <button class="btn btn-primary btn-block" type="submit">Agregar</button></form></div>
        <div class="card span2"><h3>Tus gastos</h3><p class="card-sub">Los mensuales se suman cada mes desde su inicio. "Terminar" deja de contarlo desde el mes actual, sin borrar el historial.</p>
          ${g.length ? `<div class="table-wrap"><table><thead><tr><th>Gasto</th><th>Categoría</th><th>Tipo</th><th class="r">Monto</th><th></th></tr></thead><tbody>${g.map((x) => `<tr><td>${esc(x.nombre)}</td><td>${esc(x.categoria)}</td><td>${x.tipo === 'mensual' ? `Mensual desde ${mLabel(x.desde)}${x.hasta ? ` hasta ${mLabel(x.hasta)}` : ''}` : `Único · ${mLabel(x.mes)}`}</td><td class="r">${money(x.monto)}</td><td class="r">${x.tipo === 'mensual' && !x.hasta ? `<button class="btn btn-sm" data-gend="${esc(x.id)}">Terminar</button> ` : ''}<button class="btn btn-sm btn-ghost" data-gdel="${esc(x.id)}" aria-label="Eliminar">✕</button></td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">Aún no registras gastos.</p>'}
          <details class="how"><summary>¿Cómo se calcula el equilibrio?</summary><p>Ventas netas necesarias = gastos fijos mensuales ÷ margen bruto % (últimos 12 meses completos, sin IVA). ${state.cfg.preciosConIva ? 'Se muestra con IVA para compararlo con lo que cobras.' : ''} Es el mínimo que debes vender cada mes para no perder plata.</p></details></div>
      </div>`;
  },
  'gastos:after'() {
    const t = $('#gT'), lbl = $('#gDl');
    t.onchange = () => { lbl.textContent = t.value === 'mensual' ? 'Desde el mes' : 'Mes del gasto'; };
    const save = async (msg) => { await state.S.saveDataset(state.user.uid, 'gastos', state.gastos, { fileName: 'gastos' }); log('gastos', msg); render('gastos'); };
    $('#gForm').onsubmit = async (e) => {
      e.preventDefault();
      const monto = Math.round(Number($('#gM').value));
      if (!(monto > 0)) return toast('Ingresa un monto válido');
      const g = { id: Math.random().toString(36).slice(2, 10), nombre: $('#gN').value.trim(), categoria: $('#gC').value, monto, tipo: t.value };
      if (g.tipo === 'mensual') g.desde = $('#gD').value; else g.mes = $('#gD').value;
      state.gastos.push(g);
      await save(`Agregó gasto ${g.tipo}: ${g.nombre} ${money(g.monto)}`);
      toast('Gasto agregado');
    };
    document.querySelectorAll('[data-gdel]').forEach((b) => (b.onclick = async () => {
      const g = state.gastos.find((x) => x.id === b.dataset.gdel); if (!g) return;
      state.gastos = state.gastos.filter((x) => x !== g);
      await save(`Eliminó gasto: ${g.nombre}`); toast('Gasto eliminado');
    }));
    document.querySelectorAll('[data-gend]').forEach((b) => (b.onclick = async () => {
      const g = state.gastos.find((x) => x.id === b.dataset.gend); if (!g) return;
      const d = new Date(); d.setMonth(d.getMonth() - 1);
      g.hasta = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      if (g.hasta < g.desde) state.gastos = state.gastos.filter((x) => x !== g);
      await save(`Terminó gasto mensual: ${g.nombre}`); toast('Gasto terminado');
    }));
  },

  precios() {
    const c = state.cfg;
    const s = summarize(state.sales, state.stock);
    const costBy = new Map(state.stock.map((x) => [x.sku, x.costo_unitario]));
    const rows = s ? s.products.map((p) => {
      const cost = costBy.get(p.sku) ?? (p.units ? p.cost / p.units : null);
      const avg = p.units ? p.revenue / p.units : null;
      return { ...p, costoNeto: cost ? netoCosto(cost, c) : null, precioProm: avg };
    }).filter((p) => p.costoNeto) : [];
    return header('Calculadora de precios', 'Precio de venta según costo, margen, IVA y comisiones') +
      `<div class="grid g2" style="margin-bottom:18px"><div class="card"><h3>Calcular un precio</h3><form id="pForm" onsubmit="return false">
        <div class="grid g2" style="gap:12px">
          <div class="field"><label for="pC">Costo unitario neto (CLP)</label><input id="pC" type="number" min="0" step="1" value="10000"></div>
          <div class="field"><label for="pM">Margen deseado (% sobre precio sin IVA)</label><input id="pM" type="number" min="0" max="90" step="1" value="${c.margenObjetivo}"></div>
          <div class="field"><label for="pCh">Canal de venta</label><select id="pCh"><option value="tienda">Tienda (efectivo/transferencia)</option><option value="tarjeta">Tienda con tarjeta</option><option value="ml">Mercado Libre</option></select></div>
          <div class="field"><label for="pF">Cargo fijo por unidad (envío, bolsa…)</label><input id="pF" type="number" min="0" step="1" value="0"></div>
        </div>
        <label style="display:flex;gap:8px;align-items:center;margin:4px 0 0"><input type="checkbox" id="pI" ${c.preciosConIva ? 'checked' : ''} style="width:auto"> Cobro IVA (19%) en el precio</label></form></div>
       <div class="card"><h3>Resultado</h3><div id="pOut"></div><p class="faint small" style="margin-top:10px">Comisiones según tus <a href="#" data-go="ajustes">Ajustes</a>: tarjeta ${nf1.format(c.comisionTarjeta)}% · Mercado Libre ${nf1.format(c.comisionML)}%${c.cargoFijoML ? ` + ${money(c.cargoFijoML)}` : ''}. Revisa la comisión real de tu categoría en Mercado Libre.</p></div></div>
      <div class="card" style="margin-bottom:18px"><h3>Simulador de descuentos y promociones</h3><p class="card-sub">¿Conviene hacer un descuento? Calcula cuánto más tienes que vender para ganar lo mismo.</p>
        <div class="grid g4" style="gap:12px">
          <div class="field"><label for="sD">Descuento: <b id="sDv">15%</b></label><input id="sD" type="range" min="1" max="60" value="15"></div>
          <div class="field"><label for="sM">Tu margen bruto actual (%)</label><input id="sM" type="number" min="1" max="95" step="0.1" value="${promoDefaults().margen}"></div>
          <div class="field"><label for="sV">Ventas netas del mes (CLP)</label><input id="sV" type="number" min="0" step="1000" value="${promoDefaults().ventas}"></div>
          <div class="field"><label for="sA">Aumento de ventas que esperas: <b id="sAv">20%</b></label><input id="sA" type="range" min="0" max="150" value="20"></div>
        </div><div id="sOut"></div></div>
      <div class="card"><h3>Tus productos</h3><p class="card-sub">Precio promedio cobrado vs. precio sugerido para un margen de ${nf.format(c.margenObjetivo)}% en tienda</p>
      ${rows.length ? `<div class="table-wrap"><table><thead><tr><th>Producto</th><th class="r">Costo neto</th><th class="r">Precio prom.</th><th class="r">Margen actual</th><th class="r">Precio sugerido</th><th class="r">Sugerido ML</th></tr></thead><tbody>
      ${rows.slice(0, 200).map((p) => {
        const actual = p.precioProm ? desglosePrecio({ precio: p.precioProm, costoNeto: p.costoNeto, conIva: !!c.preciosConIva }) : null;
        const sug = precioSugerido({ costoNeto: p.costoNeto, margen: c.margenObjetivo / 100, conIva: !!c.preciosConIva });
        const sml = precioSugerido({ costoNeto: p.costoNeto, margen: c.margenObjetivo / 100, comision: c.comisionML / 100, fijo: c.cargoFijoML, conIva: !!c.preciosConIva });
        const low = actual && actual.margen < c.margenObjetivo / 100;
        return `<tr><td>${esc(p.producto)}<div class="faint small">${esc(p.sku)}</div></td><td class="r">${money(p.costoNeto)}</td><td class="r">${money(p.precioProm)}</td><td class="r ${low ? 'delta-down' : ''}">${actual ? pct(actual.margen) : '—'}</td><td class="r"><b>${sug ? money(Math.ceil(sug.precio / 10) * 10) : '—'}</b></td><td class="r">${sml ? money(Math.ceil(sml.precio / 10) * 10) : '—'}</td></tr>`;
      }).join('')}</tbody></table></div>` : '<p class="muted">Sube ventas y stock con costos para comparar tus precios.</p>'}</div>`;
  },
  'precios:after'() {
    const c = state.cfg;
    const calc = () => {
      const ch = $('#pCh').value;
      const com = ch === 'tarjeta' ? c.comisionTarjeta / 100 : ch === 'ml' ? c.comisionML / 100 : 0;
      const fijo = Number($('#pF').value || 0) + (ch === 'ml' ? Number(c.cargoFijoML || 0) : 0);
      const r = precioSugerido({ costoNeto: Number($('#pC').value), margen: Number($('#pM').value) / 100, comision: com, fijo, conIva: $('#pI').checked });
      $('#pOut').innerHTML = r ? `<div class="stat"><div class="label">Precio sugerido al cliente</div><div class="value">${money(Math.ceil(r.precio / 10) * 10)}</div></div>
        <ul class="list"><li><span>Precio sin IVA</span><span class="num">${money(r.neto)}</span></li><li><span>IVA</span><span class="num">${money(r.iva)}</span></li>
        <li><span>Comisión</span><span class="num">−${money(r.comision)}</span></li><li><span>Cargo fijo</span><span class="num">−${money(r.fijo)}</span></li>
        <li><span>Costo</span><span class="num">−${money(r.costoNeto)}</span></li><li><b>Ganancia por unidad</b><b class="num">${money(r.ganancia)} (${pct(r.margen)})</b></li></ul>`
        : '<p class="muted">Con esa comisión y margen no hay precio posible: baja el margen deseado.</p>';
    };
    ['#pC', '#pM', '#pCh', '#pF', '#pI'].forEach((id) => { $(id).oninput = calc; $(id).onchange = calc; });
    calc();
    const sim = () => {
      const d = Number($('#sD').value) / 100, a = Number($('#sA').value) / 100;
      $('#sDv').textContent = `${$('#sD').value}%`; $('#sAv').textContent = `${$('#sA').value}%`;
      const r = simularDescuento({ margen: Number($('#sM').value) / 100, descuento: d, ventasMes: Number($('#sV').value) || 0, aumentoEsperado: a });
      if (!r) { $('#sOut').innerHTML = '<p class="muted">Ingresa tu margen actual.</p>'; return; }
      $('#sOut').innerHTML = r.pierde ? `<div class="banner" style="margin-top:12px"><b>Con ${pct(d)} de descuento pierdes plata en cada venta</b>: el descuento es mayor que tu margen (${$('#sM').value}%). Solo sirve para liquidar stock que no se mueve.</div>`
        : `<div class="grid g3" style="margin-top:12px"><div class="stat"><div class="label">Para ganar lo mismo debes vender</div><div class="value" style="font-size:24px">+${pct(r.necesario)}</div><div class="hint">más unidades que hoy</div></div>
           <div class="stat"><div class="label">Margen con descuento</div><div class="value" style="font-size:24px">${pct(r.nuevoMargen / (1 - d))}</div><div class="hint">antes ${$('#sM').value}%</div></div>
           <div class="stat"><div class="label">Si vendes ${$('#sA').value}% más, tu ganancia bruta</div><div class="value ${r.diferencia >= 0 ? 'delta-up' : 'delta-down'}" style="font-size:24px">${r.diferencia >= 0 ? '+' : ''}${money(r.diferencia)}</div><div class="hint">${money(r.gananciaNueva)} vs ${money(r.gananciaActual)} al mes</div></div></div>
           <p class="small muted" style="margin:8px 0 0">${r.diferencia >= 0 ? '✓ Con ese aumento la promoción conviene.' : `✕ Con ese aumento la promoción no alcanza: necesitas vender al menos ${pct(r.necesario)} más.`} Úsala en tu día más flojo (ver "Días de venta") o con productos sin rotación.</p>`;
    };
    ['#sD', '#sM', '#sV', '#sA'].forEach((id) => { $(id).oninput = sim; });
    sim();
  },

  caja() {
    const k = ctx(), cj = k.caja, c = state.cfg, p = cj.p;
    const sinNada = !cj.cobrar.length && !cj.pend.length && !state.gastos.length && !cj.ivas.length && !cj.ventaDiaria;
    const eventosFut = p.dias.flatMap((d) => d.eventos.filter((e) => e.tipo !== 'venta').map((e) => ({ ...e, fecha: d.fecha }))).filter((e) => e.monto < 0).slice(0, 25);
    state._cobrar = cj.cobrar;
    const lbl = cj.tieneSaldo ? 'Saldo proyectado' : 'Cambio en tu caja';
    state._export = () => exportXlsx(p.dias.map((d) => ({ Fecha: d.fecha, Entradas: Math.round(d.entradas), Salidas: Math.round(d.salidas), [lbl]: Math.round(d.saldo), Detalle: d.eventos.filter((e) => e.tipo !== 'venta').map((e) => e.texto).join('; ') })), 'flujo-de-caja');
    return header('Flujo de caja', 'Quién te debe, a quién le debes y cuánta plata tendrás los próximos 90 días', `<button class="btn btn-sm" data-export>${icon('upload', 15)} Excel</button>`) +
      `<div class="card" style="margin-bottom:18px"><form id="cjForm" class="cj-form">
        <div class="field"><label for="cjSaldo">Saldo de hoy en banco + caja (CLP)</label><input id="cjSaldo" inputmode="numeric" value="${cj.tieneSaldo ? esc(String(c.saldoCaja)) : ''}" placeholder="Ej: 2.500.000"></div>
        <div class="field"><label for="cjPlazo">Tus clientes pagan a (días)</label><input id="cjPlazo" type="number" min="0" max="180" value="${Number(c.plazoCobro) || 30}"></div>
        <div class="field"><label for="cjDia">Pagas gastos fijos el día</label><input id="cjDia" type="number" min="1" max="28" value="${Number(c.diaGastos) || 5}"></div>
        ${cj.hayVentas ? `<label class="chk" style="margin:0 0 12px"><input type="checkbox" id="cjVentas" ${cj.usaVentas ? 'checked' : ''}> Incluir ventas al contado estimadas (${money(cj.ventaDiaria || 0)}/día)</label>` : ''}
        <button class="btn btn-primary btn-sm" type="submit">Actualizar</button></form>
        ${cj.tieneSaldo ? `<p class="faint small" style="margin:6px 0 0">Saldo ingresado el ${fdate(c.saldoFecha)}. Actualízalo cada semana para que la proyección sea precisa.</p>` : '<p class="small" style="margin:6px 0 0;color:var(--warn)">Ingresa tu saldo de hoy para ver cuánta plata tendrás cada día. Sin él solo se muestra cuánto sube o baja tu caja.</p>'}</div>` +
      (sinNada ? `<div class="card empty"><div class="ico">${icon('cash', 26)}</div><h3>Agrega con qué proyectar tu caja</h3><p class="muted" style="max-width:520px;margin:6px auto 18px">Sube tus planillas del SII (tus facturas por cobrar), anota facturas de proveedores en Pagos y tus gastos fijos. También puedes agregar cobros a mano aquí abajo.</p><button class="btn btn-primary" data-go="datos">Cargar planillas del SII</button> <button class="btn" data-go="pagos">Pagos a proveedores</button> <button class="btn" data-go="gastos">Gastos</button></div>` : '') +
      (cj.tieneSaldo && p.primerNegativo ? `<div class="banner" style="border-color:rgba(220,60,61,.5);background:rgba(220,60,61,.1);color:#ffc9c9"><b>Alerta de caja:</b> el ${fdate(p.primerNegativo.fecha + 'T00:00:00')} tu caja quedaría en ${money(p.primerNegativo.saldo)} y el punto más bajo es ${money(p.minimo.saldo)} el ${fdate(p.minimo.fecha + 'T00:00:00')}. Opciones: cobrar antes las facturas vencidas, pedir plazo a proveedores o ceder facturas (factoring).</div>` : cj.tieneSaldo && !sinNada ? `<div class="banner ok">Tu caja se mantiene positiva los próximos 90 días. Punto más bajo: ${money(p.minimo.saldo)} el ${fdate(p.minimo.fecha + 'T00:00:00')}.</div>` : '') +
      `<div class="grid g4" style="margin-bottom:18px">
        <div class="card stat">${chip('cash')}<div class="label">${cj.tieneSaldo ? 'Saldo en 90 días' : 'Cambio en 90 días'}</div><div class="value ${p.final < 0 ? 'delta-down' : ''}">${money(p.final)}</div><div class="hint">${cj.tieneSaldo ? `Hoy: ${money(Number(c.saldoCaja))}` : 'Ingresa tu saldo de hoy'}</div></div>
        <div class="card stat">${chip('users')}<div class="label">Por cobrar</div><div class="value">${money(cj.aging.total)}</div><div class="hint">${cj.aging.vencido ? `<span class="delta-down">${money(cj.aging.vencido)} vencido</span>` : 'Nada vencido'}</div></div>
        <div class="card stat">${chip('wallet')}<div class="label">Por pagar (90 días)</div><div class="value">${money(p.totales.pagos + p.totales.iva + p.totales.gastos)}</div><div class="hint">Proveedores ${money(p.totales.pagos)} · IVA ${money(p.totales.iva)} · gastos ${money(p.totales.gastos)}</div></div>
        <div class="card stat">${chip('trend')}<div class="label">Punto más bajo</div><div class="value ${p.minimo.saldo < 0 ? 'delta-down' : ''}">${money(p.minimo.saldo)}</div><div class="hint">${fdate(p.minimo.fecha + 'T00:00:00')}</div></div></div>
      <div class="card" style="margin-bottom:18px"><h3>${lbl} día a día</h3><p class="card-sub">Pasa el cursor para ver qué entra y qué sale cada día. Lo vencido se considera para hoy.</p><div class="chart-box tall"><canvas id="cCaja"></canvas></div></div>
      <div class="grid g2" style="margin-bottom:18px">
        <div class="card"><h3>Semana a semana</h3><div class="table-wrap"><table><thead><tr><th>Semana</th><th class="r">Entra</th><th class="r">Sale</th><th class="r">${cj.tieneSaldo ? 'Saldo' : 'Acumulado'}</th></tr></thead><tbody>
          ${p.semanas.map((w) => `<tr><td>${fdate(w.desde + 'T00:00:00')}</td><td class="r delta-up">${w.entradas ? money(w.entradas) : '—'}</td><td class="r">${w.salidas ? `−${money(w.salidas)}` : '—'}</td><td class="r ${w.saldo < 0 ? 'delta-down' : ''}"><b>${money(w.saldo)}</b></td></tr>`).join('')}</tbody></table></div></div>
        <div class="card"><h3>Próximos pagos</h3><p class="card-sub">Proveedores, IVA y gastos fijos</p><ul class="list">${eventosFut.length ? eventosFut.map((e) => `<li><span style="white-space:normal">${fdate(e.fecha + 'T00:00:00')} · ${esc(e.texto)}</span><b class="num">${money(-e.monto)}</b></li>`).join('') : '<li class="muted">Sin pagos registrados en los próximos 90 días.</li>'}</ul>
          <p class="faint small"><a href="#" data-go="pagos">Agregar facturas de proveedores</a> · <a href="#" data-go="gastos">Gastos fijos</a></p></div></div>
      <div class="card"><div class="card-head"><div><h3>Cuentas por cobrar</h3><p class="card-sub">Desde tus facturas del SII (las notas de crédito ya están descontadas) y los cobros que agregues. Al día ${money(cj.aging.alDia)} · 1–30 días ${money(cj.aging.d30)} · 31–60 ${money(cj.aging.d60)} · +60 ${money(cj.aging.mas60)}</p></div>
        <select id="cjFiltro" aria-label="Filtrar"><option value="pend">Pendientes</option><option value="todas">Todas</option></select></div>
        <div class="table-wrap"><table><thead><tr><th>Cliente</th><th>Documento</th><th>Emitida</th><th>Vence</th><th class="r">Total</th><th class="r">Saldo</th><th>Estado</th><th></th></tr></thead><tbody id="cjBody"></tbody></table></div>
        <details class="how"><summary>Agregar un cobro a mano (sin factura en el SII)</summary><form id="cjNew" class="cj-form" style="margin-top:10px">
          <div class="field"><label for="cnC">Cliente</label><input id="cnC" required maxlength="60"></div><div class="field"><label for="cnD">Documento</label><input id="cnD" maxlength="30" placeholder="Opcional"></div>
          <div class="field"><label for="cnM">Monto (CLP)</label><input id="cnM" type="number" min="1" required></div><div class="field"><label for="cnV">Vence</label><input id="cnV" type="date" value="${ymdCash(new Date())}" required></div>
          <button class="btn btn-primary btn-sm" type="submit">Agregar</button></form></details></div>`;
  },
  'caja:after'() {
    const k = ctx(), cj = k.caja, p = cj.p, o = baseOpts();
    if ($('#cCaja')) chart($('#cCaja'), { type: 'line', data: { labels: p.dias.map((d) => d.fecha.slice(8) + '/' + d.fecha.slice(5, 7)), datasets: [
      { label: 'Saldo', data: p.dias.map((d) => d.saldo), borderColor: C.s1, backgroundColor: 'rgba(51,140,237,.12)', fill: { target: { value: 0 }, above: 'rgba(51,140,237,.12)', below: 'rgba(220,60,61,.22)' }, borderWidth: 2, pointRadius: 0, pointHoverRadius: 5, tension: 0.15, stepped: true }] },
      options: { ...o, scales: { ...o.scales, x: { ...o.scales.x, ticks: { ...o.scales.x.ticks, maxTicksLimit: 12 } }, y: { ...o.scales.y, beginAtZero: false, ticks: { ...o.scales.y.ticks, callback: moneyTick }, grid: { color: (ctxg) => (ctxg.tick.value === 0 ? 'rgba(255,255,255,.35)' : C.grid) } } },
        plugins: { ...o.plugins, tooltip: { ...o.plugins.tooltip, callbacks: { title: (it) => fdate(p.dias[it[0].dataIndex].fecha + 'T00:00:00'), label: (cx) => ` ${cj.tieneSaldo ? 'Saldo' : 'Acumulado'}: ${money(cx.raw)}`, afterLabel: (cx) => p.dias[cx.dataIndex].eventos.filter((e) => e.tipo !== 'venta').slice(0, 6).map((e) => ` ${e.monto > 0 ? '+' : '−'}${money(Math.abs(e.monto))} ${e.texto}`).join('\n') } } } } });
    const saveCfg = async (msg) => { await state.S.saveSettings(state.user.uid, state.cfg); if (msg) log('caja', msg); render('caja'); };
    $('#cjForm').onsubmit = async (e) => {
      e.preventDefault();
      const raw = $('#cjSaldo').value.replace(/[$.\s]/g, '').replace(',', '.');
      state.cfg.saldoCaja = raw === '' ? null : Math.round(Number(raw)) || 0; state.cfg.saldoFecha = new Date().toISOString();
      state.cfg.plazoCobro = Math.max(0, Number($('#cjPlazo').value) || 30); state.cfg.diaGastos = Math.min(28, Math.max(1, Number($('#cjDia').value) || 5));
      if ($('#cjVentas')) state.cfg.ventasEnCaja = $('#cjVentas').checked ? 1 : 0;
      await saveCfg(`Actualizó su flujo de caja: saldo ${state.cfg.saldoCaja == null ? 'sin informar' : money(state.cfg.saldoCaja)}, plazo de cobro ${state.cfg.plazoCobro} días`); toast('Flujo de caja actualizado');
    };
    const saveCobros = async (msg) => { await state.S.saveDataset(state.user.uid, 'cobros', state.cobros, { fileName: 'cobros' }); log('caja', msg); render('caja'); };
    const upsert = (key) => { let x = state.cobros.find((c) => c.key === key || c.id === key); if (!x) { x = { key, abonos: [] }; state.cobros.push(x); } x.abonos = x.abonos || []; return x; };
    const negocio = bizName().replace(/^@/, '');
    const draw = () => {
      const f = $('#cjFiltro').value, rows = state._cobrar.filter((i) => f === 'todas' || i.saldo > 0);
      $('#cjBody').innerHTML = rows.length ? rows.map((i, n) => `<tr><td style="white-space:normal">${esc(i.cliente)}${i.rut ? `<div class="faint small">${esc(i.rut)}</div>` : ''}</td><td>${esc(i.doc)}</td><td>${i.origen === 'manual' ? '<span class="faint">—</span>' : fdate(i.fecha + 'T00:00:00')}</td><td>${fdate(i.vence + 'T00:00:00')}</td><td class="r">${money(i.total)}</td><td class="r"><b>${money(i.saldo)}</b>${i.abonado ? `<div class="faint small">abonado ${money(i.abonado)}</div>` : ''}</td><td>${agTag(i)}</td>
        <td class="r"><div class="row-btns">${i.saldo > 0 ? `<button class="btn btn-sm" data-cpay="${esc(i.key)}">✓ Pagada</button> <button class="btn btn-sm" data-cab="${esc(i.key)}">Abono</button> <button class="btn btn-sm btn-ghost" data-crem="${n}" title="Copiar recordatorio de cobro">Recordar</button>` : i.pagado || (i.abonado && !i.anulada) ? `<button class="btn btn-sm btn-ghost" data-cundo="${esc(i.key)}">Deshacer</button>` : ''}${i.origen === 'manual' ? ` <button class="btn btn-sm btn-ghost" data-cdel="${esc(i.key)}" aria-label="Eliminar">✕</button>` : ''}</div></td></tr>`).join('')
        : `<tr><td colspan="8" class="muted" style="text-align:center;padding:24px">${state._cobrar.length ? 'No tienes cobros pendientes. 🎉' : 'Sin facturas por cobrar. Sube tus planillas del SII o agrega un cobro a mano.'}</td></tr>`;
      document.querySelectorAll('[data-cpay]').forEach((b) => (b.onclick = async () => { const x = upsert(b.dataset.cpay); x.pagado = new Date().toISOString(); await saveCobros(`Marcó como pagada: ${b.dataset.cpay}`); toast('Marcada como pagada'); }));
      document.querySelectorAll('[data-cab]').forEach((b) => (b.onclick = async () => {
        const td = b.parentElement; if (td.querySelector('.ab-in')) return;
        td.insertAdjacentHTML('afterbegin', '<span class="ab-in"><input type="number" min="1" placeholder="Monto" aria-label="Monto del abono"> <button class="btn btn-sm btn-primary">OK</button> </span>');
        const inp = td.querySelector('.ab-in input'); inp.focus();
        td.querySelector('.ab-in button').onclick = async () => { const m = Math.round(Number(inp.value)); if (!(m > 0)) return toast('Monto inválido'); const x = upsert(b.dataset.cab); x.abonos.push({ monto: m, fecha: new Date().toISOString() }); await saveCobros(`Registró abono de ${money(m)} en ${b.dataset.cab}`); toast('Abono registrado'); };
      }));
      document.querySelectorAll('[data-cundo]').forEach((b) => (b.onclick = async () => { const x = upsert(b.dataset.cundo); x.pagado = null; x.abonos = []; await saveCobros(`Deshizo el pago de ${b.dataset.cundo}`); }));
      document.querySelectorAll('[data-cdel]').forEach((b) => (b.onclick = async () => { state.cobros = state.cobros.filter((x) => x.id !== b.dataset.cdel); await saveCobros('Eliminó un cobro manual'); }));
      document.querySelectorAll('[data-crem]').forEach((b) => (b.onclick = () => { const it = rows[Number(b.dataset.crem)]; navigator.clipboard.writeText(textoCobro({ negocio, item: it, money })).then(() => toast('Recordatorio copiado: pégalo en WhatsApp o correo'), () => toast('No se pudo copiar')); }));
    };
    $('#cjFiltro').onchange = draw; draw();
    $('#cjNew').onsubmit = async (e) => {
      e.preventDefault();
      const m = Math.round(Number($('#cnM').value)); if (!(m > 0)) return toast('Monto inválido');
      state.cobros.push({ id: `m${Math.random().toString(36).slice(2, 9)}`, manual: true, cliente: $('#cnC').value.trim(), doc: $('#cnD').value.trim(), monto: m, vence: $('#cnV').value, fecha: ymdCash(new Date()), abonos: [] });
      await saveCobros(`Agregó cobro manual de ${money(m)}`); toast('Cobro agregado');
    };
  },

  sii() {
    const k = ctx(), r = k.rcv;
    const como = `<details class="how" style="text-align:left;max-width:680px;margin:16px auto 0" ${r ? '' : 'open'}><summary>¿Cómo descargo el Registro de Compras y Ventas del SII?</summary><ol style="margin:8px 0 0;padding-left:18px;line-height:1.8">
      <li>Entra a <a href="https://www.sii.cl" target="_blank" rel="noopener">sii.cl</a> con el RUT y la clave tributaria de la empresa.</li>
      <li>Ve a <b>Servicios online → Factura electrónica → Registro de Compras y Ventas</b>.</li>
      <li>Elige el mes y, en las pestañas <b>Venta</b> y <b>Compra</b>, toca <b>Descargar detalles</b>. Se bajan archivos <code>RCV_VENTA_…csv</code> y <code>RCV_COMPRA_…csv</code>.</li>
      <li>Súbelos aquí en <a href="#" data-go="datos">Cargar datos</a>. Puedes subir varios meses a la vez: se juntan sin duplicar.</li></ol></details>`;
    if (!r) return header('SII: compras y ventas', 'Facturación, IVA, clientes y proveedores desde el Registro de Compras y Ventas') + siiConnectCard() +
      `<div class="card empty"><div class="ico">${icon('bank', 26)}</div><h3>Sube las planillas del SII</h3><p class="muted" style="max-width:520px;margin:6px auto 18px">Con el Registro de Compras y Ventas calculo tu IVA del mes, tus clientes y proveedores principales, detecto facturas reclamadas y te sugiero qué revisar según tu tipo de empresa.</p><button class="btn btn-primary" data-go="datos">Cargar planillas del SII</button>${como}</div>`;
    const per = state._per && r.periodos.includes(state._per) ? state._per : r.ultimo.periodo;
    const u = r.porPeriodo.find((p) => p.periodo === per);
    const vence = venceF29(per);
    const ppm = state.cfg.ppmTasa > 0 ? Math.round((u.ventasNetas * state.cfg.ppmTasa) / 100) : null;
    const estado = (d) => {
      if (d.ref && [60, 61, 112].includes(d.tipo)) return `<span class="tag C">Anula/corrige folio ${esc(d.ref.folio)}</span>`;
      if (d.reclamo) { const nc = u.ventas.find((x) => [60, 61, 112].includes(x.tipo) && x.ref && String(x.ref.folio) === d.folio); return nc ? `<span class="tag C">Reclamada · anulada con NC ${esc(nc.folio)}</span>` : '<span class="tag crit">Reclamada</span>'; }
      if (d.ref) return `<span class="tag C">Anula/corrige folio ${esc(d.ref.folio)}</span>`;
      return '';
    };
    const docRows = (arr) => arr.map((d) => `<tr><td>${esc(d.nombreTipo)}</td><td class="r">${esc(d.folio)}</td><td>${fdate(d.fecha + 'T00:00:00')}</td><td style="white-space:normal;min-width:180px">${esc(d.razon)}<div class="faint small">${esc(d.rut)}</div></td><td class="r ${d.neto + d.exento < 0 ? 'delta-down' : ''}">${money(d.neto + d.exento)}</td><td class="r">${money(d.iva)}</td><td class="r">${money(d.total)}</td><td>${estado(d)}</td></tr>`).join('');
    const rank = (list, label) => `<div class="card"><h3>${label}</h3><p class="card-sub">Neto acumulado de todos los meses cargados</p><ul class="list">${list.slice(0, 8).map((x) => `<li style="display:block"><div style="display:flex;justify-content:space-between;gap:10px"><span style="min-width:0">${esc(x.razon)} <span class="faint small">${esc(x.rut)}</span></span><b class="num">${money(x.neto)}</b></div><div class="bar" style="height:6px;margin-top:6px"><div class="bar-fill" style="width:${Math.round(x.share * 100)}%"></div></div><div class="faint small">${pct(x.share)} · ${x.docs} doc. · último ${fdate(x.ultima + 'T00:00:00')}</div></li>`).join('') || '<li class="muted">Sin documentos</li>'}</ul></div>`;
    state._export = () => exportXlsx([...u.ventas, ...u.compras].map((d) => ({ Libro: d.lado === 'venta' ? 'Ventas' : 'Compras', Tipo: d.nombreTipo, Folio: d.folio, Fecha: d.fecha, RUT: d.rut, 'Razón social': d.razon, Exento: d.exento, Neto: d.neto, IVA: d.iva, Total: d.total, Reclamo: d.reclamo || '' })), `rcv-${per}`);
    return header('SII: compras y ventas', `${esc(k.perfil.etiqueta)} · ${state.meta.rcv?.fileName ? esc(state.meta.rcv.fileName) : ''}`,
      `<select id="perSel" aria-label="Período">${[...r.periodos].reverse().map((p) => `<option value="${p}" ${p === per ? 'selected' : ''}>${perLbl(p)}</option>`).join('')}</select><button class="btn btn-sm" data-export>${icon('upload', 15)} Excel</button><button class="btn btn-sm" data-go="datos">Cargar más meses</button>`) + siiConnectCard() +
      `<div class="grid g4" style="margin-bottom:18px">
        <div class="card stat">${chip('money')}<div class="label">Ventas netas</div><div class="value">${money(u.ventasNetas)}</div><div class="hint">Facturado ${money(u.facturadoBruto)}${u.anulado ? ` · anulado ${money(u.anulado)}` : ''}</div></div>
        <div class="card stat">${chip('cart')}<div class="label">Compras netas</div><div class="value">${money(u.comprasNetas)}</div><div class="hint">${u.compras.length} documentos</div></div>
        <div class="card stat">${chip('bank')}<div class="label">IVA a pagar estimado</div><div class="value">${money(u.ivaPagar)}</div><div class="hint">F29 vence el ${vence.toLocaleDateString(APP.locale, { day: 'numeric', month: 'long' })}</div></div>
        <div class="card stat">${chip('trend')}<div class="label">Ventas − compras</div><div class="value ${u.ventasNetas - u.comprasNetas < 0 ? 'delta-down' : ''}">${money(u.ventasNetas - u.comprasNetas)}</div><div class="hint">${u.ventasNetas ? pct((u.ventasNetas - u.comprasNetas) / u.ventasNetas) : '—'} de las ventas</div></div></div>
      <div class="grid g2" style="margin-bottom:18px">
        <div class="card"><h3>Estimación del F29 · ${perLbl(per)}</h3><p class="card-sub">Referencial. Confírmalo con tu contador antes de declarar.</p><ul class="list">
          <li><span>IVA débito (ventas)</span><span class="num">${money(u.debito)}</span></li>
          ${u.retenidoCli ? `<li><span>− IVA que te retuvieron tus clientes</span><span class="num">−${money(u.retenidoCli)}</span></li>` : ''}
          <li><span>− IVA crédito (compras)</span><span class="num">−${money(u.credito)}</span></li>
          ${u.retenciones ? `<li><span>+ IVA que tú retuviste (facturas de compra / cambio de sujeto)</span><span class="num">+${money(u.retenciones)}</span></li>` : ''}
          <li><b>${u.remanente ? 'Remanente de crédito para el mes siguiente' : 'IVA a pagar'}</b><b class="num">${money(u.remanente || u.ivaPagar)}</b></li>
          ${ppm != null ? `<li><span>+ PPM (${state.cfg.ppmTasa.toLocaleString(APP.locale, { maximumFractionDigits: 3 })}% de ventas netas)</span><span class="num">+${money(ppm)}</span></li><li><b>Total estimado F29</b><b class="num">${money(u.ivaPagar + ppm)}</b></li>` : '<li><span class="faint small">Agrega tu tasa de PPM en <a href="#" data-go="ajustes">Ajustes</a> para incluirla.</span><span></span></li>'}
        </ul><p class="faint small">No incluye retenciones de honorarios ni impuesto único de trabajadores, porque no aparecen en el RCV.${u.ivaNoRec ? ` IVA no recuperable del mes: ${money(u.ivaNoRec)}.` : ''}</p></div>
        ${sugCard(k, 6) || '<div class="card"><h3>Recomendado para tu empresa</h3><p class="muted">Todo en orden por ahora.</p></div>'}
      </div>
      <div class="grid g2" style="margin-bottom:18px">${rank(r.clientes, 'Clientes')}${rank(r.proveedores, 'Proveedores')}</div>
      <div class="card" style="margin-bottom:18px"><div class="card-head"><h3>Documentos de ${periodoLabel(per)}</h3><div class="tabs" style="margin:0;min-width:240px"><button class="active" data-docs="venta">Ventas (${u.ventas.length})</button><button data-docs="compra">Compras (${u.compras.length})</button></div></div>
        <div class="table-wrap" style="margin-top:12px"><table><thead><tr><th>Tipo</th><th class="r">Folio</th><th>Fecha</th><th>Cliente / proveedor</th><th class="r">Neto + exento</th><th class="r">IVA</th><th class="r">Total</th><th>Estado</th></tr></thead>
        <tbody id="docsV">${docRows(u.ventas) || '<tr><td colspan="8" class="muted">Sin documentos</td></tr>'}</tbody><tbody id="docsC" class="hidden">${docRows(u.compras) || '<tr><td colspan="8" class="muted">Sin documentos</td></tr>'}</tbody></table></div></div>
      <div class="card">${como}<div class="row-actions"><button class="btn btn-sm btn-ghost" id="rcvDel">Borrar los datos del SII cargados</button></div></div>`;
  },
  'sii:after'() {
    siiConnectAfter();
    if ($('#perSel')) $('#perSel').onchange = (e) => { state._per = e.target.value; render('sii'); };
    document.querySelectorAll('[data-docs]').forEach((b) => (b.onclick = () => {
      document.querySelectorAll('[data-docs]').forEach((x) => x.classList.toggle('active', x === b));
      $('#docsV').classList.toggle('hidden', b.dataset.docs !== 'venta'); $('#docsC').classList.toggle('hidden', b.dataset.docs !== 'compra');
    }));
    if ($('#rcvDel')) $('#rcvDel').onclick = async () => {
      if (!$('#rcvDel').dataset.ok) { $('#rcvDel').dataset.ok = 1; $('#rcvDel').textContent = '¿Seguro? Toca de nuevo para borrar'; return; }
      state.rcv = []; state.meta.rcv = null;
      await state.S.saveDataset(state.user.uid, 'rcv', [], { fileName: '' });
      log('sii', 'Borró los datos del SII cargados'); toast('Datos del SII borrados'); render('sii');
    };
  },

  clientes() {
    const kk = ctx();
    if ((!state.sales.length || !clientes(state.sales)) && kk.rcv) {
      const r = kk.rcv;
      state._export = () => exportXlsx(r.clientes.map((x) => ({ RUT: x.rut, 'Razón social': x.razon, 'Neto facturado': x.neto, '% del total': Math.round(x.share * 1000) / 10, Documentos: x.docs, 'Último documento': x.ultima })), 'clientes-sii');
      return header('Clientes', `Según el Registro de Compras y Ventas del SII · ${r.clientes.length} cliente(s)`, `<button class="btn btn-sm" data-export>${icon('upload', 15)} Descargar Excel</button>`) +
        (r.clientes[0]?.share >= 0.5 ? `<div class="banner">${pct(r.clientes[0].share)} de tu facturación viene de <b>${esc(r.clientes[0].razon)}</b>. Si ese cliente se va o paga tarde, tu caja queda en riesgo.</div>` : '') +
        `<div class="card"><div class="table-wrap"><table><thead><tr><th>Cliente</th><th>RUT</th><th class="r">Neto facturado</th><th class="r">% del total</th><th class="r">Documentos</th><th>Último documento</th></tr></thead><tbody>
        ${r.clientes.map((x) => `<tr><td>${esc(x.razon)}</td><td>${esc(x.rut)}</td><td class="r">${money(x.neto)}</td><td class="r">${pct(x.share)}</td><td class="r">${x.docs}</td><td>${fdate(x.ultima + 'T00:00:00')}</td></tr>`).join('')}</tbody></table></div>
        <p class="faint small">Para ver frecuencia de compra y clientes en riesgo, sube también tu planilla de ventas con una columna <code>cliente</code>.</p></div>`;
    }
    if (!state.sales.length) return header('Clientes', 'Quién te compra y a quién recontactar') + emptyState('Faltan tus ventas', 'Sube tu planilla de ventas con una columna "cliente", o las planillas del SII, para analizar a tus clientes.');
    const c = clientes(state.sales);
    if (!c) return header('Clientes', 'Quién te compra y a quién recontactar') + `<div class="card empty"><div class="ico">${icon('users', 26)}</div><h3>Agrega la columna "cliente" a tu planilla de ventas</h3>
      <p class="muted" style="max-width:520px;margin:6px auto 18px">Puede ser el nombre, el RUT o el correo del cliente. Con eso verás tus mejores clientes, quiénes dejaron de comprar y a quién conviene escribirle. Las ventas sin cliente (boletas anónimas) simplemente no se cuentan aquí.</p>
      <button class="btn btn-primary" data-go="datos">Cargar planilla con clientes</button></div>`;
    const SEG = { frecuente: ['good', 'Frecuente', 'Compran seguido: cuídalos con atención preferente.'], riesgo: ['crit', 'En riesgo', 'Compraban seguido y llevan más de 60 días sin volver: escríbeles con una oferta de su producto favorito.'], nuevo: ['A', 'Nuevo', 'Primera compra hace menos de 30 días: invítalos a volver.'], ocasional: ['C', 'Ocasional', 'Compraron 1–2 veces.'], inactivo: ['warn', 'Inactivo', 'Más de 120 días sin comprar.'] };
    state._export = () => exportXlsx(c.list.map((x) => ({ Cliente: x.cliente, Segmento: SEG[x.seg][1], Compras: x.compras, 'Total comprado': Math.round(x.total), 'Ticket promedio': Math.round(x.ticket), 'Última compra': x.ultima.toISOString().slice(0, 10), 'Días sin comprar': x.diasSinComprar, 'Producto favorito': x.favorito })), 'clientes');
    state._cl = c; state._seg = SEG;
    return header('Clientes', `${nf.format(c.list.length)} clientes identificados · al ${fdate(c.end)}`, `<button class="btn btn-sm" data-export>${icon('upload', 15)} Descargar Excel</button>`) +
      (c.sinCliente ? `<div class="banner info">${nf.format(c.sinCliente)} líneas de venta no tienen cliente y no se consideran en esta sección.</div>` : '') +
      `<div class="grid g4" style="margin-bottom:18px">
        <div class="card stat">${chip('users')}<div class="label">Clientes</div><div class="value">${nf.format(c.list.length)}</div><div class="hint">${pct(c.recurrentes)} volvió a comprar</div></div>
        <div class="card stat">${chip('money')}<div class="label">Ticket promedio por compra</div><div class="value">${money(c.total / c.list.reduce((a, x) => a + x.compras, 0))}</div><div class="hint">${nf.format(c.list.reduce((a, x) => a + x.compras, 0))} compras</div></div>
        <div class="card stat">${chip('trend')}<div class="label">Peso del 20% mejores clientes</div><div class="value">${pct(c.concentracion)}</div><div class="hint">de tus ventas con cliente</div></div>
        <div class="card stat">${chip('bot')}<div class="label">Para recontactar</div><div class="value">${nf.format(c.segmentos.riesgo)}</div><div class="hint">clientes frecuentes que dejaron de venir</div></div>
      </div>
      <div class="grid g4" style="margin-bottom:18px">${['frecuente', 'riesgo', 'nuevo', 'inactivo'].map((k) => `<button class="card seg-card" data-seg="${k}"><span class="tag ${SEG[k][0]}">${SEG[k][1]}</span><div class="value num" style="font-size:24px;font-weight:700;margin:8px 0 4px">${nf.format(c.segmentos[k])}</div><div class="faint small">${SEG[k][2]}</div></button>`).join('')}</div>
      <div class="card"><div class="toolbar"><div class="field"><label for="cSeg">Segmento</label><select id="cSeg"><option value="">Todos</option>${Object.entries(SEG).map(([k, v]) => `<option value="${k}">${v[1]}</option>`).join('')}</select></div>
        <div class="field" style="flex:1"><label for="cQ">Buscar</label><input id="cQ" placeholder="Nombre, RUT o correo"></div></div>
        <div class="table-wrap"><table><thead><tr><th>Cliente</th><th>Segmento</th><th class="r">Compras</th><th class="r">Total</th><th class="r">Ticket</th><th>Última compra</th><th>Favorito</th></tr></thead><tbody id="cBody"></tbody></table></div></div>`;
  },
  'clientes:after'() {
    if (!state._cl || !$('#cBody')) return;
    const draw = () => {
      const seg = $('#cSeg').value, q = $('#cQ').value.toLowerCase();
      const rows = state._cl.list.filter((x) => (!seg || x.seg === seg) && (!q || x.cliente.toLowerCase().includes(q))).slice(0, 300);
      $('#cBody').innerHTML = rows.length ? rows.map((x) => `<tr><td>${esc(x.cliente)}</td><td><span class="tag ${state._seg[x.seg][0]}">${state._seg[x.seg][1]}</span></td><td class="r">${nf.format(x.compras)}</td><td class="r">${money(x.total)}</td><td class="r">${money(x.ticket)}</td><td>${fdate(x.ultima)} <span class="faint small">· hace ${nf.format(x.diasSinComprar)} d</span></td><td>${esc(x.favorito)}</td></tr>`).join('') : '<tr><td colspan="7" class="muted" style="text-align:center;padding:24px">Sin clientes con estos filtros.</td></tr>';
    };
    $('#cSeg').onchange = draw; $('#cQ').oninput = draw;
    document.querySelectorAll('[data-seg]').forEach((b) => (b.onclick = () => { $('#cSeg').value = b.dataset.seg; draw(); $('#cSeg').scrollIntoView({ behavior: 'smooth', block: 'center' }); }));
    draw();
  },

  patrones() {
    const w = patronesSemana(state.sales);
    if (!w) return header('Días de venta', 'Cuándo vendes más') + emptyState('Faltan tus ventas', 'Sube tu planilla de ventas para ver tus mejores días y meses.');
    const s = summarize(state.sales, state.stock);
    const m = patronesMes(s.completeMonths);
    const dev = (x, media) => (media ? (x - media) / media : 0);
    const ins = [
      `Tu mejor día es el <b>${w.best.dia.toLowerCase()}</b>: vendes en promedio ${money(w.best.prom)}, ${pct(dev(w.best.prom, w.media))} sobre un día normal. Ten más stock exhibido y más personal ese día.`,
      `Tu día más flojo es el <b>${w.worst.dia.toLowerCase()}</b> (${money(w.worst.prom)}). Es buen día para promociones, liquidar stock sin rotación o hacer inventario.`,
    ];
    if (w.diasConVenta < w.diasTotales * 0.6) ins.push(`Hubo ventas en ${nf.format(w.diasConVenta)} de ${nf.format(w.diasTotales)} días. Si tu local abre todos los días, revisa si faltan ventas en la planilla.`);
    if (m) ins.push(`Tu mejor mes del año es <b>${m.best.mes.toLowerCase()}</b> (${pct(dev(m.best.prom, m.media))} sobre el promedio) y el más bajo es <b>${m.worst.mes.toLowerCase()}</b>. Compra stock para ${m.best.mes.toLowerCase()} con un mes de anticipación.`);
    state._pat = { w, m };
    return header('Días de venta', `Del ${fdate(s.from)} al ${fdate(s.to)} · promedio de cada día, incluidos los días sin ventas`) +
      `<div class="grid g3" style="margin-bottom:18px">
        <div class="card stat">${chip('trend')}<div class="label">Mejor día</div><div class="value">${w.best.dia}</div><div class="hint">${money(w.best.prom)} promedio</div></div>
        <div class="card stat">${chip('cal')}<div class="label">Día más flojo</div><div class="value">${w.worst.dia}</div><div class="hint">${money(w.worst.prom)} promedio</div></div>
        <div class="card stat">${chip('money')}<div class="label">Venta promedio diaria</div><div class="value">${money(w.media)}</div><div class="hint">${nf.format(w.diasConVenta)} días con ventas</div></div></div>
      <div class="grid g3"><div class="card span2"><h3>Venta promedio por día de la semana</h3><p class="card-sub">Pasa el cursor sobre cada barra para ver el detalle</p><div class="chart-box"><canvas id="cWeek"></canvas></div></div>
        <div class="card"><h3>Qué hacer con esto</h3><ul class="list">${ins.map((t) => `<li style="white-space:normal;display:block">${t}</li>`).join('')}</ul></div>
        ${m ? '<div class="card span2"><h3>Venta promedio por mes del año</h3><p class="card-sub">Estacionalidad de tu negocio</p><div class="chart-box"><canvas id="cYear"></canvas></div></div>' : '<div class="card span2"><h3>Estacionalidad</h3><p class="muted">Con 12 meses o más de ventas verás también tus mejores meses del año.</p></div>'}</div>`;
  },
  'patrones:after'() {
    if (!state._pat || !$('#cWeek')) return;
    const { w, m } = state._pat, o = baseOpts();
    const yMoney = { ...o.scales, y: { ...o.scales.y, ticks: { ...o.scales.y.ticks, callback: moneyTick } } };
    chart($('#cWeek'), { type: 'bar', data: { labels: w.dias.map((d) => d.dia), datasets: [{ label: 'Promedio', data: w.dias.map((d) => d.prom), backgroundColor: C.s1, borderRadius: 4, maxBarThickness: 46 }] },
      options: { ...o, scales: yMoney, plugins: { ...o.plugins, tooltip: { ...o.plugins.tooltip, callbacks: { label: (c) => ` Promedio: ${money(c.raw)}`, afterLabel: (c) => ` ${w.dias[c.dataIndex].n} ${w.dias[c.dataIndex].dia.toLowerCase()}s en el período` } } } } });
    if (m && $('#cYear')) chart($('#cYear'), { type: 'bar', data: { labels: m.meses.map((x) => x.mes.slice(0, 3)), datasets: [{ label: 'Promedio', data: m.meses.map((x) => x.prom), backgroundColor: C.s1, borderRadius: 4, maxBarThickness: 38 }] },
      options: { ...o, scales: yMoney, plugins: { ...o.plugins, tooltip: { ...o.plugins.tooltip, callbacks: { label: (c) => ` Promedio: ${money(c.raw)}` } } } } });
  },

  ordenes() {
    if (!state.stock.length || !state.sales.length) return header('Órdenes de compra', 'Pedidos listos para enviar a tus proveedores') + emptyState('Faltan ventas y stock', 'Las órdenes se arman solas desde "Compras del mes": necesitamos tus ventas y tu stock.');
    const p = purchasePlan(state.sales, state.stock, state.cfg);
    if (!state._ords || state._ordsKey !== state.meta.stock?.updatedAt + state.meta.ventas?.updatedAt) { state._ords = ordenesPorProveedor(p.rows); state._ordsKey = state.meta.stock?.updatedAt + state.meta.ventas?.updatedAt; }
    const ords = state._ords, ct = state.cfg.proveedores || {};
    const hist = [...state.ordenes].sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 30);
    return header('Órdenes de compra', `Para ${mLabel(p.nextMonth)} · según "Compras del mes". Ajusta las cantidades antes de enviar.`) +
      (ords.length ? ords.map((o, oi) => `<div class="card" style="margin-bottom:18px"><div class="card-head"><div><h3>${esc(o.proveedor)}</h3><p class="card-sub">${o.items.length} producto(s) · total estimado <b id="ot-${oi}">${money(o.total)}</b>${state.cfg.costosConIva ? '' : ' + IVA'}</p></div>
          <div class="contact"><input data-ct="${oi}" data-f="tel" placeholder="WhatsApp: 9 1234 5678" value="${esc(ct[o.proveedor]?.tel || '')}" aria-label="WhatsApp del proveedor"><input data-ct="${oi}" data-f="email" placeholder="correo@proveedor.cl" value="${esc(ct[o.proveedor]?.email || '')}" aria-label="Correo del proveedor"></div></div>
          <div class="table-wrap"><table><thead><tr><th>Producto</th><th class="r">Costo unit.</th><th class="r">Cantidad</th><th class="r">Subtotal</th></tr></thead><tbody>
          ${o.items.map((it, k) => `<tr><td>${it.urgente ? '<span class="tag crit">Urgente</span> ' : ''}${esc(it.producto)}<div class="faint small">${esc(it.sku)}</div></td><td class="r">${money(it.costo)}</td><td class="r"><input class="qty" type="number" min="0" step="1" value="${it.cantidad}" data-q="${oi}:${k}" aria-label="Cantidad"></td><td class="r" id="os-${oi}-${k}">${money(it.costo != null ? it.costo * it.cantidad : null)}</td></tr>`).join('')}
          </tbody></table></div>
          <div class="row-actions"><button class="btn btn-sm" data-copy="${oi}">Copiar pedido</button><a class="btn btn-sm" href="#" data-wa="${oi}" target="_blank" rel="noopener">WhatsApp ↗</a><a class="btn btn-sm" href="#" data-mail="${oi}">Correo ↗</a><button class="btn btn-sm" data-oxl="${oi}">Excel</button><button class="btn btn-primary btn-sm" data-sent="${oi}">Registrar como enviada</button></div></div>`).join('')
        : '<div class="card"><p class="muted" style="margin:0">Este mes no hay productos que comprar. 🎉</p></div>') +
      `<div class="card"><h3>Historial de órdenes</h3><p class="card-sub">Registra cuándo enviaste y recibiste cada pedido</p>
        ${hist.length ? `<div class="table-wrap"><table><thead><tr><th>Fecha</th><th>Proveedor</th><th class="r">Productos</th><th class="r">Total</th><th>Estado</th><th></th></tr></thead><tbody>${hist.map((h) => `<tr><td>${fdate(h.fecha)}</td><td>${esc(h.proveedor)}</td><td class="r">${h.items.length}</td><td class="r">${money(h.total)}</td><td>${h.recibida ? `<span class="tag good">Recibida ${fdate(h.recibida)}</span>` : '<span class="tag warn">Enviada</span>'}</td><td class="r">${h.recibida ? '' : `<button class="btn btn-sm" data-recv="${esc(h.id)}">Marcar recibida</button> `}<button class="btn btn-sm btn-ghost" data-odel="${esc(h.id)}" aria-label="Eliminar">✕</button></td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">Aún no registras órdenes.</p>'}
        <p class="faint small">Al recibir mercadería, sube tu planilla de stock actualizada para que las recomendaciones la consideren.</p></div>`;
  },
  'ordenes:after'() {
    const ords = state._ords || [];
    const negocio = bizName().replace(/^@/, '');
    const txt = (oi) => { const o = ords[oi]; return textoPedido({ negocio, proveedor: o.proveedor, items: o.items, money: o.total ? money(o.total) + (state.cfg.costosConIva ? '' : ' + IVA') : '' }); };
    const recompute = (oi) => { const o = ords[oi]; o.total = o.items.reduce((a, i) => a + (i.costo || 0) * i.cantidad, 0); $(`#ot-${oi}`).textContent = money(o.total); };
    document.querySelectorAll('[data-q]').forEach((inp) => (inp.oninput = () => {
      const [oi, k] = inp.dataset.q.split(':').map(Number); const it = ords[oi].items[k];
      it.cantidad = Math.max(0, Math.round(Number(inp.value) || 0)); $(`#os-${oi}-${k}`).textContent = money(it.costo != null ? it.costo * it.cantidad : null); recompute(oi);
    }));
    document.querySelectorAll('[data-ct]').forEach((inp) => (inp.onchange = async () => {
      const o = ords[Number(inp.dataset.ct)]; const all = { ...(state.cfg.proveedores || {}) };
      all[o.proveedor] = { ...(all[o.proveedor] || {}), [inp.dataset.f]: inp.value.trim() }; state.cfg.proveedores = all;
      await state.S.saveSettings(state.user.uid, state.cfg); toast('Contacto del proveedor guardado');
    }));
    document.querySelectorAll('[data-copy]').forEach((b) => (b.onclick = () => navigator.clipboard.writeText(txt(Number(b.dataset.copy))).then(() => toast('Pedido copiado: pégalo donde quieras'), () => toast('No se pudo copiar'))));
    document.querySelectorAll('[data-wa]').forEach((a) => (a.onclick = (e) => {
      const oi = Number(a.dataset.wa), tel = waPhone(state.cfg.proveedores?.[ords[oi].proveedor]?.tel);
      a.href = `https://wa.me/${tel || ''}?text=${encodeURIComponent(txt(oi))}`;
      if (!tel) toast('Sin número: WhatsApp te dejará elegir el contacto');
      log('orden', `Abrió WhatsApp con pedido para ${ords[oi].proveedor}`);
    }));
    document.querySelectorAll('[data-mail]').forEach((a) => (a.onclick = () => {
      const oi = Number(a.dataset.mail), mail = state.cfg.proveedores?.[ords[oi].proveedor]?.email || '';
      a.href = `mailto:${encodeURIComponent(mail)}?subject=${encodeURIComponent(`Pedido de ${negocio}`)}&body=${encodeURIComponent(txt(oi))}`;
    }));
    document.querySelectorAll('[data-oxl]').forEach((b) => (b.onclick = () => { const o = ords[Number(b.dataset.oxl)]; exportXlsx(o.items.filter((i) => i.cantidad > 0).map((i) => ({ SKU: i.sku, Producto: i.producto, Cantidad: i.cantidad, 'Costo unitario': i.costo, Subtotal: i.costo != null ? i.costo * i.cantidad : null })), `orden-${o.proveedor}`); }));
    const saveOrd = () => state.S.saveDataset(state.user.uid, 'ordenes', state.ordenes, { fileName: 'ordenes' });
    document.querySelectorAll('[data-sent]').forEach((b) => (b.onclick = async () => {
      const o = ords[Number(b.dataset.sent)]; const items = o.items.filter((i) => i.cantidad > 0);
      if (!items.length) return toast('La orden no tiene cantidades');
      state.ordenes.push({ id: Math.random().toString(36).slice(2, 10), fecha: new Date().toISOString(), proveedor: o.proveedor, items: items.map(({ sku, producto, cantidad, costo }) => ({ sku, producto, cantidad, costo })), total: o.total, recibida: null });
      await saveOrd(); log('orden', `Registró orden enviada a ${o.proveedor} por ${money(o.total)}`); toast('Orden registrada'); render('ordenes');
    }));
    document.querySelectorAll('[data-recv]').forEach((b) => (b.onclick = async () => { const h = state.ordenes.find((x) => x.id === b.dataset.recv); if (!h) return; h.recibida = new Date().toISOString(); await saveOrd(); log('orden', `Marcó recibida la orden de ${h.proveedor}`); render('ordenes'); }));
    document.querySelectorAll('[data-odel]').forEach((b) => (b.onclick = async () => { state.ordenes = state.ordenes.filter((x) => x.id !== b.dataset.odel); await saveOrd(); log('orden', 'Eliminó una orden del historial'); render('ordenes'); }));
  },

  pagos() {
    const r = resumenPagos(state.pagos);
    const provs = [...new Set(state.stock.map((x) => x.proveedor).filter(Boolean))];
    const hoy = new Date(); const iso = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`;
    const pagados = state.pagos.filter((p) => p.pagado).sort((a, b) => b.pagado.localeCompare(a.pagado)).slice(0, 20);
    const venceTag = (d) => (d < 0 ? `<span class="tag crit">Vencido hace ${-d} d</span>` : d === 0 ? '<span class="tag crit">Vence hoy</span>' : d <= 7 ? `<span class="tag warn">Vence en ${d} d</span>` : `<span class="tag C">En ${d} días</span>`);
    return header('Pagos a proveedores', 'Facturas por pagar y sus vencimientos') +
      `<div class="grid g3" style="margin-bottom:18px">
        <div class="card stat">${chip('wallet')}<div class="label">Total por pagar</div><div class="value">${money(r.total)}</div><div class="hint">${r.pend.length} factura(s)</div></div>
        <div class="card stat">${chip('cal')}<div class="label">Vencido</div><div class="value ${r.totalVencido ? 'delta-down' : ''}">${money(r.totalVencido)}</div><div class="hint">${r.vencidos.length} factura(s)</div></div>
        <div class="card stat">${chip('receipt')}<div class="label">Próximos 7 días</div><div class="value">${money(r.totalSemana)}</div><div class="hint">${r.semana.length} factura(s)</div></div></div>
      <div class="grid g3"><div class="card"><h3>Agregar factura</h3><form id="pyForm">
        <div class="field"><label for="pyP">Proveedor</label><input id="pyP" list="pyList" required maxlength="60" placeholder="Nombre del proveedor"><datalist id="pyList">${provs.map((p) => `<option value="${esc(p)}">`).join('')}</datalist></div>
        <div class="field"><label for="pyD">N° de factura o documento</label><input id="pyD" maxlength="30" placeholder="Ej: 10234"></div>
        <div class="field"><label for="pyM">Monto (CLP)</label><input id="pyM" type="number" min="1" step="1" required></div>
        <div class="field"><label for="pyV">Fecha de vencimiento</label><input id="pyV" type="date" value="${iso}" required></div>
        <button class="btn btn-primary btn-block" type="submit">Agregar</button></form></div>
        <div class="card span2"><h3>Por pagar</h3><p class="card-sub">Ordenadas por vencimiento. Los vencidos aparecen también en tus alertas.</p>
        ${r.pend.length ? `<div class="table-wrap"><table><thead><tr><th>Proveedor</th><th>Documento</th><th class="r">Monto</th><th>Vence</th><th></th></tr></thead><tbody>${r.pend.map((p) => `<tr><td>${esc(p.proveedor)}</td><td>${esc(p.doc || '—')}</td><td class="r">${money(p.monto)}</td><td>${fdate(p.vence + 'T00:00:00')} ${venceTag(p.dias)}</td><td class="r"><button class="btn btn-sm" data-pay="${esc(p.id)}">✓ Pagado</button> <button class="btn btn-sm btn-ghost" data-pdel="${esc(p.id)}" aria-label="Eliminar">✕</button></td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">No tienes facturas pendientes.</p>'}
        ${pagados.length ? `<details class="how"><summary>Pagadas recientemente (${pagados.length})</summary><ul class="list">${pagados.map((p) => `<li><span>${esc(p.proveedor)} · ${esc(p.doc || '')}</span><span class="muted">${money(p.monto)} · pagada ${fdate(p.pagado)}</span></li>`).join('')}</ul></details>` : ''}</div></div>`;
  },
  'pagos:after'() {
    const save = async (msg) => { await state.S.saveDataset(state.user.uid, 'pagos', state.pagos, { fileName: 'pagos' }); log('pagos', msg); render('pagos'); };
    $('#pyForm').onsubmit = async (e) => {
      e.preventDefault();
      const monto = Math.round(Number($('#pyM').value));
      if (!(monto > 0)) return toast('Ingresa un monto válido');
      const p = { id: Math.random().toString(36).slice(2, 10), proveedor: $('#pyP').value.trim(), doc: $('#pyD').value.trim(), monto, vence: $('#pyV').value, pagado: null };
      state.pagos.push(p); await save(`Agregó factura de ${p.proveedor} por ${money(monto)}, vence ${p.vence}`); toast('Factura agregada');
    };
    document.querySelectorAll('[data-pay]').forEach((b) => (b.onclick = async () => { const p = state.pagos.find((x) => x.id === b.dataset.pay); if (!p) return; p.pagado = new Date().toISOString(); await save(`Marcó pagada la factura ${p.doc || ''} de ${p.proveedor}`); toast('Marcada como pagada'); }));
    document.querySelectorAll('[data-pdel]').forEach((b) => (b.onclick = async () => { const p = state.pagos.find((x) => x.id === b.dataset.pdel); state.pagos = state.pagos.filter((x) => x !== p); await save(`Eliminó factura de ${p?.proveedor}`); }));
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
    const auto = !(Array.isArray(c.rubros) && c.rubros.length);
    const sel = new Set(selectedRubros());
    const b = brandOf();
    const tileBg = (k) => (k === 'foto' ? (state.brand.foto ? `background-image:url('${esc(state.brand.foto)}')` : '') : FONDOS[k].css ? `background:${FONDOS[k].css}` : '');
    return header('Ajustes', 'Tu marca, tu negocio y los parámetros de las recomendaciones') + `<div class="card" style="margin-bottom:18px"><h3>Personaliza tu marca</h3><p class="card-sub">Tu logo, color y fondo se aplican al instante y quedan guardados en tu cuenta.</p>
      <div class="grid g2">
        <div>
          <div class="field"><label for="bName">Nombre de tu negocio</label><input id="bName" maxlength="40" value="${esc(state.cfg.businessName || state.profile.business || '')}" placeholder="Ej: Electrónica Los Andes"></div>
          <div class="field"><label>Logo</label><div style="display:flex;gap:14px;align-items:center">
            <div class="logo-box">${state.brand.logo ? `<img src="${esc(state.brand.logo)}" alt="Tu logo">` : `<span class="faint small">Sin logo</span>`}</div>
            <div style="display:flex;flex-direction:column;gap:8px"><label class="btn btn-sm" style="margin:0">${icon('upload', 15)} Subir logo<input type="file" id="bLogo" accept="image/png,image/jpeg,image/webp,image/svg+xml" hidden></label>
            ${state.brand.logo ? '<button class="btn btn-sm btn-ghost" type="button" id="bLogoDel">Quitar logo</button>' : ''}<span class="faint small">PNG con fondo transparente se ve mejor.</span></div></div></div>
          <div class="field"><label>Color de tu marca</label><div class="swatches">${COLORES.map((c) => `<button type="button" class="swatch ${b.accent === c.hex || (!b.accent && c.hex === '#10b981') ? 'on' : ''}" data-color="${c.hex}" style="background:${c.hex}" title="${c.nombre}" aria-label="${c.nombre}"></button>`).join('')}
            <input type="color" class="swatch-custom" id="bColor" value="${validHex(b.accent) ? b.accent : '#10b981'}" title="Otro color" aria-label="Elegir otro color"></div></div>
        </div>
        <div>
          <div class="field"><label>Fondo del panel</label><div class="bg-tiles">${Object.keys(FONDOS).map((k) => `<button type="button" class="bg-tile ${b.fondo === k ? 'on' : ''}" data-fondo="${k}" style="${tileBg(k)}">${FONDOS[k].nombre}</button>`).join('')}
            <label class="bg-tile ${b.fondo === 'foto' ? 'on' : ''}" style="${tileBg('foto')};margin:0" title="Subir tu propia foto">${state.brand.foto ? 'Tu foto' : '+ Tu foto'}<input type="file" id="bFoto" accept="image/jpeg,image/png,image/webp" hidden></label></div>
            ${state.brand.foto ? '<button class="btn btn-sm btn-ghost" type="button" id="bFotoDel" style="margin-top:8px">Quitar foto</button>' : ''}</div>
          <div class="field"><label for="bDim">Oscurecer el fondo (para que se lea bien): <b id="bDimV">${Math.round(b.fondoOscuro * 100)}%</b></label><input id="bDim" type="range" min="0.3" max="0.9" step="0.05" value="${b.fondoOscuro}"></div>
          <p class="faint small" id="bMsg"></p>
        </div>
      </div></div>
      <form id="cfgForm"><div class="grid g2">
      <div class="card"><h3>Tu negocio</h3>
        <div class="field"><label>Rubros (para productos virales)</label><div class="checks">${state.rubros.map((r) => `<label class="chk"><input type="checkbox" name="rubro" value="${r.id}" ${sel.has(r.id) ? 'checked' : ''}> ${esc(r.nombre)}</label>`).join('')}</div>
          <div class="faint small" style="margin-top:6px">${auto ? 'Marcados automáticamente según tus productos. Al guardar quedan fijos.' : 'Elegidos por ti.'}</div></div>
        <div class="field"><label for="metaMensual">Meta de ventas mensual (CLP, como cobras)</label><input id="metaMensual" name="metaMensual" type="number" min="0" step="1000" value="${c.metaMensual || ''}" placeholder="0 = sin meta"></div>
        <div class="field"><label for="tipoEmpresa">Tipo de empresa</label><select id="tipoEmpresa" name="tipoEmpresa">${[['auto', `Detectar automáticamente (ahora: ${ctx().perfil.etiqueta})`], ['comercio', 'Comercio: vendo productos'], ['servicios', 'Servicios / B2B: facturo a empresas'], ['mixto', 'Mixto: productos y servicios']].map(([v, l]) => `<option value="${v}" ${(c.tipoEmpresa || 'auto') === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>
          <div class="faint small" style="margin-top:6px">Según el tipo, el menú muestra solo las secciones que te sirven.</div></div>
        <label class="chk"><input type="checkbox" name="verTodo" ${c.verTodo ? 'checked' : ''}> Mostrar todas las secciones en el menú</label>
        <div class="field"><label for="ppmTasa">Tasa de PPM (%) para estimar el F29</label><input id="ppmTasa" name="ppmTasa" type="text" inputmode="decimal" value="${c.ppmTasa ? String(c.ppmTasa).replace('.', ',') : ''}" placeholder="Ej: 0,25 — pregúntale a tu contador"></div>
        <label class="chk"><input type="checkbox" name="preciosConIva" ${c.preciosConIva ? 'checked' : ''}> Mis precios de venta incluyen IVA</label>
        <label class="chk"><input type="checkbox" name="costosConIva" ${c.costosConIva ? 'checked' : ''}> Mis costos en la planilla incluyen IVA</label>
      </div>
      <div class="card"><h3>Precios y comisiones</h3>
        <div class="field"><label for="margenObjetivo">Margen objetivo (% sobre precio sin IVA)</label><input id="margenObjetivo" name="margenObjetivo" type="number" min="0" max="90" value="${c.margenObjetivo}"></div>
        <div class="field"><label for="comisionTarjeta">Comisión tarjetas (%)</label><input id="comisionTarjeta" name="comisionTarjeta" type="number" min="0" max="20" step="0.01" value="${c.comisionTarjeta}"></div>
        <div class="field"><label for="comisionML">Comisión Mercado Libre (%)</label><input id="comisionML" name="comisionML" type="number" min="0" max="40" step="0.1" value="${c.comisionML}"></div>
        <div class="field"><label for="cargoFijoML">Cargo fijo Mercado Libre por unidad (CLP)</label><input id="cargoFijoML" name="cargoFijoML" type="number" min="0" step="1" value="${c.cargoFijoML}"></div>
      </div>
      <div class="card"><h3>Stock</h3>
        <div class="field"><label>Nivel de servicio (probabilidad de no quedarse sin stock)</label><select name="serviceLevel">${[0.8, 0.85, 0.9, 0.95, 0.975, 0.99].map((v) => opt(v, c.serviceLevel, pct(v))).join('')}</select></div>
        <div class="field"><label>Días sin ventas para "dejar de pedir"</label><input name="deadDays" type="number" min="15" max="720" value="${c.deadDays}"></div>
        <div class="field"><label>Meses de cobertura considerados sobre-stock</label><input name="maxCoverMonths" type="number" min="1" max="36" step="0.5" value="${c.maxCoverMonths}"></div>
        <div class="field"><label>Días de reposición a suponer si la planilla no los trae</label><input name="defaultLeadDays" type="number" min="1" max="180" value="${c.defaultLeadDays}"></div>
      </div></div>
      <button class="btn btn-primary" type="submit" style="margin-top:18px">Guardar ajustes</button></form>
      <div class="card" style="margin-top:18px;border-color:rgba(220,60,61,.35)"><h3>Tus datos</h3><p class="card-sub">Puedes descargar o borrar toda la información que cargaste. Ver la <a href="privacidad.html" target="_blank" rel="noopener">Política de privacidad</a>.</p>
        <div class="row-actions"><button class="btn btn-sm" id="expTodo">${icon('upload', 15)} Descargar mis datos (JSON)</button><button class="btn btn-sm btn-del" id="borrarTodo">${icon('trash', 14)} Borrar todos mis datos</button></div>
        <p class="faint small" style="margin:8px 0 0">Borrar elimina planillas, SII, gastos, pagos, cobros, órdenes, bóveda, logo, foto y ajustes. Tu cuenta sigue existiendo; para cerrarla escribe a soporte.</p></div>`;
  },
  'ajustes:after'() {
    const KINDS = ['ventas', 'stock', 'rcv', 'gastos', 'pagos', 'cobros', 'ordenes', 'boveda', 'logo', 'foto'];
    $('#expTodo').onclick = async () => {
      const out = { exportado: new Date().toISOString(), usuario: state.profile.username, ajustes: state.cfg };
      for (const k of KINDS.filter((x) => !['boveda', 'logo', 'foto'].includes(x))) out[k] = (await state.S.loadDataset(state.user.uid, k).catch(() => null))?.rows || [];
      await saveFile(`stockradar-mis-datos-${new Date().toISOString().slice(0, 10)}.json`, new Blob([JSON.stringify(out, null, 1)], { type: 'application/json' }));
      log('privacidad', 'Descargó una copia de todos sus datos');
    };
    $('#borrarTodo').onclick = async () => {
      const b = $('#borrarTodo');
      if (!b.dataset.ok) { b.dataset.ok = 1; b.innerHTML = '¿Seguro? Esto no se puede deshacer. Toca de nuevo'; b.classList.add('danger'); return; }
      for (const k of KINDS) await state.S.saveDataset(state.user.uid, k, [], { fileName: '' });
      bloquearBoveda();
      Object.assign(state, { sales: [], stock: [], rcv: [], gastos: [], pagos: [], cobros: [], ordenes: [], meta: {} });
      state.vault.bloque = null; state.brand = { logo: null, foto: null };
      state.cfg = { ...DEFAULTS, ...FIN_DEFAULTS };
      await state.S.saveSettings(state.user.uid, state.cfg);
      log('privacidad', 'Borró todos sus datos');
      renderBrand(); toast('Se borraron todos tus datos'); render('resumen');
    };
    let t = null;
    const persist = (msg) => { clearTimeout(t); t = setTimeout(async () => { await state.S.saveSettings(state.user.uid, state.cfg); log('marca', msg); }, 500); };
    const status = (m) => { $('#bMsg').textContent = m; };
    const setColor = (hex) => {
      state.cfg.accent = hex; renderBrand();
      document.querySelectorAll('[data-color]').forEach((x) => x.classList.toggle('on', x.dataset.color === hex));
      $('#bColor').value = hex; persist(`Cambió el color de marca a ${hex}`);
    };
    document.querySelectorAll('[data-color]').forEach((x) => (x.onclick = () => setColor(x.dataset.color)));
    $('#bColor').oninput = (e) => setColor(e.target.value);
    $('#bName').onchange = (e) => { state.cfg.businessName = e.target.value.trim().slice(0, 40); renderBrand(); persist(`Cambió el nombre del negocio a "${state.cfg.businessName}"`); toast('Nombre guardado'); };
    document.querySelectorAll('[data-fondo]').forEach((x) => (x.onclick = () => {
      state.cfg.fondo = x.dataset.fondo; renderBrand(); persist(`Cambió el fondo a ${FONDOS[x.dataset.fondo].nombre}`);
      document.querySelectorAll('.bg-tile').forEach((y) => y.classList.toggle('on', y === x));
    }));
    $('#bDim').oninput = (e) => { state.cfg.fondoOscuro = Number(e.target.value); $('#bDimV').textContent = `${Math.round(state.cfg.fondoOscuro * 100)}%`; renderBrand(); persist('Ajustó el oscurecimiento del fondo'); };
    const upload = async (kind, file) => {
      status('Procesando imagen…');
      try {
        const data = kind === 'logo'
          ? await compressImage(file, { max: 320, type: 'image/png', maxBytes: 250_000 })
          : await compressImage(file, { max: 1800, type: 'image/jpeg', quality: 0.8, maxBytes: 700_000 });
        await state.S.saveDataset(state.user.uid, kind, [{ data }], { fileName: file.name });
        state.brand[kind] = data;
        if (kind === 'foto') state.cfg.fondo = 'foto';
        await state.S.saveSettings(state.user.uid, state.cfg);
        log('marca', kind === 'logo' ? `Subió su logo (${file.name})` : `Subió foto de fondo (${file.name})`);
        renderBrand(); render('ajustes'); toast(kind === 'logo' ? 'Logo guardado' : 'Foto de fondo guardada');
      } catch (e) { status(e.message); }
    };
    $('#bLogo').onchange = (e) => e.target.files[0] && upload('logo', e.target.files[0]);
    $('#bFoto').onchange = (e) => e.target.files[0] && upload('foto', e.target.files[0]);
    const del = async (kind) => {
      await state.S.saveDataset(state.user.uid, kind, [], { fileName: '' });
      state.brand[kind] = null;
      if (kind === 'foto' && state.cfg.fondo === 'foto') state.cfg.fondo = 'ninguno';
      await state.S.saveSettings(state.user.uid, state.cfg);
      log('marca', kind === 'logo' ? 'Quitó su logo' : 'Quitó la foto de fondo');
      renderBrand(); render('ajustes');
    };
    if ($('#bLogoDel')) $('#bLogoDel').onclick = () => del('logo');
    if ($('#bFotoDel')) $('#bFotoDel').onclick = () => del('foto');
    $('#cfgForm').onsubmit = async (e) => {
      e.preventDefault();
      const f = e.target;
      for (const k of ['serviceLevel', 'deadDays', 'maxCoverMonths', 'defaultLeadDays', 'margenObjetivo', 'comisionTarjeta', 'comisionML', 'cargoFijoML', 'metaMensual']) state.cfg[k] = Number(f.elements[k].value || 0);
      state.cfg.preciosConIva = f.elements.preciosConIva.checked ? 1 : 0;
      state.cfg.tipoEmpresa = f.elements.tipoEmpresa.value;
      state.cfg.verTodo = f.elements.verTodo.checked ? 1 : 0;
      state.cfg.ppmTasa = Number(String(f.elements.ppmTasa.value || 0).replace(',', '.')) || 0;
      state.cfg.costosConIva = f.elements.costosConIva.checked ? 1 : 0;
      state.cfg.rubros = [...f.querySelectorAll('input[name=rubro]:checked')].map((x) => x.value);
      await state.S.saveSettings(state.user.uid, state.cfg);
      log('ajustes', `Ajustes guardados: meta ${money(state.cfg.metaMensual)}, margen objetivo ${state.cfg.margenObjetivo}%, rubros ${state.cfg.rubros.join(', ') || 'automáticos'}, servicio ${pct(state.cfg.serviceLevel)}`);
      toast('Ajustes guardados'); renderNav('ajustes');
    };
  },
};

// ---------------- carga de archivos ----------------
// Archivos leídos en esta sesión (para poder revisar las columnas después)
const lecturas = {};
async function handleFile(kind, file) {
  const st = $(`#st-${kind}`), errBox = $(`#err-${kind}`);
  st.innerHTML = '<span class="loader"></span> Leyendo archivo…'; errBox.innerHTML = '';
  try {
    if (file.size > 25 * 1024 * 1024) throw new Error('El archivo supera 25 MB.');
    const raw = await readFile(file);
    if (!raw.length) throw new Error('El archivo no tiene filas.');
    if (rcvKind(Object.keys(raw[0]), file.name)) { st.innerHTML = '<span class="faint">Es una planilla del SII: la cargo en la sección del SII…</span>'; return handleRcv([file]); }
    lecturas[kind] = { raw, name: file.name };
    // Si el usuario ya eligió columnas para un archivo con los mismos títulos, se reutilizan
    const guardado = state.cfg.mapeos?.[kind];
    const heads = Object.keys(raw[0]);
    const forced = guardado && Object.values(guardado).filter(Boolean).every((h) => heads.includes(h)) ? guardado : null;
    const v = validateRows(raw, kind, forced);
    if (v.missing.length || !v.ok.length) { st.innerHTML = '<span class="tag warn">Revisa las columnas</span> <span class="small">Dime qué columna es cada dato y listo.</span>'; mostrarMapeo(kind, v.map); return; }
    await terminarCarga(kind, file.name, v, !!forced);
  } catch (e) {
    st.innerHTML = '<span class="tag crit">✕ Error</span>';
    errBox.innerHTML = `<div class="banner" style="margin-top:12px">${esc(e.message)}</div>`;
  }
}

async function terminarCarga(kind, name, v, conMapeo) {
  let rows = v.ok;
  if (kind === 'stock') { // SKU duplicado: se suma el stock
    const m = new Map();
    for (const r of rows) { const p = m.get(r.sku); if (p) p.stock_actual += r.stock_actual; else m.set(r.sku, { ...r }); }
    rows = [...m.values()];
  }
  const meta = { fileName: name, errors: v.errors.length };
  await state.S.saveDataset(state.user.uid, kind, serialize(rows), meta);
  state[kind === 'ventas' ? 'sales' : 'stock'] = rows;
  state.meta[kind] = { ...meta, count: rows.length, updatedAt: new Date().toISOString() };
  state._ords = null;
  log('carga', `Cargó ${SCHEMAS[kind].label.toLowerCase()}: ${name} (${rows.length} filas válidas, ${v.errors.length} descartadas${conMapeo ? ', con columnas elegidas por el usuario' : ''})`);
  toast(`${SCHEMAS[kind].label}: ${nf.format(rows.length)} filas cargadas`);
  render('datos');
  const box = $(`#err-${kind}`);
  const cols = Object.entries(v.map).map(([f, h]) => `${SCHEMAS[kind].fields[f].label.split(' (')[0]} ← <b>${esc(h)}</b>`).join(' · ');
  box.innerHTML = `<p class="small muted" style="margin:10px 0 0">Columnas usadas: ${cols}. <a href="#" data-remap="${kind}">¿Alguna está mal? Revisar columnas</a></p>` +
    (v.errors.length ? `<div class="banner" style="margin-top:12px"><b>${v.errors.length} filas descartadas</b> (no se usan en los cálculos):<ul style="margin:6px 0 0;padding-left:18px">${v.errors.slice(0, 12).map((e) => `<li>Fila ${e.row}: ${esc(e.msg)}</li>`).join('')}${v.errors.length > 12 ? `<li>…y ${v.errors.length - 12} más</li>` : ''}</ul></div>` : '');
  box.querySelector('[data-remap]').onclick = (e) => { e.preventDefault(); mostrarMapeo(kind, v.map); };
}

// Pantalla para elegir qué columna del archivo corresponde a cada dato
function mostrarMapeo(kind, inicial = {}) {
  const lec = lecturas[kind]; if (!lec) return;
  const box = $(`#err-${kind}`), sc = SCHEMAS[kind];
  let raw = lec.raw;
  const filasTitulo = (raw.aoa || []).slice(0, 10);
  const draw = (map) => {
    const heads = Object.keys(raw[0] || {});
    const ejemplo = (h) => { const v = raw.find((r) => String(r[h] ?? '').trim() !== '')?.[h]; return v instanceof Date ? v.toLocaleDateString('es-CL') : String(v ?? '').slice(0, 24); };
    const v = validateRows(raw, kind, map);
    const faltan = v.missing.map((f) => sc.fields[f].label.split(' (')[0].toLowerCase());
    const prev = v.ok.slice(0, 4);
    const camposPrev = Object.keys(sc.fields).filter((f) => f !== 'total' && prev.some((r) => r[f] != null && r[f] !== ''));
    const fmtv = (x) => (x instanceof Date ? x.toLocaleDateString('es-CL') : typeof x === 'number' ? nf1.format(x) : esc(x));
    box.innerHTML = `<div class="mapeo"><h4 style="margin:0 0 4px">¿Qué columna es cada dato?</h4><p class="small muted" style="margin:0 0 12px">Archivo: ${esc(lec.name)} · ${nf.format(raw.length)} filas. Elige la columna de tu archivo para cada dato; los marcados con * son necesarios${kind === 'ventas' ? ', además del precio unitario o el total de la línea' : ', además del código o el nombre del producto'}.</p>
      ${filasTitulo.length > 1 ? `<div class="field" style="max-width:360px"><label for="mpHead">Fila donde están los títulos</label><select id="mpHead">${filasTitulo.map((r, i) => `<option value="${i}" ${i === (raw.headerRow || 0) ? 'selected' : ''}>Fila ${i + 1}: ${esc(r.filter((c) => String(c ?? '').trim()).slice(0, 4).join(' · ').slice(0, 60))}</option>`).join('')}</select></div>` : ''}
      <div class="map-grid">${Object.entries(sc.fields).map(([f, d]) => {
        const nec = kind === 'ventas' ? ['fecha', 'producto', 'cantidad'].includes(f) : f === 'stock_actual';
        return `<label class="map-row"><span>${esc(d.label)}${nec ? ' *' : ''}</span><select data-campo="${f}"><option value="">— No tengo esta columna —</option>${heads.map((h) => `<option value="${esc(h)}" ${map[f] === h ? 'selected' : ''}>${esc(h)}${ejemplo(h) ? ` (ej: ${esc(ejemplo(h))})` : ''}</option>`).join('')}</select></label>`;
      }).join('')}</div>
      ${faltan.length ? `<div class="banner" style="margin-top:12px">Falta elegir: <b>${esc(faltan.join(', '))}</b>.</div>`
        : `<div class="banner ${v.errors.length > v.ok.length ? '' : 'ok'}" style="margin-top:12px">${nf.format(v.ok.length)} filas válidas${v.errors.length ? ` · ${nf.format(v.errors.length)} con errores (por ejemplo, fila ${v.errors[0].row}: ${esc(v.errors[0].msg)})` : ''}.</div>
        ${prev.length ? `<div class="table-wrap" style="margin-top:10px"><table><thead><tr>${camposPrev.map((f) => `<th>${esc(sc.fields[f].label.split(' (')[0])}</th>`).join('')}</tr></thead><tbody>${prev.map((r) => `<tr>${camposPrev.map((f) => `<td>${fmtv(r[f])}</td>`).join('')}</tr>`).join('')}</tbody></table></div><p class="faint small">Así leeré tus datos. Revisa que fechas, cantidades y precios se vean bien.</p>` : ''}`}
      <div class="row-actions" style="align-items:center"><button class="btn btn-primary btn-sm" id="mpOk" ${faltan.length || !v.ok.length ? 'disabled' : ''}>Usar estas columnas</button><label class="chk" style="margin:0"><input type="checkbox" id="mpSave" checked> Recordar para mis próximos archivos</label><button class="btn btn-sm btn-ghost" id="mpCancel">Cancelar</button></div></div>`;
    box.querySelectorAll('[data-campo]').forEach((sel) => (sel.onchange = () => { const m = { ...map }; if (sel.value) m[sel.dataset.campo] = sel.value; else delete m[sel.dataset.campo]; draw(m); }));
    if ($('#mpHead')) $('#mpHead').onchange = (e) => { raw = aoaToRows(raw.aoa, Number(e.target.value)); lecturas[kind].raw = raw; draw(mapHeaders(Object.keys(raw[0] || {}), sc).map); };
    $('#mpCancel').onclick = () => render('datos');
    $('#mpOk').onclick = async () => {
      if ($('#mpSave').checked) { state.cfg.mapeos = { ...(state.cfg.mapeos || {}), [kind]: map }; await state.S.saveSettings(state.user.uid, state.cfg); }
      await terminarCarga(kind, lec.name, validateRows(raw, kind, map), true);
    };
  };
  draw(inicial);
  box.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

async function handleRcv(files) {
  const st = $('#st-rcv'), errBox = $('#err-rcv');
  if (st) st.innerHTML = '<span class="loader"></span> Leyendo planillas del SII…';
  if (errBox) errBox.innerHTML = '';
  const nuevos = [], errores = [], leidos = [];
  for (const f of files) {
    try {
      if (f.size > 25 * 1024 * 1024) throw new Error('supera 25 MB');
      const r = parseRCV(await readFile(f), f.name);
      if (!r.lado) throw new Error(r.errors[0]);
      nuevos.push(...r.docs); leidos.push(`${f.name} (${r.lado === 'venta' ? 'ventas' : 'compras'}, ${r.docs.length} doc.)`);
      errores.push(...r.errors.map((e) => `${f.name}: ${e}`));
    } catch (e) { errores.push(`${f.name}: ${e.message}`); }
  }
  if (nuevos.length) {
    state.rcv = mergeDocs(state.rcv, nuevos);
    const periodos = [...new Set(state.rcv.map((d) => d.periodo))].sort();
    state.meta.rcv = { fileName: leidos.map((x) => x.split(' (')[0]).join(', '), count: state.rcv.length, periodos, updatedAt: new Date().toISOString() };
    await state.S.saveDataset(state.user.uid, 'rcv', state.rcv, { fileName: state.meta.rcv.fileName, periodos });
    log('sii', `Cargó planillas del SII: ${leidos.join('; ')}`);
    toast(`SII: ${nf.format(nuevos.length)} documentos cargados`);
  }
  render('datos');
  if ($('#err-rcv')) $('#err-rcv').innerHTML = (leidos.length ? `<div class="banner ok" style="margin-top:12px">Leí: ${esc(leidos.join(' · '))}. <a href="#" data-go="sii">Ver análisis del SII →</a></div>` : '') + (errores.length ? `<div class="banner" style="margin-top:12px">${errores.slice(0, 8).map(esc).join('<br>')}</div>` : '');
}

// ---------------- navegación ----------------
function renderNav(active) {
  const k = ctx();
  const crit = k.alerts.filter((a) => a.level === 'crit').length + k.sug.filter((a) => a.level === 'crit').length;
  const c = datosCargados();
  const btn = (n, locked) => `<button class="navbtn ${n.id === active ? 'active' : ''} ${locked ? 'locked' : ''}" data-go="${n.id}" ${locked ? `title="Se activa al subir ${esc(faltaDe(n, c))}"` : ''}>${icon(n.icon)}${n.label}${locked ? '<span class="lock" aria-label="Por activar">🔒</span>' : ''}${n.id === 'resumen' && crit ? `<span class="badge" title="Alertas urgentes">${crit}</span>` : ''}</button>`;
  const html = [], bloq = [];
  let sep = null;
  for (const n of NAV) {
    if (n.sep) { sep = n.sep; continue; }
    const e = estadoSeccion(n, k, c);
    if (e === 'bloq') bloq.push(n);
    if (e !== 'ok') continue;
    if (sep) { html.push(`<div class="nav-sep">${sep}</div>`); sep = null; }
    html.push(btn(n, false));
  }
  // Lo que falta por cargar no se muestra; solo con "Mostrar todas las secciones" aparece como "Por activar"
  if (bloq.length && state.cfg.verTodo) html.push(`<div class="nav-sep">Por activar</div>${bloq.map((n) => btn(n, true)).join('')}`);
  $('#nav').innerHTML = html.join('');
}
function render(view) {
  if (!VIEWS[view]) view = 'resumen';
  destroyCharts(); state._export = null;
  renderNav(view);
  const n = NAV.find((x) => x.id === view), e = n ? estadoSeccion(n) : 'ok';
  if (e !== 'ok') {
    $('#main').innerHTML = header(n.label, e === 'oculta' ? 'No aplica a tu tipo de empresa' : 'Función por activar') +
      `<div class="card empty"><div class="ico">${icon(n.icon, 26)}</div>${e === 'oculta'
        ? `<h3>Esta sección es para empresas que venden productos</h3><p class="muted" style="max-width:520px;margin:6px auto 18px">Tu empresa está marcada como <b>servicios</b>, así que la ocultamos para simplificar tu menú. Si también vendes productos, sube tu planilla de ventas o stock, o cambia el tipo de empresa en Ajustes.</p><button class="btn btn-primary" data-go="datos">Cargar planillas</button> <button class="btn" data-go="ajustes">Ir a Ajustes</button>`
        : `<h3>Se activa cuando subas ${esc(faltaDe(n))}</h3><p class="muted" style="max-width:520px;margin:6px auto 18px">No necesitas cargar todo: el menú muestra solo lo que funciona con lo que ya subiste. Si esta función no aplica a tu negocio, simplemente ignórala.</p><button class="btn btn-primary" data-go="datos">Cargar planillas</button>`}</div>`;
  } else {
    $('#main').innerHTML = VIEWS[view]();
    if (VIEWS[`${view}:after`]) VIEWS[`${view}:after`]();
  }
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
const DEMO = new URLSearchParams(location.search).get('demo');
(async function init() {
  state.S = DEMO ? demoStore(DEMO === 'servicios' ? 'servicios' : 'comercio') : await store();
  $('#logout').onclick = async () => { bloquearBoveda(); await state.S.signOut(); location.href = 'index.html'; };
  if (DEMO) {
    $('#logout').textContent = 'Salir de la demo';
    const otro = state.S.tipo === 'servicios' ? 'comercio' : 'servicios';
    document.body.insertAdjacentHTML('beforeend', `<div class="demo-bar" role="status"><span class="tag warn">DEMO</span> <span>Empresa de ejemplo con <b>datos ficticios</b>. Nada se guarda.</span> <a href="app.html?demo=${otro}${location.hash}">Ver demo de ${otro}</a> <a class="btn btn-primary btn-sm" href="index.html">Crear mi cuenta gratis</a></div>`);
  }
  window.addEventListener('pagehide', bloquearBoveda);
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
    $('#modeTag').textContent = state.S.mode === 'demo' ? 'Empresa de ejemplo · datos ficticios' : state.S.mode === 'local' ? 'Modo local · datos solo en este navegador' : 'Sincronizado en la nube';
    const [v, s, g, lg, ft, py, od, rc, bv, cb] = await Promise.all(['ventas', 'stock', 'gastos', 'logo', 'foto', 'pagos', 'ordenes', 'rcv', 'boveda', 'cobros'].map((k) => state.S.loadDataset(u.uid, k).catch(() => null)));
    state.vault.bloque = bv?.rows?.[0] || null;
    state.cobros = cb?.rows || [];
    if (rc?.rows?.length) { state.rcv = rc.rows; state.meta.rcv = { ...rc.meta, count: rc.rows.length, periodos: [...new Set(rc.rows.map((d) => d.periodo))].sort() }; }
    if (g) state.gastos = g.rows;
    if (py) state.pagos = py.rows;
    if (od) state.ordenes = od.rows;
    state.brand.logo = lg?.rows?.[0]?.data || null;
    state.brand.foto = ft?.rows?.[0]?.data || null;
    renderBrand();
    if (v?.rows?.length) { state.sales = deserialize(v.rows).filter((r) => r.fecha); state.meta.ventas = v.meta; }
    if (s?.rows?.length) { state.stock = s.rows; state.meta.stock = s.meta; }
    const getJson = (f) => fetch(f, { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    [state.trends, state.viral, state.rubros] = await Promise.all([getJson('data/trends.json'), getJson('data/viral.json'), getJson('data/rubros.json')]);
    state.rubros = state.rubros || [];
    $('#pageLoader').remove();
    render(location.hash.slice(1) || 'resumen');
  });
})();
