// =============================================================
// StockRadar · Finanzas del negocio: gastos, IVA, punto de equilibrio,
// metas, alertas y precios. Funciones puras.
// =============================================================
export const IVA = 0.19;
const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const mes = (k) => `${MES[Number(k.slice(5)) - 1]} ${k.slice(0, 4)}`;

export const FIN_DEFAULTS = {
  preciosConIva: 1,     // tus precios de venta incluyen IVA (lo normal en boletas)
  costosConIva: 0,      // tus costos de la planilla son netos (como en la factura de compra)
  metaMensual: 0,       // meta de ventas del mes, con IVA si tus precios lo incluyen; 0 = sin meta
  comisionTarjeta: 3,   // % que cobra tu procesador de pagos (revísalo en tu contrato)
  comisionML: 14,       // % aprox. de comisión Mercado Libre (varía por categoría y tipo de publicación)
  cargoFijoML: 0,       // cargo fijo por unidad en ML, si aplica
  margenObjetivo: 30,   // % de margen neto deseado sobre el precio sin IVA
  rubros: null,         // rubros elegidos por el usuario (null = detectar automáticamente)
  tipoEmpresa: 'auto',  // auto | comercio | servicios | mixto
  verTodo: 0,           // 1 = mostrar todas las secciones aunque no apliquen a tu tipo de empresa
  ppmTasa: 0,
  plazoCobro: 30,       // días que tardan tus clientes en pagar una factura
  saldoCaja: null,      // saldo actual en banco + caja (lo ingresa el usuario)
  saldoFecha: null,
  diaGastos: 5,         // día del mes en que pagas los gastos fijos
  ventasEnCaja: null,   // incluir ventas diarias estimadas en la proyección (null = automático)           // % de PPM (pagos provisionales mensuales) para estimar el F29; 0 = no se calcula
};

export const GASTO_CATS = ['Arriendo', 'Sueldos', 'Servicios básicos', 'Internet y teléfono', 'Marketing', 'Contador', 'Transporte', 'Software', 'Otros'];

// Gastos de un mes 'YYYY-MM': los mensuales vigentes desde 'desde' + los únicos de ese mes
export function gastosDelMes(gastos, mk) {
  return gastos.filter((g) => (g.tipo === 'mensual' ? (!g.desde || g.desde <= mk) && (!g.hasta || g.hasta >= mk) : g.mes === mk));
}
export const totalGastos = (gastos, mk) => gastosDelMes(gastos, mk).reduce((a, g) => a + (Number(g.monto) || 0), 0);
export const gastosFijosMensuales = (gastos) => gastos.filter((g) => g.tipo === 'mensual' && !g.hasta).reduce((a, g) => a + (Number(g.monto) || 0), 0);

// Convierte montos a neto (sin IVA) según la configuración
export const netoVenta = (v, cfg) => (cfg.preciosConIva ? v / (1 + IVA) : v);
export const netoCosto = (v, cfg) => (cfg.costosConIva ? v / (1 + IVA) : v);

// Estado de resultados mensual en neto
export function resultadoMensual(months, gastos, cfg) {
  return months.map((m) => {
    const ventasNetas = netoVenta(m.revenue, cfg);
    const costoNeto = netoCosto(m.cost, cfg);
    const margenBruto = ventasNetas - costoNeto;
    const gastosMes = totalGastos(gastos, m.month);
    const ivaDebito = cfg.preciosConIva ? m.revenue - ventasNetas : m.revenue * IVA;
    const ivaCredito = costoNeto * IVA; // estimación: usa el costo de lo vendido, no tus facturas de compra reales
    return { ...m, ventasNetas, costoNeto, margenBruto, gastos: gastosMes, utilidad: margenBruto - gastosMes, ivaDebito, ivaCredito, ivaPagar: Math.max(0, ivaDebito - ivaCredito) };
  });
}

// Punto de equilibrio: ventas netas mínimas = gastos fijos / % margen bruto neto
export function puntoEquilibrio(gastosFijos, margenPctNeto, cfg) {
  if (!gastosFijos || !margenPctNeto || margenPctNeto <= 0) return null;
  const neto = gastosFijos / margenPctNeto;
  return { neto, conIva: cfg.preciosConIva ? neto * (1 + IVA) : neto };
}

// Avance de meta para el último mes con datos; si el mes está incompleto, proyecta el cierre
export function avanceMeta(meta, lastMonth, lastDate, complete) {
  if (!meta || !lastMonth) return null;
  const dim = new Date(lastDate.getFullYear(), lastDate.getMonth() + 1, 0).getDate();
  const proyeccion = complete ? lastMonth.revenue : (lastMonth.revenue / lastDate.getDate()) * dim;
  return { meta, real: lastMonth.revenue, pct: lastMonth.revenue / meta, proyeccion, pctProy: proyeccion / meta, complete, dia: lastDate.getDate(), dim };
}

