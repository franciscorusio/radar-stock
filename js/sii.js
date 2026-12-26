// =============================================================
// StockRadar · Registro de Compras y Ventas (RCV) del SII
// Lee las planillas que se descargan desde sii.cl, calcula IVA,
// clientes y proveedores, detecta el tipo de empresa y sugiere qué
// revisar. Funciones puras.
// =============================================================
import { parseNum, parseDate } from './data.js?v=202612260151';

export const TIPO_DOC = {
  29: 'Factura de inicio', 30: 'Factura', 32: 'Factura exenta', 33: 'Factura electrónica', 34: 'Factura exenta electrónica',
  35: 'Boleta', 38: 'Boleta exenta', 39: 'Boleta electrónica', 41: 'Boleta exenta electrónica', 43: 'Liquidación factura',
  45: 'Factura de compra', 46: 'Factura de compra electrónica', 48: 'Comprobante de pago electrónico', 55: 'Nota de débito',
  56: 'Nota de débito electrónica', 60: 'Nota de crédito', 61: 'Nota de crédito electrónica', 110: 'Factura de exportación',
  111: 'Nota de débito de exportación', 112: 'Nota de crédito de exportación', 914: 'Declaración de ingreso (importación)',
};
const NC = new Set([60, 61, 112]);
const BOLETAS = new Set([35, 38, 39, 41, 48]);
const n = (s) => String(s ?? '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// ¿Es una planilla RCV? Devuelve 'venta', 'compra' o null.
export function rcvKind(headers, fileName = '') {
  const h = new Set(headers.map(n));
  if (!h.has('tipo doc') || !h.has('folio') || !h.has('monto total')) return null;
  if (h.has('rut cliente') || /rcv_venta/i.test(fileName)) return 'venta';
  if (h.has('rut proveedor') || /rcv_compra/i.test(fileName)) return 'compra';
  return null;
}

// Convierte las filas de la planilla en documentos normalizados (montos con signo: las notas de crédito restan)
export function parseRCV(rows, fileName = '') {
  if (!rows.length) return { lado: null, docs: [], errors: ['El archivo está vacío.'] };
  const headers = Object.keys(rows[0]);
  const lado = rcvKind(headers, fileName);
  if (!lado) return { lado: null, docs: [], errors: ['No parece una planilla del Registro de Compras y Ventas del SII.'] };
  const col = Object.fromEntries(headers.map((x) => [n(x), x]));
  const get = (r, name) => r[col[name]];
  const num = (r, name) => parseNum(get(r, name)) ?? 0;
  const per = (fileName.match(/_(20\d{2})(0[1-9]|1[0-2])\b/) || []).slice(1).join('');
  const docs = [], errors = [];
  rows.forEach((r, i) => {
    if (Object.values(r).every((v) => String(v ?? '').trim() === '')) return;
    const tipo = Number(get(r, 'tipo doc'));
    const fecha = parseDate(get(r, 'fecha docto'));
    if (!tipo || !fecha) { errors.push(`Fila ${i + 2}: falta tipo de documento o fecha`); return; }
    const sg = NC.has(tipo) ? -1 : 1;
    const d = {
      lado, tipo, nombreTipo: TIPO_DOC[tipo] || `Documento ${tipo}`, folio: String(get(r, 'folio') ?? '').trim(),
      rut: String(get(r, lado === 'venta' ? 'rut cliente' : 'rut proveedor') ?? '').trim(),
      razon: String(get(r, 'razon social') ?? '').trim() || '(sin nombre)',
      fecha: ymd(fecha), periodo: per || `${fecha.getFullYear()}${String(fecha.getMonth() + 1).padStart(2, '0')}`,
      exento: sg * num(r, 'monto exento'), neto: sg * num(r, 'monto neto'), total: sg * num(r, 'monto total'),
    };
    if (lado === 'venta') {
      d.iva = sg * num(r, 'monto iva');
      d.ivaRetenidoCliente = sg * (num(r, 'iva retenido total') + num(r, 'iva retenido parcial'));
      const rec = String(get(r, 'fecha reclamo') ?? '').trim();
      if (rec) d.reclamo = rec.slice(0, 10);
    } else {
      d.iva = sg * num(r, 'monto iva recuperable');
      d.ivaNoRec = sg * num(r, 'monto iva no recuperable');
      // Retenciones de IVA que hace el comprador (p. ej. facturas de compra, cambio de sujeto): se declaran y pagan en el F29
      const codOtro = String(get(r, 'codigo otro impuesto') ?? '').trim();
      // Código 15 = IVA retenido total. Otros códigos (impuestos específicos, adicionales) se informan aparte.
      d.retencion = [45, 46].includes(tipo) || codOtro === '15' ? sg * num(r, 'valor otro impuesto') : 0;
      d.otroImpuesto = sg * num(r, 'valor otro impuesto') - d.retencion;
    }
    const rt = Number(get(r, 'tipo docto referencia')), rf = String(get(r, 'folio docto referencia') ?? '').trim();
    if (rt && rf) d.ref = { tipo: rt, folio: rf };
    docs.push(d);
  });
  return { lado, docs, errors, periodo: per || null };
}

// Une documentos nuevos con los existentes (sin duplicar: mismo lado, tipo, folio y RUT)
export function mergeDocs(prev, nuevos) {
  const key = (d) => `${d.lado}|${d.tipo}|${d.folio}|${d.rut}`;
  const m = new Map(prev.map((d) => [key(d), d]));
  for (const d of nuevos) m.set(key(d), d);
  return [...m.values()];
}

const sum = (a, f) => a.reduce((s, x) => s + (f(x) || 0), 0);
const fmtPer = (p) => `${['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'][Number(p.slice(4)) - 1]} ${p.slice(0, 4)}`;
export const periodoLabel = fmtPer;

// Resumen por período tributario
export function resumenRCV(docs) {
  if (!docs.length) return null;
  const periodos = [...new Set(docs.map((d) => d.periodo))].sort();
  const porPeriodo = periodos.map((p) => {
    const v = docs.filter((d) => d.periodo === p && d.lado === 'venta');
    const c = docs.filter((d) => d.periodo === p && d.lado === 'compra');
    const ventasNetas = sum(v, (d) => d.neto + d.exento);
    const facturadoBruto = sum(v.filter((d) => !NC.has(d.tipo)), (d) => d.neto + d.exento);
    const anulado = -sum(v.filter((d) => NC.has(d.tipo)), (d) => d.neto + d.exento);
    const debito = sum(v, (d) => d.iva), retenidoCli = sum(v, (d) => d.ivaRetenidoCliente);
    const credito = sum(c, (d) => d.iva), retenciones = sum(c, (d) => d.retencion);
    const saldo = debito - retenidoCli - credito;
    return {
      periodo: p, ventas: v, compras: c, ventasNetas, ventasAfectas: sum(v, (d) => d.neto), ventasExentas: sum(v, (d) => d.exento), facturadoBruto, anulado,
      comprasNetas: sum(c, (d) => d.neto + d.exento), ivaNoRec: sum(c, (d) => d.ivaNoRec), otrosImpuestos: sum(c, (d) => d.otroImpuesto),
      debito, retenidoCli, credito, retenciones,
      ivaPagar: Math.max(0, saldo) + retenciones, remanente: Math.max(0, -saldo),
      boletas: sum(v.filter((d) => BOLETAS.has(d.tipo)), (d) => d.total), nDocs: v.length + c.length,
      // Documentos reclamados por el cliente (no notas de crédito), indicando si ya se anularon con una NC que los referencia
      reclamos: v.filter((d) => d.reclamo && !NC.has(d.tipo)).map((d) => ({ ...d, anuladaPor: v.find((x) => NC.has(x.tipo) && x.ref && String(x.ref.folio) === d.folio && x.ref.tipo === d.tipo)?.folio || null })),
    };
  });
  const rank = (lado) => {
    const m = new Map();
    for (const d of docs.filter((x) => x.lado === lado)) {
      const k = d.rut || d.razon;
      const x = m.get(k) || { rut: d.rut, razon: d.razon, neto: 0, docs: 0, ultima: d.fecha };
      x.neto += d.neto + d.exento; x.docs++; if (d.fecha > x.ultima) x.ultima = d.fecha;
      m.set(k, x);
    }
    const list = [...m.values()].sort((a, b) => b.neto - a.neto);
    const tot = sum(list, (x) => Math.max(0, x.neto));
    return list.map((x) => ({ ...x, share: tot > 0 ? Math.max(0, x.neto) / tot : 0 }));
  };
  return { periodos, porPeriodo, ultimo: porPeriodo[porPeriodo.length - 1], clientes: rank('venta'), proveedores: rank('compra') };
}

// Vencimiento del F29: día 20 del mes siguiente al período (declarantes con factura electrónica).
// Si cae en fin de semana o feriado se corre al día hábil siguiente (aquí solo se corre por fin de semana).
export function venceF29(periodo) {
  const y = Number(periodo.slice(0, 4)), m = Number(periodo.slice(4));
  const d = new Date(y, m, 20);
  while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1);
  return d;
}

