// =============================================================
// StockRadar · Modo demo
// Empresas de ejemplo con datos FICTICIOS generados al momento,
// con fechas relativas a hoy. No se guardan en ningún lado: al salir
// de la demo desaparecen. Sirve para mostrar la página sin subir nada.
// =============================================================

// Generador pseudoaleatorio con semilla (los datos son siempre los mismos)
function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const per = (d) => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}`;
const mk = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const IVA = 0.19;

// ---------- Comercio: ferretería ----------
function comercio(hoy) {
  const r = rng(42);
  const P = [ // sku, producto, categoria, precio, costo, demanda mensual base, tendencia, proveedor, reposición, stock
    ['TAL-01', 'Taladro percutor 650W', 'Herramientas', 39990, 24500, 22, 0.02, 'Herramientas Sur Ltda.', 20, 6],
    ['ATO-02', 'Atornillador inalámbrico 12V', 'Herramientas', 34990, 20900, 18, 0.05, 'Herramientas Sur Ltda.', 20, 45],
    ['PIN-03', 'Pintura látex blanca 1 galón', 'Pinturas', 14990, 8200, 75, 0.01, 'Pinturas del Valle SpA', 10, 140],
    ['ESM-04', 'Esmalte sintético 1/4 galón', 'Pinturas', 7990, 4100, 40, -0.01, 'Pinturas del Valle SpA', 10, 120],
    ['BRO-05', 'Set brochas y rodillo', 'Pinturas', 6990, 3200, 55, 0.0, 'Pinturas del Valle SpA', 10, 90],
    ['AMP-06', 'Ampolleta LED 9W pack 4', 'Electricidad', 5990, 2800, 110, 0.03, 'Eléctrica Norte S.A.', 15, 170],
    ['ALA-07', 'Alargador 5 m 3 enchufes', 'Electricidad', 6490, 3100, 60, 0.0, 'Eléctrica Norte S.A.', 15, 95],
    ['LLA-08', 'Llave de paso 1/2"', 'Gasfitería', 4990, 2300, 45, 0.0, 'Gasfitería Express', 7, 60],
    ['FLE-09', 'Flexible lavamanos 40 cm', 'Gasfitería', 2990, 1200, 70, 0.0, 'Gasfitería Express', 7, 0],
    ['MAN-10', 'Manguera jardín 15 m', 'Jardín', 12990, 7100, 30, 0.0, 'Jardín y Riego Ltda.', 25, 25, 'verano'],
    ['TIJ-11', 'Tijera de podar', 'Jardín', 8990, 4600, 18, 0.0, 'Jardín y Riego Ltda.', 25, 22, 'verano'],
    ['CER-12', 'Cerradura de embutir', 'Herramientas', 15990, 9100, 14, -0.06, 'Herramientas Sur Ltda.', 20, 48],
    ['EST-13', 'Estufa a parafina 9.000 kcal', 'Calefacción', 64990, 41000, 25, 0.0, 'Eléctrica Norte S.A.', 30, 14, 'invierno'],
    ['SOP-14', 'Soplete a gas antiguo', 'Herramientas', 18990, 11200, 0, 0, 'Herramientas Sur Ltda.', 20, 16],
  ];
  const CLI = ['Constructora Los Álamos (DEMO)', 'Inmobiliaria Cerro Azul (DEMO)', 'Juan Pérez (DEMO)', 'María González (DEMO)', 'Taller Mecánico Ruta 5 (DEMO)', 'Colegio San Andrés (DEMO)', 'Pedro Soto (DEMO)', 'Ana Muñoz (DEMO)'];
  const sales = [];
  const fin = addDays(hoy, -1), ini = new Date(fin.getFullYear(), fin.getMonth() - 13, 1);
  let boleta = 10000;
  for (let d = new Date(ini); d <= fin; d = addDays(d, 1)) {
    const mes = d.getMonth(), meses = (d.getFullYear() - ini.getFullYear()) * 12 + mes - ini.getMonth();
    const finde = d.getDay() === 6 ? 1.45 : d.getDay() === 0 ? 0.55 : 1;
    for (const [sku, producto, categoria, precio, costo, base, tend, , , , temporada] of P) {
      if (!base) continue;
      let est = 1;
      if (temporada === 'verano') est = [1.6, 1.5, 1.1, 0.7, 0.4, 0.3, 0.3, 0.4, 0.7, 1.1, 1.4, 1.7][mes];
      if (temporada === 'invierno') est = [0.1, 0.1, 0.3, 0.9, 1.8, 2.4, 2.4, 1.8, 0.8, 0.3, 0.1, 0.1][mes];
      if (sku === 'CER-12' && meses > 9) est = 0.15; // dejó de venderse
      const lambda = (base * (1 + tend * meses) * est * finde) / 30.4;
      let u = 0; for (let i = 0; i < 6; i++) if (r() < lambda / 6) u += 1 + (r() < 0.2 ? 1 : 0);
      if (!u) continue;
      const cli = r() < 0.35 ? CLI[Math.floor(r() * CLI.length)] : '';
      sales.push({ fecha: new Date(d), sku, producto, categoria, cantidad: u, precio_unitario: precio, costo_unitario: costo, boleta: `B${boleta++}`, sucursal: r() < 0.6 ? 'Local Centro' : 'Local Norte', cliente: cli || null });
    }
  }
  const stock = P.map(([sku, producto, categoria, , costo, , , proveedor, dias, st]) => ({ sku, producto, categoria, stock_actual: st, costo_unitario: costo, proveedor, dias_reposicion: dias }));
  // RCV: boletas resumidas por mes + facturas a empresas + compras a proveedores (últimos 3 meses)
  const rcv = [];
  let folio = 3200, fc = 0;
  for (let m = 2; m >= 0; m--) {
    const p = new Date(hoy.getFullYear(), hoy.getMonth() - m, 1), pp = per(p);
    const ventasMes = sales.filter((s) => mk(s.fecha) === mk(p)).reduce((a, s) => a + s.cantidad * s.precio_unitario, 0);
    const total = Math.round(ventasMes * 0.82), neto = Math.round(total / (1 + IVA));
    rcv.push({ lado: 'venta', tipo: 39, nombreTipo: 'Boleta electrónica', folio: `R${pp}`, rut: '66666666-6', razon: 'Resumen boletas (DEMO)', fecha: ymd(new Date(p.getFullYear(), p.getMonth(), Math.min(28, m === 0 ? Math.max(1, hoy.getDate() - 1) : 28))), periodo: pp, exento: 0, neto, iva: total - neto, total, ivaRetenidoCliente: 0 });
    for (const [i, cli] of [[0, 'Constructora Los Álamos (DEMO)'], [1, 'Inmobiliaria Cerro Azul (DEMO)'], [2, 'Colegio San Andrés (DEMO)']]) {
      const f = new Date(p.getFullYear(), p.getMonth(), 5 + i * 8);
      if (f >= hoy) continue;
      const net = Math.round((ventasMes * [0.08, 0.06, 0.04][i]) / (1 + IVA));
      rcv.push({ lado: 'venta', tipo: 33, nombreTipo: 'Factura electrónica', folio: String(folio++), rut: `DEMO-C${i + 1}`, razon: cli, fecha: ymd(f), periodo: pp, exento: 0, neto: net, iva: Math.round(net * IVA), total: net + Math.round(net * IVA), ivaRetenidoCliente: 0 });
    }
    for (const prov of [...new Set(P.map((x) => x[7]))]) {
      const f = new Date(p.getFullYear(), p.getMonth(), 3 + (fc++ % 20));
      if (f >= hoy) continue;
      const net = Math.round(ventasMes * 0.12 * (0.6 + r() * 0.6) / (1 + IVA));
      rcv.push({ lado: 'compra', tipo: 33, nombreTipo: 'Factura electrónica', folio: String(70000 + fc), rut: `DEMO-P${fc % 5}`, razon: `${prov} (DEMO)`, fecha: ymd(f), periodo: pp, exento: 0, neto: net, iva: Math.round(net * IVA), total: net + Math.round(net * IVA), ivaNoRec: 0, retencion: 0, otroImpuesto: 0 });
    }
  }
  const desde = mk(new Date(hoy.getFullYear() - 1, hoy.getMonth(), 1));
  const gastos = [
    { id: 'g1', nombre: 'Arriendo local', categoria: 'Arriendo', monto: 950000, tipo: 'mensual', desde },
    { id: 'g2', nombre: 'Sueldos (2 vendedores)', categoria: 'Sueldos', monto: 1650000, tipo: 'mensual', desde },
    { id: 'g3', nombre: 'Luz, agua e internet', categoria: 'Servicios básicos', monto: 180000, tipo: 'mensual', desde },
    { id: 'g4', nombre: 'Contador', categoria: 'Contador', monto: 120000, tipo: 'mensual', desde },
  ];
  const pagos = [
    { id: 'p1', proveedor: 'Pinturas del Valle SpA (DEMO)', doc: 'F-8812', monto: 1240000, vence: ymd(addDays(hoy, -3)), pagado: null },
    { id: 'p2', proveedor: 'Herramientas Sur Ltda. (DEMO)', doc: 'F-2210', monto: 2150000, vence: ymd(addDays(hoy, 4)), pagado: null },
    { id: 'p3', proveedor: 'Eléctrica Norte S.A. (DEMO)', doc: 'F-551', monto: 980000, vence: ymd(addDays(hoy, 18)), pagado: null },
  ];
  const promMes = sales.filter((s) => s.fecha >= new Date(hoy.getFullYear(), hoy.getMonth() - 3, 1) && s.fecha < new Date(hoy.getFullYear(), hoy.getMonth(), 1)).reduce((a, s) => a + s.cantidad * s.precio_unitario, 0) / 3;
  return {
    profile: { username: 'demo', business: 'Ferretería El Roble (DEMO)' },
    settings: { businessName: 'Ferretería El Roble (DEMO)', tipoEmpresa: 'auto', metaMensual: Math.round((promMes * 1.12) / 10000) * 10000, saldoCaja: 4500000, saldoFecha: hoy.toISOString(), plazoCobro: 30, ppmTasa: 0.25, accent: '#f97316', fondo: 'atardecer', fondoOscuro: 0.6 },
    data: { ventas: sales, stock, rcv, gastos, pagos, cobros: [], ordenes: [] },
  };
}

// ---------- Servicios: consultora que factura a empresas ----------
function servicios(hoy) {
  const r = rng(7);
  const CLI = [['DEMO-C1', 'Minera Altiplano S.A. (DEMO)', 0.52], ['DEMO-C2', 'Retail Austral SpA (DEMO)', 0.24], ['DEMO-C3', 'Municipalidad de Ejemplo (DEMO)', 0.14], ['DEMO-C4', 'Clínica Costa (DEMO)', 0.10]];
  const rcv = [];
  let folio = 410, nc = 30;
  for (let m = 5; m >= 0; m--) {
    const p = new Date(hoy.getFullYear(), hoy.getMonth() - m, 1), pp = per(p);
    const base = 9800000 * (1 + (5 - m) * 0.03) * (0.9 + r() * 0.2);
    for (const [rut, razon, share] of CLI) {
      const f = new Date(p.getFullYear(), p.getMonth(), 2 + Math.floor(r() * 24));
      if (f >= hoy) continue;
      const net = Math.round(base * share);
      const iva = Math.round(net * IVA);
      const fol = String(folio++);
      rcv.push({ lado: 'venta', tipo: 33, nombreTipo: 'Factura electrónica', folio: fol, rut, razon, fecha: ymd(f), periodo: pp, exento: 0, neto: net, iva, total: net + iva, ivaRetenidoCliente: 0 });
      if (m === 1 && rut === 'DEMO-C2') { // una factura reclamada y anulada
        rcv[rcv.length - 1].reclamo = ymd(addDays(f, 5));
        rcv.push({ lado: 'venta', tipo: 61, nombreTipo: 'Nota de crédito electrónica', folio: String(nc++), rut, razon, fecha: ymd(addDays(f, 6)), periodo: pp, exento: 0, neto: -net, iva: -iva, total: -(net + iva), ivaRetenidoCliente: 0, ref: { tipo: 33, folio: fol } });
      }
    }
    for (const [rut, razon, monto, exento] of [['DEMO-P1', 'Software Nube SpA (DEMO)', 420000, false], ['DEMO-P2', 'Oficinas Centro Ltda. (DEMO)', 1150000, false], ['DEMO-P3', 'Seguros Previsión (DEMO)', 210000, true]]) {
      const f = new Date(p.getFullYear(), p.getMonth(), 4);
      if (f >= hoy) continue;
      const iva = exento ? 0 : Math.round(monto * IVA);
      rcv.push({ lado: 'compra', tipo: exento ? 34 : 33, nombreTipo: exento ? 'Factura exenta electrónica' : 'Factura electrónica', folio: String(9000 + rcv.length), rut, razon, fecha: ymd(f), periodo: pp, exento: exento ? monto : 0, neto: exento ? 0 : monto, iva, total: monto + iva, ivaNoRec: 0, retencion: 0, otroImpuesto: 0 });
    }
  }
  // Marcar como pagadas las facturas de más de 75 días (el resto queda por cobrar; algunas vencidas)
  const cobros = rcv.filter((d) => d.lado === 'venta' && d.tipo === 33 && (hoy - new Date(`${d.fecha}T00:00:00`)) / 864e5 > 75).map((d) => ({ key: `${d.tipo}|${d.folio}|${d.rut}`, pagado: d.fecha, abonos: [] }));
  const desde = mk(new Date(hoy.getFullYear() - 1, hoy.getMonth(), 1));
  const gastos = [
    { id: 'g1', nombre: 'Sueldos equipo (4 personas)', categoria: 'Sueldos', monto: 5200000, tipo: 'mensual', desde },
    { id: 'g2', nombre: 'Honorarios externos', categoria: 'Otros', monto: 900000, tipo: 'mensual', desde },
  ];
  const pagos = [
    { id: 'p1', proveedor: 'Oficinas Centro Ltda. (DEMO)', doc: 'F-1204', monto: 1368500, vence: ymd(addDays(hoy, 2)), pagado: null },
    { id: 'p2', proveedor: 'Software Nube SpA (DEMO)', doc: 'F-778', monto: 499800, vence: ymd(addDays(hoy, 12)), pagado: null },
  ];
  return {
    profile: { username: 'demo', business: 'Consultora Pacífico (DEMO)' },
    settings: { businessName: 'Consultora Pacífico (DEMO)', tipoEmpresa: 'auto', saldoCaja: 4200000, saldoFecha: hoy.toISOString(), plazoCobro: 45, ppmTasa: 0.25, accent: '#3b82f6', fondo: 'oceano', fondoOscuro: 0.6 },
    data: { rcv, gastos, pagos, cobros, ventas: [], stock: [], ordenes: [] },
  };
}

// Almacenamiento en memoria con la misma interfaz que js/store.js
export function demoStore(tipo = 'comercio', hoy = new Date()) {
  const d = tipo === 'servicios' ? servicios(hoy) : comercio(hoy);
  const profile = { ...d.profile, settings: d.settings };
  const ds = new Map(Object.entries(d.data).map(([k, rows]) => [k, { meta: { fileName: `Ejemplo (DEMO)`, count: rows.length, updatedAt: hoy.toISOString() }, rows }]));
  const log = [{ type: 'demo', text: 'Abrió la empresa de ejemplo (datos ficticios)', at: hoy.toISOString() }];
  const user = { uid: 'demo', email: 'demo@stockradar', name: 'Demo', provider: 'demo' };
  return {
    mode: 'demo', tipo,
    onUser(cb) { setTimeout(() => cb(user), 0); return () => {}; },
    async getProfile() { return profile; },
    async saveSettings(uid, settings) { profile.settings = settings; },
    async saveDataset(uid, kind, rows, meta) { ds.set(kind, { meta: { ...meta, count: rows.length, updatedAt: new Date().toISOString() }, rows }); },
    async loadDataset(uid, kind) { return ds.get(kind) || null; },
    async logEvent(uid, type, text) { log.unshift({ type, text, at: new Date().toISOString() }); },
    async getLog() { return log; },
    async signOut() {},
    async getIdToken() { return null; },
  };
}
