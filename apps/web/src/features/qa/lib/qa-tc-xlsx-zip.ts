/** xlsx 파일 크기 상한 8 MiB */
export const QA_TC_XLSX_MAX_BYTES = 8_388_608;
/** 압축 해제 후 전체 크기 상한 32 MiB */
export const QA_TC_XLSX_UNPACKED_MAX_BYTES = 33_554_432;
const ENTRY_LIMIT = 2_000;

const EOCD_SIGNATURE = 0x06054b50;
const CENTRAL_SIGNATURE = 0x02014b50;
const ZIP64_EXTRA = 0x0001;
const ZIP64_MARK = 0xffffffff;
const EOCD_MIN = 22;
const COMMENT_MAX = 65_535;
const CENTRAL_MIN = 46;
const SIZE_OFFSET = 24;
const NAME_LENGTH_OFFSET = 28;
const EXTRA_LENGTH_OFFSET = 30;
const COMMENT_LENGTH_OFFSET = 32;
const FLAGS_OFFSET = 8;
const ENCRYPTED_FLAG = 0x0001;
const ENTRY_COUNT_OFFSET = 10;
const DIRECTORY_OFFSET = 16;
const EXTRA_HEADER = 4;
const EXTRA_ID_SIZE = 2;
const ZIP64_SIZE_BYTES = 8;
const ZIP64_COUNT = 0xffff;

export const QA_TC_XLSX_TOO_LARGE =
  '파일 크기가 8 MiB를 넘어 가져올 수 없습니다.';
export const QA_TC_XLSX_UNPACKED_TOO_LARGE =
  '압축을 푼 파일 크기가 상한을 넘어 가져올 수 없습니다.';
export const QA_TC_XLSX_BROKEN =
  '파일을 읽을 수 없습니다. 손상된 파일인지 확인해 주세요.';

function findEocd(view: DataView): number {
  const lowest = Math.max(0, view.byteLength - EOCD_MIN - COMMENT_MAX);
  for (let offset = view.byteLength - EOCD_MIN; offset >= lowest; offset -= 1) {
    if (view.getUint32(offset, true) === EOCD_SIGNATURE) {
      return offset;
    }
  }
  return -1;
}

function zip64Size(
  view: DataView,
  start: number,
  length: number,
): number | null {
  let offset = start;
  const end = start + length;
  while (offset + EXTRA_HEADER <= end) {
    const id = view.getUint16(offset, true);
    const size = view.getUint16(offset + EXTRA_ID_SIZE, true);
    if (id === ZIP64_EXTRA && offset + EXTRA_HEADER + ZIP64_SIZE_BYTES <= end) {
      return Number(view.getBigUint64(offset + EXTRA_HEADER, true));
    }
    offset += EXTRA_HEADER + size;
  }
  return null;
}

function entrySize(view: DataView, offset: number): number | null {
  const size = view.getUint32(offset + SIZE_OFFSET, true);
  if (size !== ZIP64_MARK) {
    return size;
  }
  const nameLength = view.getUint16(offset + NAME_LENGTH_OFFSET, true);
  const extraLength = view.getUint16(offset + EXTRA_LENGTH_OFFSET, true);
  return zip64Size(view, offset + CENTRAL_MIN + nameLength, extraLength);
}

function entryProblem(view: DataView, offset: number): string | null {
  const broken =
    offset + CENTRAL_MIN > view.byteLength ||
    view.getUint32(offset, true) !== CENTRAL_SIGNATURE;
  if (broken || entrySize(view, offset) === null) {
    return QA_TC_XLSX_BROKEN;
  }
  const encrypted =
    (view.getUint16(offset + FLAGS_OFFSET, true) & ENCRYPTED_FLAG) !== 0;
  return encrypted ? QA_TC_XLSX_BROKEN : null;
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

function directoryProblem(
  view: DataView,
  count: number,
  start: number,
): string | null {
  let offset = start;
  let total = 0;
  for (let index = 0; index < count; index += 1) {
    const problem = entryProblem(view, offset);
    if (problem) {
      return problem;
    }
    total += entrySize(view, offset) ?? 0;
    if (total > QA_TC_XLSX_UNPACKED_MAX_BYTES) {
      return QA_TC_XLSX_UNPACKED_TOO_LARGE;
    }
    offset = nextEntry(view, offset);
  }
  return null;
}

/** 중앙 디렉터리의 압축 해제 크기 합계로 상한과 손상 여부 확인 */
export function xlsxArchiveProblem(bytes: ArrayBuffer): string | null {
  if (bytes.byteLength > QA_TC_XLSX_MAX_BYTES) {
    return QA_TC_XLSX_TOO_LARGE;
  }
  const view = new DataView(bytes);
  const eocd = bytes.byteLength < EOCD_MIN ? -1 : findEocd(view);
  if (eocd < 0) {
    return QA_TC_XLSX_BROKEN;
  }
  const count = view.getUint16(eocd + ENTRY_COUNT_OFFSET, true);
  const offset = view.getUint32(eocd + DIRECTORY_OFFSET, true);
  if (count > ENTRY_LIMIT || count === ZIP64_COUNT || offset === ZIP64_MARK) {
    return QA_TC_XLSX_UNPACKED_TOO_LARGE;
  }
  return directoryProblem(view, count, offset);
}
