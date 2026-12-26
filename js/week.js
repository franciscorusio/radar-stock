// =============================================================
// StockRadar · Tu semana en 1 minuto
// Convierte todo lo que sabe la página en 3–5 acciones concretas,
// ordenadas por urgencia y por la plata en juego. Función pura.
// =============================================================
const DAY = 864e5;
const atMidnight = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const parseYmd = (s) => { const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d); };

// Lunes de la semana (identifica la semana para marcar acciones como hechas)
export function semanaKey(hoy = new Date()) {
  const d = atMidnight(hoy), dow = (d.getDay() + 6) % 7;
  const l = new Date(d.getTime() - dow * DAY);
  return `${l.getFullYear()}-${String(l.getMonth() + 1).padStart(2, '0')}-${String(l.getDate()).padStart(2, '0')}`;
}

const PRIO = { crit: 3, warn: 2, info: 1 };

// Entradas: caja (cajaCtx de app.js), plan y elim (analytics), metaInfo y eq (finance), rcv (sii)
export function accionesSemana({ caja, plan, elim, metaInfo, eq, rcv, hayStock, money, fmt, hoy = new Date(), max = 5 }) {
  const h = atMidnight(hoy), en7 = new Date(h.getTime() + 7 * DAY), en10 = new Date(h.getTime() + 10 * DAY);
  const out = [];
  const add = (a) => out.push(a);

  if (caja) {
    // 1) Caja negativa en los próximos 30 días
    const neg = caja.tieneSaldo && caja.p.primerNegativo;
    if (neg && parseYmd(neg.fecha) <= new Date(h.getTime() + 30 * DAY)) {
      add({ id: `caja:${neg.fecha}`, level: 'crit', verbo: 'Evita quedarte sin caja', texto: `El ${fmt(neg.fecha)} tu caja quedaría en ${money(neg.saldo)}. Adelanta cobros, pide plazo a un proveedor o cede facturas.`, monto: Math.abs(neg.saldo), go: 'caja' });
    }
    // 2) Cobrar lo vencido, agrupado por cliente
    const porCliente = new Map();
    for (const i of caja.cobrar.filter((x) => x.saldo > 0 && x.diasAtraso > 0)) {
      const c = porCliente.get(i.cliente) || { cliente: i.cliente, monto: 0, docs: 0, atraso: 0 };
      c.monto += i.saldo; c.docs++; c.atraso = Math.max(c.atraso, i.diasAtraso); porCliente.set(i.cliente, c);
    }
    for (const c of [...porCliente.values()].sort((a, b) => b.monto - a.monto).slice(0, 2)) {
      add({ id: `cobrar:${c.cliente}`, level: c.atraso > 30 ? 'crit' : 'warn', verbo: `Cobra a ${c.cliente}`, texto: `${c.docs} documento(s) vencido(s) hace hasta ${c.atraso} días. Usa "Recordar" para enviarle el mensaje.`, monto: c.monto, go: 'caja' });
    }
    // 3) Confirmar cobros que vencen esta semana
    const semana = caja.cobrar.filter((x) => x.saldo > 0 && x.diasAtraso <= 0 && parseYmd(x.vence) <= en7);
    if (semana.length) {
      const m = semana.reduce((a, x) => a + x.saldo, 0);
      add({ id: `confirmar:${semanaKey(hoy)}`, level: 'info', verbo: 'Confirma los pagos de esta semana', texto: `${semana.length} factura(s) vencen antes del ${fmt(en7)}: confirma con ${[...new Set(semana.map((x) => x.cliente))].slice(0, 2).join(' y ')} que te pagarán a tiempo.`, monto: m, go: 'caja' });
    }
    // 4) Pagos a proveedores vencidos o de esta semana
    const pagos = caja.pend.filter((p) => parseYmd(p.vence) <= en7);
    if (pagos.length) {
      const m = pagos.reduce((a, p) => a + Number(p.monto || 0), 0), venc = pagos.some((p) => p.dias < 0);
      add({ id: `pagar:${pagos.map((p) => p.id).join(',')}`, level: venc ? 'crit' : 'warn', verbo: venc ? 'Paga facturas vencidas' : 'Paga a tus proveedores', texto: `${pagos.length} factura(s)${venc ? ' ya vencidas o' : ''} por vencer: ${[...new Set(pagos.map((p) => p.proveedor))].slice(0, 3).join(', ')}.`, monto: m, go: 'pagos' });
    }
    // 5) F29 que vence pronto
    for (const i of caja.ivas.filter((x) => x.fecha <= en10)) {
      add({ id: `f29:${i.etiqueta}`, level: 'warn', verbo: `Paga el ${i.etiqueta}`, texto: `Vence el ${fmt(i.fecha)}. Monto estimado; confírmalo con tu contador.`, monto: i.monto, go: 'sii' });
    }
  }

  // 6) Reponer stock
  if (hayStock && plan?.rows?.length) {
    const urg = plan.rows.filter((r) => r.urgente && r.comprar > 0);
    if (urg.length) {
      const m = urg.reduce((a, r) => a + (r.costo || 0), 0), sin = urg.filter((r) => r.stockActual === 0).length;
      add({ id: `reponer:${semanaKey(hoy)}`, level: sin ? 'crit' : 'warn', verbo: `Repón ${urg.length} producto(s)`, texto: `${sin ? `${sin} ya sin stock. ` : ''}Empieza por ${urg.slice(0, 2).map((r) => r.producto).join(' y ')}. La orden está lista en "Órdenes de compra".`, monto: m, go: 'ordenes' });
    }
  }
  // 7) Dejar de pedir lo que no se vende
  if (hayStock && elim?.rows?.length) {
    const del = elim.rows.filter((r) => r.level === 'eliminar');
    const cap = del.reduce((a, r) => a + (r.capital || 0), 0);
    if (del.length && cap > 0) add({ id: `eliminar:${semanaKey(hoy)}`, level: 'info', verbo: `Deja de pedir ${del.length} producto(s)`, texto: `No se venden y tienen plata inmovilizada. Liquídalos con un descuento en tu día más flojo.`, monto: cap, go: 'eliminar' });
  }
  // 8) Meta del mes en riesgo
  if (metaInfo && !metaInfo.complete && metaInfo.pctProy < 1) {
    add({ id: `meta:${semanaKey(hoy)}`, level: 'warn', verbo: 'Empuja las ventas para llegar a tu meta', texto: `Al ritmo actual cerrarías el mes en ${Math.round(metaInfo.pctProy * 100)}% de la meta. Haz una promoción con tus productos estrella.`, monto: Math.max(0, metaInfo.meta - metaInfo.proyeccion), go: 'precios' });
  }
  // 9) Bajo el punto de equilibrio (servicios o comercio)
  // (usa el último mes completo, no el mes en curso)
  const actual = `${h.getFullYear()}${String(h.getMonth() + 1).padStart(2, '0')}`;
  const ult = rcv?.porPeriodo?.filter((p) => p.periodo < actual).slice(-1)[0];
  if (eq && ult && ult.ventasNetas * 1.19 < eq.conIva) {
    add({ id: `equilibrio:${ult.periodo}`, level: 'warn', verbo: 'Vende más para cubrir tus gastos', texto: 'El último mes completo facturaste menos que tu punto de equilibrio.', monto: eq.conIva - ult.ventasNetas * 1.19, go: 'gastos' });
  }

  out.sort((a, b) => PRIO[b.level] - PRIO[a.level] || b.monto - a.monto);
  return { semana: semanaKey(hoy), items: out.slice(0, max), total: out.slice(0, max).reduce((a, x) => a + x.monto, 0), resto: Math.max(0, out.length - max) };
}
