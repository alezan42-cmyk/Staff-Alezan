// Écrivain XLSX minimal avec mise en forme (titre coloré, en-têtes, lignes alternées, bordures, filtres, volets figés).
// Pourquoi ne pas utiliser SheetJS : sa version communautaire ne sait pas écrire les styles. Ici : aucune dépendance,
// un fichier .xlsx n'étant qu'un zip de petits fichiers XML (zip « stocké », sans compression, largement suffisant).
//
// Feuille : { title, subtitle?, columns: [{ header, width, align?: 'left'|'center'|'right' }], rows: [[cellule…]], tab?: 'RRGGBB' }
// Cellule : texte, nombre, ou { v, s } avec s ∈ 'bad' | 'good' | 'warn' | 'muted' pour colorer la case.

const DEFAULT_COLORS = { title: '173F2E', header: '2F7D52', zebra: 'EEF5F0', line: 'C9D4CD' };

const xmlEscape = value => String(value ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function columnName(index) {
  let n = index + 1, name = '';
  while (n > 0) { const r = (n - 1) % 26; name = String.fromCharCode(65 + r) + name; n = Math.floor((n - 1) / 26); }
  return name;
}

// Excel : 31 caractères max, sans [ ] : * ? / \ ; deux feuilles ne peuvent pas porter le même nom.
export function safeSheetName(name, used = new Set()) {
  const base = String(name || 'Feuille').replace(/[\[\]:*?/\\]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 31) || 'Feuille';
  let candidate = base, n = 2;
  while (used.has(candidate.toLowerCase())) { const suffix = ` ${n++}`; candidate = base.slice(0, 31 - suffix.length) + suffix; }
  used.add(candidate.toLowerCase());
  return candidate;
}

// Styles : index fixes, référencés par les cellules ci-dessous.
const XF = { base: 0, title: 1, subtitle: 2, header: 3, textA: 4, textB: 5, centerA: 6, centerB: 7, rightA: 8, rightB: 9, bad: 10, good: 11, warn: 12, muted: 13 };

function stylesXml(c) {
  const fills = [null, null, c.title, c.header, c.zebra, 'FBE4E4', 'E3F3E8', 'FDF0DC'];
  const fillXml = fills.map((color, i) => (i === 0 ? '<fill><patternFill patternType="none"/></fill>' : i === 1 ? '<fill><patternFill patternType="gray125"/></fill>' : `<fill><patternFill patternType="solid"><fgColor rgb="FF${color}"/><bgColor indexed="64"/></patternFill></fill>`)).join('');
  const font = (opts = '', color = '1F2A24', size = 11) => `<font>${opts}<sz val="${size}"/><color rgb="FF${color}"/><name val="Calibri"/><family val="2"/></font>`;
  const fonts = [font(), font('<b/>', 'FFFFFF', 16), font('<i/>', '5B6B63', 10), font('<b/>', 'FFFFFF'), font('<b/>', '9B1C1C'), font('<b/>', '1E6B3A'), font('<b/>', '9A5B00'), font('', '6B7872')].join('');
  const border = `<border><left style="thin"><color rgb="FF${c.line}"/></left><right style="thin"><color rgb="FF${c.line}"/></right><top style="thin"><color rgb="FF${c.line}"/></top><bottom style="thin"><color rgb="FF${c.line}"/></bottom><diagonal/></border>`;
  const xf = (font, fill, borderId, h, wrap = true, v = 'center') => `<xf numFmtId="0" fontId="${font}" fillId="${fill}" borderId="${borderId}" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="${h}" vertical="${v}" wrapText="${wrap ? 1 : 0}"/></xf>`;
  const xfs = [
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>',
    xf(1, 2, 0, 'left', false), xf(2, 0, 0, 'left', false), xf(3, 3, 1, 'center'),
    xf(0, 0, 1, 'left'), xf(0, 4, 1, 'left'), xf(0, 0, 1, 'center'), xf(0, 4, 1, 'center'), xf(0, 0, 1, 'right'), xf(0, 4, 1, 'right'),
    xf(4, 5, 1, 'center'), xf(5, 6, 1, 'center'), xf(6, 7, 1, 'center'), xf(7, 0, 1, 'left')
  ].join('');
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="8">${fonts}</fonts><fills count="8">${fillXml}</fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border>${border}</borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="14">${xfs}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
}

function cellXml(ref, value, style) {
  if (value === null || value === undefined || value === '') return `<c r="${ref}" s="${style}"/>`;
  if (typeof value === 'number' && Number.isFinite(value)) return `<c r="${ref}" s="${style}"><v>${value}</v></c>`;
  return `<c r="${ref}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${xmlEscape(value)}</t></is></c>`;
}

const SEMANTIC = { bad: XF.bad, good: XF.good, warn: XF.warn, muted: XF.muted };

function sheetXml(sheet) {
  const cols = sheet.columns, lastCol = columnName(cols.length - 1);
  const hasSubtitle = Boolean(sheet.subtitle);
  const headerRow = hasSubtitle ? 3 : 2;
  const rows = [];
  rows.push(`<row r="1" ht="30" customHeight="1">${cellXml('A1', sheet.title, XF.title)}${cols.slice(1).map((_, i) => cellXml(`${columnName(i + 1)}1`, '', XF.title)).join('')}</row>`);
  if (hasSubtitle) rows.push(`<row r="2" ht="18" customHeight="1">${cellXml('A2', sheet.subtitle, XF.subtitle)}</row>`);
  rows.push(`<row r="${headerRow}" ht="24" customHeight="1">${cols.map((col, i) => cellXml(`${columnName(i)}${headerRow}`, col.header, XF.header)).join('')}</row>`);
  sheet.rows.forEach((row, index) => {
    const r = headerRow + 1 + index, odd = index % 2 === 1;
    const cells = cols.map((col, i) => {
      const raw = row[i], semantic = raw && typeof raw === 'object' ? raw.s : null, value = raw && typeof raw === 'object' ? raw.v : raw;
      const align = col.align || (typeof value === 'number' ? 'center' : 'left');
      const base = align === 'center' ? (odd ? XF.centerB : XF.centerA) : align === 'right' ? (odd ? XF.rightB : XF.rightA) : (odd ? XF.textB : XF.textA);
      return cellXml(`${columnName(i)}${r}`, value, SEMANTIC[semantic] ?? base);
    }).join('');
    rows.push(`<row r="${r}">${cells}</row>`);
  });
  const lastRow = headerRow + Math.max(1, sheet.rows.length);
  const merges = cols.length > 1 ? `<mergeCells count="${hasSubtitle ? 2 : 1}"><mergeCell ref="A1:${lastCol}1"/>${hasSubtitle ? `<mergeCell ref="A2:${lastCol}2"/>` : ''}</mergeCells>` : '';
  const widths = cols.map((col, i) => `<col min="${i + 1}" max="${i + 1}" width="${Math.max(6, Number(col.width) || 16)}" customWidth="1"/>`).join('');
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetPr>${sheet.tab ? `<tabColor rgb="FF${sheet.tab}"/>` : ''}<pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="A1:${lastCol}${lastRow}"/><sheetViews><sheetView workbookViewId="0" showGridLines="0"><pane ySplit="${headerRow}" topLeftCell="A${headerRow + 1}" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="18"/><cols>${widths}</cols><sheetData>${rows.join('')}</sheetData>${sheet.rows.length ? `<autoFilter ref="A${headerRow}:${lastCol}${lastRow}"/>` : ''}${merges}<pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="${sheet.landscape === false ? 'portrait' : 'landscape'}" fitToWidth="1" fitToHeight="0"/><headerFooter><oddFooter>&amp;L${xmlEscape(sheet.title)}&amp;RPage &amp;P / &amp;N</oddFooter></headerFooter></worksheet>`;
}

// ── Zip « stocké » ───────────────────────────────────────────────────────────
const CRC_TABLE = (() => { const table = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; table[n] = c >>> 0; } return table; })();
export function crc32(bytes) { let c = 0xFFFFFFFF; for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }

export function zipStore(files, date = new Date()) {
  const encoder = new TextEncoder();
  const dosTime = (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1);
  const dosDate = ((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
  const parts = [], central = [];
  let offset = 0;
  for (const [name, content] of files) {
    const nameBytes = encoder.encode(name), data = typeof content === 'string' ? encoder.encode(content) : content, crc = crc32(data);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true); local.setUint16(4, 20, true); local.setUint16(6, 0x0800, true); local.setUint16(8, 0, true);
    local.setUint16(10, dosTime, true); local.setUint16(12, dosDate, true); local.setUint32(14, crc, true);
    local.setUint32(18, data.length, true); local.setUint32(22, data.length, true); local.setUint16(26, nameBytes.length, true); local.setUint16(28, 0, true);
    parts.push(new Uint8Array(local.buffer), nameBytes, data);
    const entry = new DataView(new ArrayBuffer(46));
    entry.setUint32(0, 0x02014b50, true); entry.setUint16(4, 20, true); entry.setUint16(6, 20, true); entry.setUint16(8, 0x0800, true); entry.setUint16(10, 0, true);
    entry.setUint16(12, dosTime, true); entry.setUint16(14, dosDate, true); entry.setUint32(16, crc, true);
    entry.setUint32(20, data.length, true); entry.setUint32(24, data.length, true); entry.setUint16(28, nameBytes.length, true);
    entry.setUint32(42, offset, true);
    central.push(new Uint8Array(entry.buffer), nameBytes);
    offset += 30 + nameBytes.length + data.length;
  }
  const centralSize = central.reduce((n, p) => n + p.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, centralSize, true); end.setUint32(16, offset, true);
  const all = [...parts, ...central, new Uint8Array(end.buffer)];
  const out = new Uint8Array(all.reduce((n, p) => n + p.length, 0));
  let at = 0; for (const p of all) { out.set(p, at); at += p.length; }
  return out;
}

// Construit le classeur. options.colors remplace la palette ; options.creator = nom du staff.
export function buildXlsx(sheets, { colors = {}, creator = 'Staff', date = new Date() } = {}) {
  const palette = { ...DEFAULT_COLORS, ...colors };
  const used = new Set();
  const named = sheets.map(sheet => ({ ...sheet, name: safeSheetName(sheet.title, used) }));
  const files = [
    ['[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>${named.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`],
    ['_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>'],
    ['docProps/core.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:creator>${xmlEscape(creator)}</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${date.toISOString().replace(/\.\d+Z$/, 'Z')}</dcterms:created></cp:coreProperties>`],
    ['xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView/></bookViews><sheets>${named.map((s, i) => `<sheet name="${xmlEscape(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${named.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${named.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', stylesXml(palette)],
    ...named.map((s, i) => [`xl/worksheets/sheet${i + 1}.xml`, sheetXml({ ...s, tab: s.tab || palette.header })])
  ];
  return zipStore(files, date);
}

export const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

// Télécharge le classeur dans le navigateur.
export function downloadXlsx(sheets, fileName, options) {
  const blob = new Blob([buildXlsx(sheets, options)], { type: XLSX_MIME });
  const url = URL.createObjectURL(blob), link = document.createElement('a');
  link.href = url; link.download = fileName; document.body.appendChild(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
