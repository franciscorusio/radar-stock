// =============================================================
// StockRadar · Flujo de caja y cuentas por cobrar
// Quién te debe, a quién le debes y cuánta plata tendrás día a día
// los próximos 90 días. Funciones puras (sin acceso a la página).
// =============================================================
const DAY = 864e5;
const NC = new Set([60, 61, 112]);
const BOLETAS = new Set([35, 38, 39, 41, 48]);
export const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const atMidnight = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const parseYmd = (s) => { const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d); };
export const docKey = (d) => `${d.tipo}|${d.folio}|${d.rut}`;

// ---------- Cuentas por cobrar ----------
// docs: documentos de venta del RCV (js/sii.js). cobros: [{key, pagado, abonos:[{monto, fecha}]}] y cuentas manuales [{id, manual:true, cliente, doc, monto, vence}]
// Las boletas se consideran cobradas al momento. Las notas de crédito rebajan la factura a la que hacen referencia.
export function cuentasPorCobrar(docs, cobros = [], { plazo = 30, hoy = new Date(), plazosCliente = {} } = {}) {
  const h = atMidnight(hoy);
  const estado = new Map(cobros.filter((c) => c.key).map((c) => [c.key, c]));
  const ventas = docs.filter((d) => d.lado === 'venta');
  const ncPorFolio = new Map();
  for (const d of ventas.filter((x) => NC.has(x.tipo) && x.ref)) {
    const k = `${d.ref.tipo}|${d.ref.folio}|${d.rut}`;
    ncPorFolio.set(k, (ncPorFolio.get(k) || 0) + Math.abs(d.total));
  }
  const items = [];
  for (const d of ventas) {
    if (NC.has(d.tipo) || BOLETAS.has(d.tipo) || d.total <= 0) continue;
    const key = docKey(d), st = estado.get(key) || {};
    const nc = ncPorFolio.get(key) || 0;
    const abonado = (st.abonos || []).reduce((a, x) => a + Number(x.monto || 0), 0);
    const saldo = st.pagado ? 0 : Math.max(0, d.total - nc - abonado);
    const dias = plazosCliente[d.rut] ?? plazo;
    const vence = new Date(parseYmd(d.fecha).getTime() + dias * DAY);
    items.push({ key, origen: 'sii', cliente: d.razon, rut: d.rut, doc: `${d.nombreTipo} ${d.folio}`, folio: d.folio, fecha: d.fecha, vence: ymd(vence), total: d.total, nc, abonado, saldo, pagado: st.pagado || null, anulada: nc >= d.total, diasAtraso: Math.round((h - vence) / DAY), reclamo: d.reclamo || null });
  }
  for (const m of cobros.filter((c) => c.manual)) {
    const abonado = (m.abonos || []).reduce((a, x) => a + Number(x.monto || 0), 0);
    const saldo = m.pagado ? 0 : Math.max(0, Number(m.monto) - abonado);
    items.push({ key: m.id, origen: 'manual', cliente: m.cliente, rut: '', doc: m.doc || 'Por cobrar', folio: m.doc || '', fecha: m.fecha || m.vence, vence: m.vence, total: Number(m.monto), nc: 0, abonado, saldo, pagado: m.pagado || null, anulada: false, diasAtraso: Math.round((h - parseYmd(m.vence)) / DAY) });
  }
  return items.sort((a, b) => (b.saldo > 0) - (a.saldo > 0) || b.diasAtraso - a.diasAtraso);
}

// Antigüedad de la deuda pendiente
export function antiguedad(items) {
  const b = { alDia: 0, d30: 0, d60: 0, mas60: 0 };
  for (const i of items.filter((x) => x.saldo > 0)) {
    if (i.diasAtraso <= 0) b.alDia += i.saldo; else if (i.diasAtraso <= 30) b.d30 += i.saldo; else if (i.diasAtraso <= 60) b.d60 += i.saldo; else b.mas60 += i.saldo;
  }
  return { ...b, total: b.alDia + b.d30 + b.d60 + b.mas60, vencido: b.d30 + b.d60 + b.mas60 };
}

