const LOCAL_SIGNATURE = 0x04034b50;
const CENTRAL_SIGNATURE = 0x02014b50;
const EOCD_SIGNATURE = 0x06054b50;
const LOCAL_HEADER = 30;
const CENTRAL_HEADER = 46;
const EOCD_SIZE = 22;
const VERSION = 20;
const STORED = 0;
const CRC_INIT = 0xffffffff;
const CRC_POLYNOMIAL = 0xedb88320;
const BITS_PER_BYTE = 8;
const UPPERCASE_A = 65;
const ALPHABET_SIZE = 26;
const LOCAL = {
  version: 4,
  method: 8,
  crc: 14,
  compressed: 18,
  size: 22,
  name: 26,
};
const CENTRAL = {
  made: 4,
  version: 6,
  crc: 16,
  compressed: 20,
  size: 24,
  name: 28,
  local: 42,
};
const EOCD = { diskCount: 8, count: 10, size: 12, offset: 16 };

function crc32(bytes: Uint8Array): number {
  let crc = CRC_INIT;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < BITS_PER_BYTE; bit += 1) {
      crc = crc & 1 ? (crc >>> 1) ^ CRC_POLYNOMIAL : crc >>> 1;
    }
  }
  return (crc ^ CRC_INIT) >>> 0;
}

function escapeXml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function columnName(index: number): string {
  let n = index;
  let name = '';
  do {
    name = String.fromCharCode(UPPERCASE_A + (n % ALPHABET_SIZE)) + name;
    n = Math.floor(n / ALPHABET_SIZE) - 1;
  } while (n >= 0);
  return name;
}

function cellXml(cell: string, ref: string): string {
  if (cell === '') {
    return '';
  }
  return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(cell)}</t></is></c>`;
}

function sheetXml(rows: readonly (readonly string[])[]): string {
  const body = rows
    .map(
      (row, rowIndex) =>
        `<row r="${rowIndex + 1}">${row
          .map((cell, column) =>
            cellXml(cell, `${columnName(column)}${rowIndex + 1}`),
          )
          .join('')}</row>`,
    )
    .join('');
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${body}</sheetData></worksheet>`;
}

export interface QaTcXlsxWriteSheet {
  name: string;
  rows: readonly (readonly string[])[];
}

function workbookFiles(sheets: readonly QaTcXlsxWriteSheet[]) {
  const files: Record<string, string> = {
    '_rels/.rels':
      '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
  };
  const entries = sheets.map((sheet, index) => {
    const id = `rId${index + 1}`;
    files[`xl/worksheets/sheet${index + 1}.xml`] = sheetXml(sheet.rows);
    return {
      sheet: `<sheet name="${escapeXml(sheet.name)}" sheetId="${index + 1}" r:id="${id}"/>`,
      relation: `<Relationship Id="${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${index + 1}.xml"/>`,
      type: `<Override PartName="/xl/worksheets/sheet${index + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`,
    };
  });
  files['[Content_Types].xml'] =
    `<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${entries.map((entry) => entry.type).join('')}</Types>`;
  files['xl/workbook.xml'] =
    `<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${entries.map((entry) => entry.sheet).join('')}</sheets></workbook>`;
  files['xl/_rels/workbook.xml.rels'] =
    `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${entries.map((entry) => entry.relation).join('')}</Relationships>`;
  return files;
}

/** 압축하지 않은 TC xlsx 바이트 */
export function qaTcXlsxBytes(
  sheets: readonly QaTcXlsxWriteSheet[],
): Uint8Array {
  const encoder = new TextEncoder();
  const entries = Object.entries(workbookFiles(sheets)).map(([name, text]) => ({
    name: encoder.encode(name),
    data: encoder.encode(text),
  }));
  const localSize = entries.reduce(
    (sum, entry) => sum + LOCAL_HEADER + entry.name.length + entry.data.length,
    0,
  );
  const centralSize = entries.reduce(
    (sum, entry) => sum + CENTRAL_HEADER + entry.name.length,
    0,
  );
  const output = new Uint8Array(localSize + centralSize + EOCD_SIZE);
  const view = new DataView(output.buffer);
  const offsets: number[] = [];
  let offset = 0;
  for (const entry of entries) {
    offsets.push(offset);
    view.setUint32(offset, LOCAL_SIGNATURE, true);
    view.setUint16(offset + LOCAL.version, VERSION, true);
    view.setUint16(offset + LOCAL.method, STORED, true);
    view.setUint32(offset + LOCAL.crc, crc32(entry.data), true);
    view.setUint32(offset + LOCAL.compressed, entry.data.length, true);
    view.setUint32(offset + LOCAL.size, entry.data.length, true);
    view.setUint16(offset + LOCAL.name, entry.name.length, true);
    output.set(entry.name, offset + LOCAL_HEADER);
    output.set(entry.data, offset + LOCAL_HEADER + entry.name.length);
    offset += LOCAL_HEADER + entry.name.length + entry.data.length;
  }
  const directory = offset;
  entries.forEach((entry, index) => {
    view.setUint32(offset, CENTRAL_SIGNATURE, true);
    view.setUint16(offset + CENTRAL.made, VERSION, true);
    view.setUint16(offset + CENTRAL.version, VERSION, true);
    view.setUint32(offset + CENTRAL.crc, crc32(entry.data), true);
    view.setUint32(offset + CENTRAL.compressed, entry.data.length, true);
    view.setUint32(offset + CENTRAL.size, entry.data.length, true);
    view.setUint16(offset + CENTRAL.name, entry.name.length, true);
    view.setUint32(offset + CENTRAL.local, offsets[index] ?? 0, true);
    output.set(entry.name, offset + CENTRAL_HEADER);
    offset += CENTRAL_HEADER + entry.name.length;
  });
  view.setUint32(offset, EOCD_SIGNATURE, true);
  view.setUint16(offset + EOCD.diskCount, entries.length, true);
  view.setUint16(offset + EOCD.count, entries.length, true);
  view.setUint32(offset + EOCD.size, centralSize, true);
  view.setUint32(offset + EOCD.offset, directory, true);
  return output;
}
