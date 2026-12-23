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
      fecha: { req: true, type: 'date', alias: ['fecha', 'date', 'fecha_venta', 'dia'] },
      sku: { req: true, type: 'text', alias: ['sku', 'codigo', 'cod', 'id_producto', 'codigo_producto'] },
      producto: { req: true, type: 'text', alias: ['producto', 'nombre', 'descripcion', 'articulo', 'item'] },
      categoria: { req: false, type: 'text', alias: ['categoria', 'category', 'familia', 'rubro'] },
      cantidad: { req: true, type: 'num', alias: ['cantidad', 'unidades', 'qty', 'cant'] },
      precio_unitario: { req: true, type: 'num', alias: ['precio_unitario', 'precio', 'precio_venta', 'pvp', 'valor_unitario'] },
      costo_unitario: { req: false, type: 'num', alias: ['costo_unitario', 'costo', 'cost'] },
      boleta: { req: false, type: 'text', alias: ['boleta', 'n_boleta', 'ticket', 'factura', 'documento', 'id_venta'] },
      sucursal: { req: false, type: 'text', alias: ['sucursal', 'tienda', 'local', 'comuna', 'region', 'canal'] },
      cliente: { req: false, type: 'text', alias: ['cliente', 'nombre_cliente', 'rut', 'rut_cliente', 'customer', 'email_cliente', 'comprador'] },
    },
  },
  stock: {
    label: 'Stock',
    fields: {
      sku: { req: true, type: 'text', alias: ['sku', 'codigo', 'cod', 'id_producto', 'codigo_producto'] },
      producto: { req: false, type: 'text', alias: ['producto', 'nombre', 'descripcion', 'articulo'] },
      categoria: { req: false, type: 'text', alias: ['categoria', 'familia', 'rubro'] },
      stock_actual: { req: true, type: 'num', alias: ['stock_actual', 'stock', 'existencia', 'existencias', 'inventario', 'unidades'] },
      costo_unitario: { req: false, type: 'num', alias: ['costo_unitario', 'costo', 'cost', 'precio_compra'] },
      proveedor: { req: false, type: 'text', alias: ['proveedor', 'supplier'] },
      dias_reposicion: { req: false, type: 'num', alias: ['dias_reposicion', 'lead_time', 'dias_entrega', 'tiempo_reposicion'] },
    },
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
  const missing = Object.entries(schema.fields).filter(([f, d]) => d.req && !map[f]).map(([f]) => f);
  return { map, missing };
}

// rows: array de objetos {encabezado: valor}
export function validateRows(rows, kind) {
  const schema = SCHEMAS[kind];
  const headers = rows.length ? Object.keys(rows[0]) : [];
  const { map, missing } = mapHeaders(headers, schema);
  if (missing.length) return { ok: [], errors: [], missing, map };
  const ok = [], errors = [];
  rows.forEach((raw, i) => {
    const rec = {}, errs = [];
    const empty = Object.values(raw).every((v) => String(v ?? '').trim() === '');
    if (empty) return;
    for (const [field, def] of Object.entries(schema.fields)) {
      const v = map[field] ? raw[map[field]] : undefined;
      const blank = v == null || String(v).trim() === '';
      if (blank) { if (def.req) errs.push(`falta ${field}`); else rec[field] = null; continue; }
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
    if (errs.length) errors.push({ row: i + 2, msg: errs.join('; ') });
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
  return XLSX.utils.sheet_to_json(ws, { defval: '', raw: true });
}

// Serialización para guardar (fechas → ISO)
export const serialize = (rows) => rows.map((r) => (r.fecha ? { ...r, fecha: isoDate(r.fecha) } : r));
export const deserialize = (rows) => rows.map((r) => (r.fecha ? { ...r, fecha: parseDate(r.fecha) } : r));
const isoDate = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