// Texto para recordar un cobro por WhatsApp o correo
export function textoCobro({ negocio, item, money }) {
  const atraso = item.diasAtraso > 0 ? `venció hace ${item.diasAtraso} días` : `vence el ${parseYmd(item.vence).toLocaleDateString('es-CL')}`;
  return `Hola ${item.cliente}, le escribo de ${negocio}.\nLe recuerdo que la ${item.doc} por ${money(item.saldo)} ${atraso}.\n¿Me podría confirmar la fecha de pago? Muchas gracias.`;
}

// ---------- Proyección de caja ----------
// Eventos de los próximos `dias` días a partir de hoy. Lo vencido se pone hoy (supuesto: se cobra/paga ya).
//   cobrar: items de cuentasPorCobrar · pagar: pendientes de resumenPagos (js/ops.js)
//   gastos: [{nombre, monto, tipo:'mensual'|'unico', desde, hasta, mes}] · diaGastos: día del mes en que se pagan
//   ivas: [{fecha:Date, monto, etiqueta}] · ventaDiaria: entrada estimada por día (0 = no se incluye)
export function proyeccion({ saldo = 0, hoy = new Date(), dias = 90, cobrar = [], pagar = [], gastos = [], diaGastos = 5, ivas = [], ventaDiaria = 0 }) {
  const h = atMidnight(hoy), fin = new Date(h.getTime() + (dias - 1) * DAY);
  const ev = new Map();
  const add = (fecha, monto, texto, tipo) => {
    let f = atMidnight(fecha); if (f < h) f = h; if (f > fin) return;
    const k = ymd(f); if (!ev.has(k)) ev.set(k, []); ev.get(k).push({ monto, texto, tipo });
  };
  for (const c of cobrar.filter((x) => x.saldo > 0)) add(parseYmd(c.vence), c.saldo, `Cobro ${c.cliente} (${c.doc})`, 'cobro');
  for (const p of pagar) add(parseYmd(p.vence), -Number(p.monto || 0), `Pago ${p.proveedor}${p.doc ? ` (${p.doc})` : ''}`, 'pago');
  for (const i of ivas) add(i.fecha, -i.monto, i.etiqueta, 'iva');
  for (let m = 0; m <= Math.ceil(dias / 28); m++) {
    const f = new Date(h.getFullYear(), h.getMonth() + m, Math.min(diaGastos, 28));
    const mk = `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}`;
    for (const g of gastos) {
      const vigente = g.tipo === 'mensual' ? (!g.desde || g.desde <= mk) && (!g.hasta || g.hasta >= mk) : g.mes === mk;
      if (vigente && f >= h) add(f, -Number(g.monto || 0), `Gasto: ${g.nombre}`, 'gasto');
    }
  }
  const out = [];
  let s = saldo, min = { saldo: saldo, fecha: ymd(h) };
  for (let i = 0; i < dias; i++) {
    const f = new Date(h.getFullYear(), h.getMonth(), h.getDate() + i), k = ymd(f);
    const e = [...(ev.get(k) || [])];
    if (ventaDiaria > 0) e.push({ monto: ventaDiaria, texto: 'Ventas estimadas del día', tipo: 'venta' });
    const entradas = e.filter((x) => x.monto > 0).reduce((a, x) => a + x.monto, 0);
    const salidas = -e.filter((x) => x.monto < 0).reduce((a, x) => a + x.monto, 0);
    s += entradas - salidas;
    out.push({ fecha: k, entradas, salidas, saldo: s, eventos: e });
    if (s < min.saldo) min = { saldo: s, fecha: k };
  }
  const semanas = [];
  for (let i = 0; i < out.length; i += 7) {
    const w = out.slice(i, i + 7);
    semanas.push({ desde: w[0].fecha, hasta: w[w.length - 1].fecha, entradas: w.reduce((a, d) => a + d.entradas, 0), salidas: w.reduce((a, d) => a + d.salidas, 0), saldo: w[w.length - 1].saldo });
  }
  const primerNegativo = out.find((d) => d.saldo < 0) || null;
  const total = (t) => out.reduce((a, d) => a + d.eventos.filter((x) => x.tipo === t).reduce((b, x) => b + Math.abs(x.monto), 0), 0);
  return { dias: out, semanas, minimo: min, primerNegativo, final: s, totales: { cobros: total('cobro'), pagos: total('pago'), iva: total('iva'), gastos: total('gasto'), ventas: total('venta') } };
}
