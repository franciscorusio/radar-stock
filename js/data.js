// =============================================================
// StockRadar · Lectura y validación de planillas (Excel / CSV)
// Las filas con errores se informan y NO se usan en los cálculos.
// =============================================================

const norm = (s) => String(s ?? '').trim().toLowerCase()
  .normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');

// Nombres de columna aceptados (sinónimos) → campo interno
export const SCHEMAS = {
  ventas: {
    label: 'Ventas',
    fields: {
      fecha: { req: true, type: 'date', label: 'Fecha de la venta', alias: ['fecha', 'date', 'fecha_venta', 'dia', 'fecha_emision', 'fecha_documento', 'fecha_docto', 'fecha_doc', 'fecha_de_venta'] },
      sku: { req: false, type: 'text', label: 'Código del producto (si no hay, uso el nombre)', alias: ['sku', 'codigo', 'cod', 'id_producto', 'codigo_producto', 'cod_producto', 'codigo_interno', 'ref', 'referencia'] },
      producto: { req: true, type: 'text', label: 'Nombre del producto', alias: ['producto', 'nombre', 'descripcion', 'articulo', 'item', 'detalle', 'nombre_producto', 'glosa', 'descripcion_articulo', 'descripcion_producto'] },
      categoria: { req: false, type: 'text', label: 'Categoría', alias: ['categoria', 'category', 'familia', 'rubro', 'linea', 'tipo_producto'] },
      cantidad: { req: true, type: 'num', label: 'Cantidad vendida', alias: ['cantidad', 'unidades', 'qty', 'cant', 'cantidad_vendida', 'unid'] },
      precio_unitario: { req: false, type: 'num', label: 'Precio unitario (o usa el total de la línea)', alias: ['precio_unitario', 'precio', 'precio_venta', 'pvp', 'valor_unitario', 'p_unitario', 'precio_unit'] },
      total: { req: false, type: 'num', label: 'Total de la línea (cantidad × precio)', alias: ['total', 'monto', 'total_linea', 'subtotal', 'venta', 'monto_total', 'total_venta', 'importe', 'total_bruto'] },
      costo_unitario: { req: false, type: 'num', label: 'Costo unitario', alias: ['costo_unitario', 'costo', 'cost', 'costo_unit', 'precio_costo'] },
      boleta: { req: false, type: 'text', label: 'N° de boleta o documento', alias: ['boleta', 'n_boleta', 'ticket', 'factura', 'documento', 'id_venta', 'folio', 'n_documento', 'numero_documento', 'n_doc', 'no_doc', 'nro_doc', 'nro_documento', 'numero'] },
      sucursal: { req: false, type: 'text', label: 'Sucursal o local', alias: ['sucursal', 'tienda', 'local', 'comuna', 'region', 'canal', 'bodega'] },
      cliente: { req: false, type: 'text', label: 'Cliente (nombre, RUT o correo)', alias: ['cliente', 'nombre_cliente', 'rut', 'rut_cliente', 'customer', 'email_cliente', 'comprador', 'razon_social'] },
    },
    // Obligatorio: fecha, producto, cantidad y (precio unitario o total de la línea)
    faltan: (m) => [...['fecha', 'producto', 'cantidad'].filter((f) => !m[f]), ...(m.precio_unitario || m.total ? [] : ['precio_unitario'])],
  },
  stock: {
    label: 'Stock',
    fields: {
      sku: { req: false, type: 'text', label: 'Código del producto (si no hay, uso el nombre)', alias: ['sku', 'codigo', 'cod', 'id_producto', 'codigo_producto', 'cod_producto', 'codigo_interno', 'ref', 'referencia'] },
      producto: { req: false, type: 'text', label: 'Nombre del producto', alias: ['producto', 'nombre', 'descripcion', 'articulo', 'detalle', 'nombre_producto', 'glosa'] },
      categoria: { req: false, type: 'text', label: 'Categoría', alias: ['categoria', 'familia', 'rubro', 'linea'] },
      stock_actual: { req: true, type: 'num', label: 'Stock actual (unidades)', alias: ['stock_actual', 'stock', 'existencia', 'existencias', 'inventario', 'unidades', 'saldo', 'cantidad', 'disponible', 'stock_disponible'] },
      costo_unitario: { req: false, type: 'num', label: 'Costo unitario', alias: ['costo_unitario', 'costo', 'cost', 'precio_compra', 'costo_unit', 'precio_costo', 'costo_promedio'] },
      proveedor: { req: false, type: 'text', label: 'Proveedor', alias: ['proveedor', 'supplier', 'marca_proveedor'] },
      dias_reposicion: { req: false, type: 'num', label: 'Días de reposición', alias: ['dias_reposicion', 'lead_time', 'dias_entrega', 'tiempo_reposicion', 'plazo_entrega'] },
    },
    // Obligatorio: stock actual y (código o nombre del producto)
    faltan: (m) => [...(m.stock_actual ? [] : ['stock_actual']), ...(m.sku || m.producto ? [] : ['sku'])],
  },
};

