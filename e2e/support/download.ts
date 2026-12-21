import { expect, type Locator, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { inflateRawSync, inflateSync } from 'node:zlib';

/** 파일 형식별 첫 글자(zip = .docx, PDF, PNG) */
export const FileMagic = {
  Docx: 'PK',
  Pdf: '%PDF',
  Png: '\u0089PNG',
} as const;

export interface DownloadedFile {
  readonly name: string;
  readonly bytes: Buffer;
}

/** 메뉴 항목을 눌러 내려받기가 일어날 때까지 기다리고 파일 이름 · 내용을 돌려준다 */
export async function downloadBy(
  page: Page,
  item: Locator,
): Promise<DownloadedFile> {
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    item.click(),
  ]);
  const path = await download.path();
  return { name: download.suggestedFilename(), bytes: await readFile(path) };
}

/** 파일이 그 형식으로 시작하는지 */
export function expectFormat(file: DownloadedFile, magic: string): void {
  expect(file.bytes.subarray(0, magic.length).toString('latin1')).toBe(magic);
}

/** zip 끝 목록(central directory)의 서명 · 항목 서명 · 항목 머리 길이 */
const ZIP_END = 0x06054b50;
const ZIP_ENTRY = 0x02014b50;
const ZIP_ENTRY_HEAD = 46;
const ZIP_LOCAL_HEAD = 30;
const ZIP_DEFLATE = 8;

/** zip(.docx) 안 파일 하나의 글. 없으면 null */
export function zipEntryText(zip: Buffer, name: string): string | null {
  const end = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (end < 0 || zip.readUInt32LE(end) !== ZIP_END) {
    return null;
  }
  const count = zip.readUInt16LE(end + 10);
  let at = zip.readUInt32LE(end + 16);
  for (let index = 0; index < count; index += 1) {
    if (zip.readUInt32LE(at) !== ZIP_ENTRY) {
      return null;
    }
    const method = zip.readUInt16LE(at + 10);
    const size = zip.readUInt32LE(at + 20);
    const nameLength = zip.readUInt16LE(at + 28);
    const extraLength = zip.readUInt16LE(at + 30);
    const commentLength = zip.readUInt16LE(at + 32);
    const local = zip.readUInt32LE(at + 42);
    const entryName = zip.toString(
      'utf8',
      at + ZIP_ENTRY_HEAD,
      at + ZIP_ENTRY_HEAD + nameLength,
    );
    if (entryName === name) {
      const start =
        local +
        ZIP_LOCAL_HEAD +
        zip.readUInt16LE(local + 26) +
        zip.readUInt16LE(local + 28);
      const data = zip.subarray(start, start + size);
      return (method === ZIP_DEFLATE ? inflateRawSync(data) : data).toString(
        'utf8',
      );
    }
    at += ZIP_ENTRY_HEAD + nameLength + extraLength + commentLength;
  }
  return null;
}

const PDF_STREAM = /(?<!end)stream\r?\n/g;
const PDF_STREAM_END = 'endstream';
const PDF_PAGE = /\/Type\s*\/Page(?![a-zA-Z])/g;

/** 압축된 스트림을 풀어 본다(쪽 객체는 압축된 객체 묶음 안에 있을 수 있다). 풀리지 않으면 빈 글 */
function inflatedStreams(text: string, bytes: Buffer): string[] {
  return [...text.matchAll(PDF_STREAM)].map((match) => {
    const start = match.index + match[0].length;
    const end = text.indexOf(PDF_STREAM_END, start);
    try {
      return inflateSync(bytes.subarray(start, end)).toString('latin1');
    } catch {
      return '';
    }
  });
}

/** PDF 쪽 수: 쪽 객체(/Type /Page) 개수 */
export function pdfPageCount(bytes: Buffer): number {
  const text = bytes.toString('latin1');
  return [text, ...inflatedStreams(text, bytes)].reduce(
    (sum, part) => sum + (part.match(PDF_PAGE)?.length ?? 0),
    0,
  );
}
