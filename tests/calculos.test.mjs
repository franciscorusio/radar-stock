// Pruebas automáticas de los cálculos de StockRadar (node --test tests/)
// Todos los datos son inventados y los resultados esperados están verificados a mano.
import test from 'node:test';
import assert from 'node:assert/strict';
import { summarize, purchasePlan, eliminationList } from '../js/analytics.js';
import { precioSugerido, resultadoMensual, puntoEquilibrio, totalGastos, gastosFijosMensuales } from '../js/finance.js';
import { simularDescuento, resumenPagos, waPhone, clientes } from '../js/ops.js';
import { parseNum, parseDate, validateRows, aoaToRows, detectHeaderRow } from '../js/data.js';
import { parseRCV, resumenRCV, venceF29, perfilEmpresa } from '../js/sii.js';
import { cuentasPorCobrar, antiguedad, proyeccion } from '../js/cash.js';
import { accionesSemana, semanaKey } from '../js/week.js';
import { sellar, abrir, parseRut, validarMaestra } from '../js/vault.js';

const f = (s) => new Date(`${s}T00:00:00`);

// ---------- Ventas de prueba: 4 productos, 14 meses (oct 2025 – nov 2026) ----------
const MESES = ['2025-10', '2025-11', '2025-12', ...Array.from({ length: 11 }, (_, i) => `2026-${String(i + 1).padStart(2, '0')}`)];
const PROD = [
  ['A1', 'Polera algodón', 'Ropa', 9990, 4500, [40, 42, 45, 50, 48, 52, 55, 60, 58, 62, 65, 70, 72, 75]],
  ['B2', 'Zapatilla running', 'Calzado', 39990, 21000, [10, 12, 11, 13, 12, 14, 15, 13, 16, 17, 15, 18, 19, 20]],
  ['C3', 'Gorro lana', 'Accesorios', 5990, 2000, [30, 28, 25, 20, 15, 10, 8, 5, 3, 2, 1, 0, 0, 0]],
  ['D4', 'Calcetín pack', 'Ropa', 3990, 1500, Array(14).fill(20)],
];
const sales = [];
for (const [sku, producto, categoria, precio, costo, qs] of PROD) {
  qs.forEach((q, i) => {
    const q1 = Math.floor(q / 2), q2 = q - q1;
    for (const [d, qq] of [[5, q1], [20, q2]]) if (qq) sales.push({ fecha: f(`${MESES[i]}-${String(d).padStart(2, '0')}`), sku, producto, categoria, cantidad: qq, precio_unitario: precio, costo_unitario: costo });
  });
}
const stock = [
  { sku: 'A1', producto: 'Polera algodón', stock_actual: 60, costo_unitario: 4500, proveedor: 'Textil', dias_reposicion: 20 },
  { sku: 'B2', producto: 'Zapatilla running', stock_actual: 15, costo_unitario: 21000, proveedor: 'Calzados', dias_reposicion: 45 },
  { sku: 'C3', producto: 'Gorro lana', stock_actual: 120, costo_unitario: 2000, proveedor: 'Textil', dias_reposicion: 20 },
  { sku: 'D4', producto: 'Calcetín pack', stock_actual: 200, costo_unitario: 1500, proveedor: '', dias_reposicion: null },
  { sku: 'E5', producto: 'Bufanda seda', stock_actual: 40, costo_unitario: 7000, proveedor: 'Textil', dias_reposicion: 30 },
];

test('resumen de ventas: totales exactos', () => {
  const s = summarize(sales, stock);
  assert.equal(s.revenue, 18127740);
  assert.equal(s.cost, 8592000);
  assert.equal(s.months.length, 14);
});

test('compra sugerida: demanda ponderada, stock de seguridad y punto de reorden', () => {
  const p = purchasePlan(sales, stock);
  const a1 = p.rows.find((r) => r.sku === 'A1');
  assert.equal(Math.round(a1.demandaMes), 70); // 0,2·65 + 0,3·70 + 0,5·72 (nov incompleto no se usa)
  assert.equal(a1.stockSeguridad, 21);
  assert.equal(a1.puntoReorden, 68);
  assert.equal(a1.comprar, 78);
  assert.equal(p.rows.find((r) => r.sku === 'D4').comprar, 0);
});