// Convierte número en formato chileno ("1.234,5" / "$12.990") o estándar
export function parseNum(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  let s = String(v ?? '').trim().replace(/[$\s]/g, '').replace(/clp/i, '');
  if (!s) return null;
  if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^-?\d+,\d+$/.test(s)) s = s.replace(',', '.');
  else if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, '');
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

// Fechas: Date de Excel, serial numérico, dd-mm-aaaa, dd/mm/aaaa, aaaa-mm-dd
export function parseDate(v) {
  if (v instanceof Date && !isNaN(v)) return new Date(v.getFullYear(), v.getMonth(), v.getDate());
  if (typeof v === 'number' && v > 20000 && v < 80000) {
    const d = new Date(Date.UTC(1899, 11, 30) + v * 86400000);
    return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  }
  const s = String(v ?? '').trim();
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (m) return valid(+m[1], +m[2], +m[3]);
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/);
  if (m) return valid(m[3].length === 2 ? 2000 + +m[3] : +m[3], +m[2], +m[1]);
  return null;
}
function valid(y, mo, d) {
  const dt = new Date(y, mo - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === mo - 1 && dt.getDate() === d ? dt : null;
}

export function mapHeaders(headers, schema) {
  const map = {};
  const normed = headers.map(norm);
  for (const [field, def] of Object.entries(schema.fields)) {
    const i = normed.findIndex((h) => def.alias.includes(h));
    if (i >= 0) map[field] = headers[i];
  }
  return { map, missing: schema.faltan(map) };
}

// rows: array de objetos {encabezado: valor}. forced: mapeo elegido por el usuario {campo: encabezado}
export function validateRows(rows, kind, forced = null) {
  const schema = SCHEMAS[kind];
  const headers = rows.length ? Object.keys(rows[0]) : [];
  const map = forced ? Object.fromEntries(Object.entries(forced).filter(([, h]) => h && headers.includes(h))) : mapHeaders(headers, schema).map;
  const missing = schema.faltan(map);
  const base = (rows.headerRow || 0) + 2;
  if (missing.length) return { ok: [], errors: [], missing, map };
  const ok = [], errors = [];
  rows.forEach((raw, i) => {
    const rec = {}, errs = [];
    const empty = Object.values(raw).every((v) => String(v ?? '').trim() === '');
    if (empty) return;
    for (const [field, def] of Object.entries(schema.fields)) {
      const v = map[field] ? raw[map[field]] : undefined;
      const blank = v == null || String(v).trim() === '';
      if (blank) { if (def.req) errs.push(`falta ${def.label.split(' (')[0].toLowerCase()}`); else rec[field] = null; continue; }
      if (def.type === 'num') {
        const n = parseNum(v);
        if (n == null) errs.push(`${field} no es número ("${v}")`);
        else if (n < 0) errs.push(`${field} negativo`);
        else rec[field] = n;
      } else if (def.type === 'date') {
        const d = parseDate(v);
        if (!d) errs.push(`fecha inválida ("${v}")`);
        else if (d > new Date()) errs.push('fecha futura');
        else rec[field] = d;
      } else rec[field] = String(v).trim();
    }
    // Derivados: precio desde el total de la línea; código desde el nombre (y viceversa)
    if (!errs.length && kind === 'ventas') {
      if (rec.precio_unitario == null) {
        if (rec.total != null && rec.cantidad > 0) rec.precio_unitario = Math.round((rec.total / rec.cantidad) * 100) / 100;
        else errs.push('falta precio unitario o total');
      }
      if (!rec.sku) rec.sku = rec.producto;
      delete rec.total;
    }
    if (!errs.length && kind === 'stock') {
      if (!rec.sku && !rec.producto) errs.push('falta código o nombre del producto');
      else { if (!rec.sku) rec.sku = rec.producto; if (!rec.producto) rec.producto = rec.sku; }
    }
    if (errs.length) errors.push({ row: base + i, msg: errs.join('; ') });
    else ok.push(rec);
  });
  return { ok, errors, missing: [], map };
}

// Texto CSV (por ejemplo, el que entrega el conector del SII) → filas
export function rowsFromCsvText(text) {
  const t = String(text || '').replace(/^\uFEFF/, '');
  if (!t.trim()) return [];
  const first = t.split(/\r?\n/, 1)[0];
  const FS = (first.match(/;/g) || []).length > (first.match(/,/g) || []).length ? ';' : ',';
  // eslint-disable-next-line no-undef
  const wb = XLSX.read(t, { type: 'string', raw: true, FS });
  // eslint-disable-next-line no-undef
  return XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '', raw: true });
}

