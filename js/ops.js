// =============================================================
// StockRadar · Operación diaria: clientes, días de venta, promociones,
// órdenes de compra y pagos a proveedores. Funciones puras.
// =============================================================
const DAY = 864e5;
export const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// ---------- Clientes (requiere columna "cliente" en la planilla de ventas) ----------
// Una compra = una boleta (si existe) o un cliente en un día.
export function clientes(sales) {
  const rows = sales.filter((r) => r.cliente);
  if (!rows.length) return null;
  const end = rows.reduce((m, r) => (r.fecha > m ? r.fecha : m), rows[0].fecha);
  const by = new Map();
  for (const r of rows) {
    const c = by.get(r.cliente) || { cliente: r.cliente, total: 0, unidades: 0, compras: new Set(), primera: r.fecha, ultima: r.fecha, productos: new Map() };
    c.total += r.cantidad * r.precio_unitario; c.unidades += r.cantidad;
    c.compras.add(r.boleta || ymd(r.fecha));
    if (r.fecha < c.primera) c.primera = r.fecha;
    if (r.fecha > c.ultima) c.ultima = r.fecha;
    c.productos.set(r.producto, (c.productos.get(r.producto) || 0) + r.cantidad);
    by.set(r.cliente, c);
  }
  const list = [...by.values()].map((c) => {
    const n = c.compras.size;
    const dias = Math.floor((end - c.ultima) / DAY);
    const antig = Math.floor((end - c.primera) / DAY);
    let seg;
    if (antig <= 30 && n <= 2) seg = 'nuevo';
    else if (dias > 120) seg = 'inactivo';
    else if (n >= 3 && dias > 60) seg = 'riesgo';
    else if (n >= 3) seg = 'frecuente';
    else seg = 'ocasional';
    const fav = [...c.productos.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || '';
    return { cliente: c.cliente, total: c.total, unidades: c.unidades, compras: n, ticket: c.total / n, ultima: c.ultima, diasSinComprar: dias, seg, favorito: fav };
  }).sort((a, b) => b.total - a.total);
  const total = list.reduce((a, c) => a + c.total, 0);
  const top20 = list.slice(0, Math.max(1, Math.ceil(list.length * 0.2))).reduce((a, c) => a + c.total, 0);
  const count = (s) => list.filter((c) => c.seg === s).length;
  return {
    list, end, total, sinCliente: sales.length - rows.length,
    concentracion: total ? top20 / total : null,
    recurrentes: list.filter((c) => c.compras >= 2).length / list.length,
    segmentos: { frecuente: count('frecuente'), ocasional: count('ocasional'), nuevo: count('nuevo'), riesgo: count('riesgo'), inactivo: count('inactivo') },
  };
}

// ---------- Días de venta ----------
// Promedio de ventas por día de la semana (cuenta cada día del período, también los sin ventas)
export function patronesSemana(sales) {
  if (!sales.length) return null;
  let min = sales[0].fecha, max = sales[0].fecha;
  const byDate = new Map();
  for (const r of sales) {
    if (r.fecha < min) min = r.fecha; if (r.fecha > max) max = r.fecha;
    const k = ymd(r.fecha); byDate.set(k, (byDate.get(k) || 0) + r.cantidad * r.precio_unitario);
  }
  const tot = new Array(7).fill(0), n = new Array(7).fill(0);
  for (let d = new Date(min); d <= max; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) {
    tot[d.getDay()] += byDate.get(ymd(d)) || 0; n[d.getDay()]++;
  }
  const order = [1, 2, 3, 4, 5, 6, 0]; // lunes a domingo
  const dias = order.map((i) => ({ dia: DIAS[i], prom: n[i] ? tot[i] / n[i] : 0, n: n[i] }));
  const media = dias.reduce((a, d) => a + d.prom, 0) / 7;
  const best = [...dias].sort((a, b) => b.prom - a.prom)[0], worst = [...dias].sort((a, b) => a.prom - b.prom)[0];
  const diasConVenta = byDate.size, diasTotales = Math.round((max - min) / DAY) + 1;
  return { dias, media, best, worst, diasConVenta, diasTotales };
}

// Estacionalidad: promedio por mes del año (solo con 12+ meses de datos)
export function patronesMes(months) {
  if (months.length < 12) return null;
  const tot = new Array(12).fill(0), n = new Array(12).fill(0);
  for (const m of months) { const i = Number(m.month.slice(5)) - 1; tot[i] += m.revenue; n[i]++; }
  const meses = tot.map((t, i) => ({ mes: MESES[i], prom: n[i] ? t / n[i] : null }));
  const vals = meses.filter((m) => m.prom != null);
  const media = vals.reduce((a, m) => a + m.prom, 0) / vals.length;
  return { meses, media, best: [...vals].sort((a, b) => b.prom - a.prom)[0], worst: [...vals].sort((a, b) => a.prom - b.prom)[0] };
}

// ---------- Simulador de descuentos ----------
// margen = margen bruto actual sobre el precio (0–1); descuento = 0–1.
// Para ganar lo mismo, las unidades deben subir: descuento / (margen − descuento).
export function simularDescuento({ margen, descuento, ventasMes, aumentoEsperado = 0 }) {
  if (!(margen > 0)) return null;
  const nuevoMargen = margen - descuento;
  const necesario = nuevoMargen > 0 ? descuento / nuevoMargen : null;
  const gananciaActual = ventasMes * margen;
  const gananciaNueva = ventasMes * (1 - descuento) * (1 + aumentoEsperado) * (nuevoMargen / (1 - descuento));
  return { nuevoMargen, necesario, gananciaActual, gananciaNueva, diferencia: gananciaNueva - gananciaActual, pierde: nuevoMargen <= 0 };
}

// ---------- Órdenes de compra ----------
export function ordenesPorProveedor(planRows) {
  const by = new Map();
  for (const r of planRows.filter((x) => x.comprar > 0)) {
    const p = r.proveedor || 'Sin proveedor asignado';
    const o = by.get(p) || { proveedor: p, items: [] };
    o.items.push({ sku: r.sku, producto: r.producto, cantidad: r.comprar, costo: r.costo != null && r.comprar ? r.costo / r.comprar : null, urgente: r.urgente });
    by.set(p, o);
  }
  return [...by.values()].map((o) => ({ ...o, total: o.items.reduce((a, i) => a + (i.costo || 0) * i.cantidad, 0) }))
    .sort((a, b) => b.total - a.total);
}

export function textoPedido({ negocio, proveedor, items, fecha = new Date(), money }) {
  const lines = items.filter((i) => i.cantidad > 0).map((i) => `• ${i.cantidad} u — ${i.producto} (${i.sku})`);
  return `Hola ${proveedor === 'Sin proveedor asignado' ? '' : proveedor}, les escribo de ${negocio}.\nQuisiera hacer el siguiente pedido (${fecha.toLocaleDateString('es-CL')}):\n\n${lines.join('\n')}\n\n${money ? `Total estimado según nuestros costos: ${money}\n` : ''}¿Me confirman disponibilidad, precio y fecha de entrega? Gracias.`;
}

// Teléfono chileno → formato para WhatsApp (569XXXXXXXX)
export function waPhone(t) {
  let d = String(t || '').replace(/\D/g, '');
  if (d.length === 9 && d.startsWith('9')) d = `56${d}`;
  if (d.length === 8) d = `569${d}`;
  return /^\d{10,15}$/.test(d) ? d : null;
}

// ---------- Pagos a proveedores ----------
export function resumenPagos(pagos, hoy = new Date()) {
  const h = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
  const pend = pagos.filter((p) => !p.pagado).map((p) => {
    const v = new Date(`${p.vence}T00:00:00`);
    return { ...p, dias: Math.round((v - h) / DAY) };
  }).sort((a, b) => a.dias - b.dias);
  const sum = (a) => a.reduce((s, p) => s + Number(p.monto || 0), 0);
  const vencidos = pend.filter((p) => p.dias < 0), semana = pend.filter((p) => p.dias >= 0 && p.dias <= 7);
  return { pend, vencidos, semana, total: sum(pend), totalVencido: sum(vencidos), totalSemana: sum(semana) };
}