test('dejar de pedir: sin ventas o sin movimiento', () => {
  const e = eliminationList(sales, stock);
  assert.deepEqual(e.rows.filter((r) => r.level === 'eliminar').map((r) => r.sku).sort(), ['C3', 'E5']);
  assert.equal(e.rows.find((r) => r.sku === 'D4').level, 'revisar');
});

test('precio sugerido con IVA y comisión', () => {
  assert.equal(Math.round(precioSugerido({ costoNeto: 10000, margen: 0.3, conIva: true }).precio), 17000);
  assert.equal(precioSugerido({ costoNeto: 10000, margen: 0.3, comision: 0.14, conIva: true }).precio.toFixed(2), '22309.71');
  assert.equal(precioSugerido({ costoNeto: 100, margen: 0.8, comision: 0.3 }), null);
});

test('gastos, estado de resultados y punto de equilibrio', () => {
  const g = [{ tipo: 'mensual', monto: 500000, desde: '2026-01' }, { tipo: 'unico', monto: 100000, mes: '2026-03' }, { tipo: 'mensual', monto: 50000, desde: '2026-02', hasta: '2026-04' }];
  assert.equal(totalGastos(g, '2026-03'), 650000);
  assert.equal(gastosFijosMensuales(g), 500000);
  const r = resultadoMensual([{ month: '2026-03', revenue: 1190000, cost: 500000 }], g, { preciosConIva: 1, costosConIva: 0 })[0];
  assert.equal(r.ventasNetas, 1000000);
  assert.equal(r.utilidad, -150000);
  assert.equal(r.ivaDebito, 190000);
  assert.equal(puntoEquilibrio(500000, 0.4, { preciosConIva: 1 }).neto, 1250000);
});

test('simulador de descuentos', () => {
  const r = simularDescuento({ margen: 0.4, descuento: 0.1, ventasMes: 1000000, aumentoEsperado: 0 });
  assert.equal((r.necesario * 100).toFixed(1), '33.3');
  assert.equal(simularDescuento({ margen: 0.2, descuento: 0.25, ventasMes: 1 }).pierde, true);
});

test('pagos a proveedores, WhatsApp y clientes', () => {
  const pg = resumenPagos([{ monto: 100, vence: '2026-12-20' }, { monto: 50, vence: '2026-12-25' }, { monto: 70, vence: '2027-02-01' }, { monto: 999, vence: '2026-12-01', pagado: 'x' }], f('2026-12-23'));
  assert.deepEqual([pg.total, pg.totalVencido, pg.totalSemana], [220, 100, 50]);
  assert.equal(waPhone('9 1234 5678'), '56912345678');
  assert.equal(waPhone('123'), null);
  const c = clientes([{ cliente: 'Ana', fecha: f('2026-12-15'), cantidad: 1, precio_unitario: 1000, producto: 'X' }]);
  assert.equal(c.list[0].seg, 'nuevo');
});

test('lectura de planillas: números chilenos, fechas, títulos arriba y total de línea', () => {
  assert.equal(parseNum('$12.990'), 12990);
  assert.equal(parseNum('1.234,5'), 1234.5);
  assert.equal(parseDate('31-02-2026'), null);
  assert.equal(parseDate('05-10-2025').getMonth(), 9);
  const aoa = [['Reporte de ventas'], [], ['Fecha Doc', 'Producto', 'Unid.', 'Total $'], ['05-10-2025', 'Polera', '2', '19.980']];
  assert.equal(detectHeaderRow(aoa), 2);
  const rows = aoaToRows(aoa);
  const v = validateRows(rows, 'ventas', { fecha: 'Fecha Doc', producto: 'Producto', cantidad: 'Unid.', total: 'Total $' });
  assert.equal(v.ok.length, 1);
  assert.equal(v.ok[0].precio_unitario, 9990);
  assert.equal(v.ok[0].sku, 'Polera');
});