export async function readFile(file) {
  const buf = await file.arrayBuffer();
  let wb;
  if (/\.(csv|txt|tsv)$/i.test(file.name)) {
    // CSV: decodificamos nosotros (UTF-8 o Windows-1252, típico de Excel en Chile)
    // y pedimos texto crudo, para que fechas dd-mm-aaaa y montos "$9.990" se interpreten en formato chileno.
    let text;
    try { text = new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch { text = new TextDecoder('windows-1252').decode(buf); }
    text = text.replace(/^﻿/, '');
    const first = text.split(/\r?\n/, 1)[0];
    const FS = (first.match(/;/g) || []).length > (first.match(/,/g) || []).length ? ';' : first.includes('\t') ? '\t' : ',';
    // eslint-disable-next-line no-undef
    wb = XLSX.read(text, { type: 'string', raw: true, FS });
  } else {
    // eslint-disable-next-line no-undef
    wb = XLSX.read(buf, { type: 'array', cellDates: true });
  }
  const ws = wb.Sheets[wb.SheetNames[0]];
  // eslint-disable-next-line no-undef
  return aoaToRows(XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', raw: true, blankrows: false }));
}

// Muchas planillas traen el nombre de la empresa o un título arriba: busca la fila de títulos.
export function detectHeaderRow(aoa) {
  const ancho = Math.max(0, ...aoa.slice(0, 30).map((r) => r.filter((c) => String(c ?? '').trim() !== '').length));
  for (let i = 0; i < Math.min(15, aoa.length - 1); i++) {
    const celdas = aoa[i].filter((c) => String(c ?? '').trim() !== '');
    const textos = celdas.filter((c) => typeof c === 'string' && !/^[\d.,$\s-]+$/.test(c));
    if (celdas.length >= Math.max(2, Math.ceil(ancho * 0.6)) && textos.length >= celdas.length * 0.7) return i;
  }
  return 0;
}
export function aoaToRows(aoa, headerRow = detectHeaderRow(aoa)) {
  if (!aoa.length) return [];
  const usados = {};
  const heads = (aoa[headerRow] || []).map((h, i) => {
    let n = String(h ?? '').trim() || `Columna ${i + 1}`;
    if (usados[n]) n = `${n} (${++usados[n]})`; else usados[n] = 1;
    return n;
  });
  const rows = aoa.slice(headerRow + 1).map((r) => Object.fromEntries(heads.map((h, i) => [h, r[i] ?? ''])));
  rows.headerRow = headerRow;
  rows.aoa = aoa;
  return rows;
}

// Serialización para guardar (fechas → ISO)
export const serialize = (rows) => rows.map((r) => (r.fecha ? { ...r, fecha: isoDate(r.fecha) } : r));
export const deserialize = (rows) => rows.map((r) => (r.fecha ? { ...r, fecha: parseDate(r.fecha) } : r));
const isoDate = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
