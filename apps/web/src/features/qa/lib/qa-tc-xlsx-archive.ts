const EOCD_SIGNATURE = 0x06054b50;
const CENTRAL_SIGNATURE = 0x02014b50;
const LOCAL_SIGNATURE = 0x04034b50;
const EOCD_MIN = 22;
const COMMENT_MAX = 65_535;
const CENTRAL_MIN = 46;
const LOCAL_MIN = 30;
const METHOD_OFFSET = 10;
const COMPRESSED_OFFSET = 20;
const NAME_LENGTH_OFFSET = 28;
const EXTRA_LENGTH_OFFSET = 30;
const COMMENT_LENGTH_OFFSET = 32;
const LOCAL_OFFSET = 42;
const LOCAL_NAME_LENGTH_OFFSET = 26;
const LOCAL_EXTRA_LENGTH_OFFSET = 28;
const ENTRY_COUNT_OFFSET = 10;
const DIRECTORY_OFFSET = 16;
const STORED = 0;
const DEFLATED = 8;

export interface ZipEntry {
  name: string;
  method: number;
  compressed: number;
  local: number;
}

function findEocd(view: DataView): number {
  const lowest = Math.max(0, view.byteLength - EOCD_MIN - COMMENT_MAX);
  for (let offset = view.byteLength - EOCD_MIN; offset >= lowest; offset -= 1) {
    if (view.getUint32(offset, true) === EOCD_SIGNATURE) {
      return offset;
    }
  }
  return -1;
}

function readEntry(
  view: DataView,
  bytes: Uint8Array,
  offset: number,
): ZipEntry {
  const nameLength = view.getUint16(offset + NAME_LENGTH_OFFSET, true);
  const start = offset + CENTRAL_MIN;
  return {
    name: new TextDecoder().decode(bytes.subarray(start, start + nameLength)),
    method: view.getUint16(offset + METHOD_OFFSET, true),
    compressed: view.getUint32(offset + COMPRESSED_OFFSET, true),
    local: view.getUint32(offset + LOCAL_OFFSET, true),
  };
}

function nextEntry(view: DataView, offset: number): number {
  return (
    offset +
    CENTRAL_MIN +
    view.getUint16(offset + NAME_LENGTH_OFFSET, true) +
    view.getUint16(offset + EXTRA_LENGTH_OFFSET, true) +
    view.getUint16(offset + COMMENT_LENGTH_OFFSET, true)
  );
}

/** 중앙 디렉터리의 ZIP 항목 목록 */
export function zipEntries(bytes: ArrayBuffer): ZipEntry[] {
  const view = new DataView(bytes);
  const eocd = bytes.byteLength < EOCD_MIN ? -1 : findEocd(view);
  if (eocd < 0) {
    return [];
  }
  const count = view.getUint16(eocd + ENTRY_COUNT_OFFSET, true);
  const entries: ZipEntry[] = [];
  let offset = view.getUint32(eocd + DIRECTORY_OFFSET, true);
  for (let index = 0; index < count; index += 1) {
    if (
      offset + CENTRAL_MIN > view.byteLength ||
      view.getUint32(offset, true) !== CENTRAL_SIGNATURE
    ) {
      return entries;
    }
    entries.push(readEntry(view, new Uint8Array(bytes), offset));
    offset = nextEntry(view, offset);
  }
  return entries;
}

async function inflate(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([data as BlobPart])
    .stream()
    .pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** ZIP 항목의 압축을 푼 내용, 지원하지 않는 방식은 null */
export async function zipEntryBytes(
  bytes: ArrayBuffer,
  entry: ZipEntry,
): Promise<Uint8Array | null> {
  const view = new DataView(bytes);
  if (
    entry.local + LOCAL_MIN > view.byteLength ||
    view.getUint32(entry.local, true) !== LOCAL_SIGNATURE
  ) {
    return null;
  }
  const start =
    entry.local +
    LOCAL_MIN +
    view.getUint16(entry.local + LOCAL_NAME_LENGTH_OFFSET, true) +
    view.getUint16(entry.local + LOCAL_EXTRA_LENGTH_OFFSET, true);
  const data = new Uint8Array(bytes, start, entry.compressed);
  if (entry.method === STORED) {
    return data;
  }
  return entry.method === DEFLATED ? inflate(data) : null;
}

export async function zipEntryText(
  bytes: ArrayBuffer,
  entries: readonly ZipEntry[],
  name: string,
): Promise<string | null> {
  const entry = entries.find((item) => item.name === name);
  const data = entry ? await zipEntryBytes(bytes, entry) : null;
  return data ? new TextDecoder().decode(data) : null;
}