// Tipo de empresa según los datos cargados (o lo que eligió el usuario en Ajustes)
export function perfilEmpresa({ elegido = 'auto', haySalesProductos, hayStock, rcv }) {
  const ult = rcv?.ultimo;
  const ventasTot = rcv ? sum(rcv.porPeriodo, (p) => sum(p.ventas, (d) => Math.max(0, d.total))) : 0;
  const boletas = rcv ? sum(rcv.porPeriodo, (p) => p.boletas) : 0;
  const exentas = rcv ? sum(rcv.porPeriodo, (p) => p.ventasExentas) : 0;
  const netas = rcv ? sum(rcv.porPeriodo, (p) => p.ventasNetas) : 0;
  const razones = [];
  let tipo = 'general';
  if (elegido && elegido !== 'auto') { tipo = elegido; razones.push('elegido por ti en Ajustes'); }
  else if (haySalesProductos || hayStock) { tipo = 'comercio'; razones.push('cargaste ventas o stock por producto'); }
  else if (rcv && ventasTot > 0 && boletas / ventasTot >= 0.5) { tipo = 'comercio'; razones.push(`${Math.round((boletas / ventasTot) * 100)}% de tus ventas son con boleta (venta a público)`); }
  else if (rcv && ult) { tipo = 'servicios'; razones.push('vendes con factura a otras empresas y no cargaste stock'); if (rcv.clientes.length <= 5) razones.push(`tienes ${rcv.clientes.length} cliente(s) en el SII`); }
  if (rcv && netas > 0 && exentas / netas >= 0.5) razones.push('la mayoría de tus ventas son exentas de IVA');
  const ETQ = { comercio: 'Comercio (vende productos)', servicios: 'Servicios / B2B (factura a empresas)', mixto: 'Mixto (productos y servicios)', general: 'Sin datos suficientes' };
  return { tipo, etiqueta: ETQ[tipo], razones, productos: tipo !== 'servicios' };
}