// Precio sugerido. F = precio final al cliente.
//   neto recibido = F/(1+IVA) (si se cobra IVA)  − comisión% · F − cargo fijo − costo neto
//   queremos ganancia = margen% · F/(1+IVA)
//   ⇒ F = (costo + fijo) / ((1 − margen)/(1+IVA) − comisión)
export function precioSugerido({ costoNeto, margen, comision = 0, fijo = 0, conIva = true }) {
  const k = conIva ? 1 + IVA : 1;
  const den = (1 - margen) / k - comision;
  if (!(costoNeto > 0) || den <= 0) return null;
  const F = (costoNeto + fijo) / den;
  return desglosePrecio({ precio: F, costoNeto, comision, fijo, conIva });
}
export function desglosePrecio({ precio, costoNeto, comision = 0, fijo = 0, conIva = true }) {
  const k = conIva ? 1 + IVA : 1;
  const neto = precio / k, iva = precio - neto, com = precio * comision;
  const ganancia = neto - com - fijo - costoNeto;
  return { precio, neto, iva, comision: com, fijo, costoNeto, ganancia, margen: neto > 0 ? ganancia / neto : null };
}

// Alertas del negocio. Cada una: {level: 'crit'|'warn'|'info', text, go}
export function alertas({ summary, plan, elim, gastos, cfg, metaInfo, eq, pagos }) {
  const out = [];
  if (pagos) {
    if (pagos.vencidos.length) out.push({ level: 'crit', text: `${pagos.vencidos.length} pago(s) a proveedores vencido(s) por $${Math.round(pagos.totalVencido).toLocaleString('es-CL')}.`, go: 'pagos' });
    if (pagos.semana.length) out.push({ level: 'warn', text: `${pagos.semana.length} pago(s) vencen en los próximos 7 días ($${Math.round(pagos.totalSemana).toLocaleString('es-CL')}).`, go: 'pagos' });
  }
  if (!summary) return out;
  const sinStock = plan.rows.filter((r) => r.stockActual === 0 && r.demandaMes > 0);
  if (sinStock.length) out.push({ level: 'crit', text: `${sinStock.length} producto(s) con demanda están sin stock: ${sinStock.slice(0, 3).map((r) => r.producto).join(', ')}${sinStock.length > 3 ? '…' : ''}`, go: 'compras' });
  const quiebre = plan.rows.filter((r) => r.stockActual > 0 && r.demandaMes > 0 && r.stockActual < (r.demandaMes * r.leadDays) / 30);
  if (quiebre.length) out.push({ level: 'crit', text: `${quiebre.length} producto(s) se agotarán antes de que llegue un pedido nuevo (stock menor a lo que vendes durante la reposición).`, go: 'compras' });
  const estrellas = plan.rows.filter((r) => r.abc === 'A' && r.urgente && r.stockActual > 0);
  if (estrellas.length) out.push({ level: 'warn', text: `${estrellas.length} producto(s) estrella (clase A) bajo su punto de reorden.`, go: 'compras' });
  const ms = summary.completeMonths;
  if (ms.length >= 4) {
    const last = ms[ms.length - 1], prev3 = ms.slice(-4, -1).reduce((a, m) => a + m.revenue, 0) / 3;
    if (prev3 > 0 && last.revenue < prev3 * 0.8) out.push({ level: 'warn', text: `Las ventas de ${mes(last.month)} cayeron ${Math.round((1 - last.revenue / prev3) * 100)}% respecto al promedio de los 3 meses anteriores.`, go: 'resumen' });
  }
  const del = elim.rows.filter((r) => r.level === 'eliminar');
  const cap = del.reduce((a, r) => a + (r.capital || 0), 0);
  if (del.length) out.push({ level: 'warn', text: `${del.length} producto(s) sin salida inmovilizan $${Math.round(cap).toLocaleString('es-CL')}.`, go: 'eliminar' });
  if (metaInfo && !metaInfo.complete && metaInfo.pctProy < 1) out.push({ level: 'warn', text: `Al ritmo actual cerrarías el mes en ${Math.round(metaInfo.pctProy * 100)}% de tu meta.`, go: 'resumen' });
  if (eq && ms.length) {
    const last = ms[ms.length - 1];
    if (last.revenue < eq.conIva) out.push({ level: 'crit', text: `En ${mes(last.month)} vendiste menos que tu punto de equilibrio: ese mes hubo pérdida.`, go: 'gastos' });
  }
  if (!gastos.length) out.push({ level: 'info', text: 'Registra tus gastos fijos (arriendo, sueldos…) para ver tu utilidad real y tu punto de equilibrio.', go: 'gastos' });
  if (summary.missingCost) out.push({ level: 'info', text: `${summary.missingCost} línea(s) de venta no tienen costo: el margen se calcula sin ellas.`, go: 'datos' });
  return out;
}
