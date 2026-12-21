import { expect, type Locator, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';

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