// Sugerencias según el tipo de empresa y lo que muestran los datos. {level, text, go}
export function sugerenciasEmpresa({ perfil, rcv, gastos = [], pagos = [], hayStock, haySalesProductos, hoy = new Date(), money }) {
  const out = [];
  const pct = (x) => `${Math.round(x * 100)}%`;
  if (rcv) {
    const u = rcv.ultimo;
    const vence = venceF29(u.periodo), dias = Math.ceil((vence - new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate())) / 864e5);
    if (dias >= -5) out.push({ level: dias <= 5 ? 'crit' : 'warn', text: `F29 de ${fmtPer(u.periodo)}: IVA estimado a pagar ${money(u.ivaPagar)}${u.remanente ? ` (queda remanente de crédito ${money(u.remanente)})` : ''}. Vence el ${vence.toLocaleDateString('es-CL', { day: 'numeric', month: 'long' })}${dias >= 0 ? ` (en ${dias} días)` : ''}.`, go: 'sii' });
    const top = rcv.clientes[0];
    if (top && top.share >= 0.5 && rcv.clientes.length) out.push({ level: 'warn', text: `${pct(top.share)} de tu facturación viene de ${top.razon.replace(/\.$/, '')}. Depender de un solo cliente es riesgoso: busca 2–3 clientes más del mismo rubro.`, go: 'sii' });
    if (u.facturadoBruto > 0 && u.anulado / u.facturadoBruto >= 0.15) out.push({ level: 'warn', text: `En ${fmtPer(u.periodo)} anulaste con notas de crédito ${pct(u.anulado / u.facturadoBruto)} de lo facturado (${money(u.anulado)}). Revisa tu proceso de facturación para evitar refacturar.`, go: 'sii' });
    for (const d of u.reclamos) {
      out.push(d.anuladaPor
        ? { level: 'info', text: `${d.razon} reclamó la ${d.nombreTipo.toLowerCase()} folio ${d.folio} (${money(d.total)}) y ya la anulaste con la nota de crédito folio ${d.anuladaPor}.`, go: 'sii' }
        : { level: 'crit', text: `${d.razon} reclamó la ${d.nombreTipo.toLowerCase()} folio ${d.folio} (${money(d.total)}) el ${d.reclamo}. Una factura reclamada no se puede cobrar ni ceder: corrígela con una nota de crédito.`, go: 'sii' });
    }
    if (u.retenciones > 0) out.push({ level: 'info', text: `Retuviste IVA por ${money(u.retenciones)} (facturas de compra o cambio de sujeto). Ese IVA lo declaras y pagas tú en el F29; también te da crédito.`, go: 'sii' });
    if (u.ivaNoRec > 0) out.push({ level: 'info', text: `${money(u.ivaNoRec)} de IVA en compras no es recuperable: no te sirve como crédito. Revisa si esas compras son del giro.`, go: 'sii' });
    const tp = rcv.proveedores[0];
    if (tp && tp.share >= 0.6 && rcv.proveedores.length > 1) out.push({ level: 'info', text: `${pct(tp.share)} de tus compras son a ${tp.razon.replace(/\.$/, '')}. Compara precios con otro proveedor.`, go: 'sii' });
  }
  if (perfil.tipo === 'servicios') {
    if (!gastos.length) out.push({ level: 'info', text: 'Sueldos, honorarios y arriendo no aparecen en el RCV: regístralos en "Gastos" para ver tu utilidad real y tu punto de equilibrio.', go: 'gastos' });
    if (!pagos.length) out.push({ level: 'info', text: 'Anota las facturas de tus proveedores con su vencimiento en "Pagos a proveedores" para no pagar intereses.', go: 'pagos' });
  }
  if (perfil.tipo === 'comercio') {
    if (!hayStock) out.push({ level: 'info', text: 'Sube tu planilla de stock para recibir compras sugeridas, productos a eliminar y el asistente de productos.', go: 'datos' });
    if (!haySalesProductos) out.push({ level: 'info', text: 'El RCV no trae el detalle por producto. Sube también tu planilla de ventas por producto (desde tu caja o sistema) para el análisis de stock.', go: 'datos' });
  }
  return out;
}