// ---------- RCV del SII inventado ----------
const H_V = ['Nro', 'Tipo Doc', 'Tipo Venta', 'Rut cliente', 'Razon Social', 'Folio', 'Fecha Docto', 'Fecha Reclamo', 'Monto Exento', 'Monto Neto', 'Monto IVA', 'Monto total', 'IVA Retenido Total', 'IVA Retenido Parcial', 'Tipo Docto. Referencia', 'Folio Docto. Referencia'];
const H_C = ['Nro', 'Tipo Doc', 'RUT Proveedor', 'Razon Social', 'Folio', 'Fecha Docto', 'Monto Exento', 'Monto Neto', 'Monto IVA Recuperable', 'Monto Iva No Recuperable', 'Monto Total', 'Codigo Otro Impuesto', 'Valor Otro Impuesto'];
const obj = (H, r) => Object.fromEntries(H.map((h, i) => [h, r[i] ?? '']));
const VENTAS = [
  [1, 33, 'Del Giro', '11111111-1', 'Cliente Uno', 10, '01/12/2026', '', 0, 1000000, 190000, 1190000, 0, 0, '', ''],
  [2, 33, 'Del Giro', '11111111-1', 'Cliente Uno', 11, '05/12/2026', '10/12/2026', 0, 500000, 95000, 595000, 0, 0, '', ''],
  [3, 61, 'Del Giro', '11111111-1', 'Cliente Uno', 5, '11/12/2026', '', 0, 500000, 95000, 595000, 0, 0, 33, 11],
].map((r) => obj(H_V, r));
const COMPRAS = [
  [1, 33, '22222222-2', 'Proveedor Uno', 900, '02/12/2026', 0, 200000, 38000, '', 238000, '', ''],
  [2, 46, '55555555-5', 'Proveedor Extranjero', 7, '03/12/2026', 0, 300000, 57000, '', 300000, 15, 57000],
].map((r) => obj(H_C, r));
const rcvDocs = [...parseRCV(VENTAS, 'RCV_VENTA_X_202612.csv').docs, ...parseRCV(COMPRAS, 'RCV_COMPRA_REGISTRO_X_202612.csv').docs];

test('SII: IVA del F29 con nota de crédito y retención de factura de compra', () => {
  const r = resumenRCV(rcvDocs), u = r.ultimo;
  assert.equal(u.ventasNetas, 1000000);
  assert.equal(u.debito, 190000);
  assert.equal(u.credito, 95000);
  assert.equal(u.retenciones, 57000);
  assert.equal(u.ivaPagar, 152000); // (190.000 − 95.000) + 57.000
  assert.equal(u.reclamos[0].anuladaPor, '5');
  assert.equal(venceF29('202612').toDateString(), new Date(2027, 0, 20).toDateString());
  assert.equal(perfilEmpresa({ rcv: r }).tipo, 'servicios');
});

test('flujo de caja: cuentas por cobrar y proyección que cuadra', () => {
  const cc = cuentasPorCobrar(rcvDocs, [], { plazo: 30, hoy: f('2026-12-26') });
  assert.equal(antiguedad(cc).total, 1190000); // la factura 11 quedó anulada por la NC 5
  const p = proyeccion({ saldo: 500000, hoy: f('2026-12-26'), dias: 90, cobrar: cc, pagar: [{ proveedor: 'P', monto: 800000, vence: '2027-01-05' }], gastos: [{ nombre: 'Sueldo', monto: 600000, tipo: 'mensual', desde: '2026-01' }], diaGastos: 5 });
  const t = p.totales;
  assert.equal(p.final, 500000 + t.cobros - t.pagos - t.iva - t.gastos);
  assert.equal(p.primerNegativo.fecha, '2027-02-05'); // 500.000 + 1.190.000 (31 dic) − 800.000 − 600.000 (5 ene) − 600.000 (5 feb)
});

test('tu semana: prioriza quedarse sin caja y cobros vencidos', () => {
  assert.equal(semanaKey(f('2026-12-26')), '2026-12-21');
  const caja = { tieneSaldo: true, p: { primerNegativo: { fecha: '2027-01-02', saldo: -100000 } }, cobrar: [{ cliente: 'X', saldo: 300000, diasAtraso: 40, vence: '2026-11-16' }], pend: [], ivas: [] };
  const w = accionesSemana({ caja, money: String, fmt: String, hoy: f('2026-12-26') });
  assert.deepEqual(w.items.map((a) => a.id.split(':')[0]), ['cobrar', 'caja']);
});

test('bóveda: cifra, rechaza otra contraseña y valida RUT', async () => {
  const b = await sellar({ empresas: [{ rut: '12345678-5', clave: 'secreta' }] }, 'maestra12345');
  assert.ok(!JSON.stringify(b).includes('secreta'));
  assert.equal((await abrir(b, 'maestra12345')).empresas[0].clave, 'secreta');
  await assert.rejects(() => abrir(b, 'otra1234567'));
  assert.ok(parseRut('12.345.678-5'));
  assert.equal(parseRut('12345678-1'), null);
  assert.ok(validarMaestra('corta'));
});
