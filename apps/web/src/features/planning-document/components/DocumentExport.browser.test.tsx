import {
  addPolicyRow,
  addPolicyTable,
  addPrdRow,
  ensureSchemaVersion,
  seedPrd,
} from '@polaris/doc-model';
import { PrdTableKey } from '@polaris/schema';
import { PDFDocument } from 'pdf-lib';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import type * as Y from 'yjs';
import { addNode } from '@/editors/design-canvas/testing/add-node';
import {
  appendPrdImage,
  appendPrdParagraph,
} from '@/editors/prd/testing/prd-body-seed';
import {
  renderPlanningPage,
  stubApiOnly,
} from '@/features/planning-document/testing/planning-page-harness';
import { missingImagesMessage } from '@/shared/export';
import {
  ASSET_ID,
  ASSETS_PATH,
  downloadBody,
} from '@/shared/testing/fake-assets';
import { useViewport } from '@/shared/testing/viewport';
import {
  FILE_EXPORT_TEST_MS,
  FILE_EXPORT_WAIT_MS,
} from '@/shared/testing/wait-timeout';

vi.setConfig({ testTimeout: FILE_EXPORT_TEST_MS });

const VIEWPORT = { width: 1280, height: 900 };
const MORE = '문서 더보기';
/** 그림으로 못 읽는 파일 주소(CORS · 만료와 같은 결과) */
const BROKEN_IMAGE_URL = 'data:image/png;base64,AAAA';
const DOCX_TYPE =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const PDF_TYPE = 'application/pdf';
/** zip(.docx) · PDF 파일 첫 글자 */
const ZIP_MAGIC = 'PK';
const PDF_MAGIC = '%PDF';
/** CSS px → PDF pt */
const PT_PER_PX = 0.75;
/** A4 쪽(pt) */
const A4_PT = { width: 794 * PT_PER_PX, height: 1123 * PT_PER_PX };
/** 화면 설계 그림 둘레 여백(px) */
const SCREENS_MARGIN = 40;
const FRAME = { x: 100, y: 50, width: 300, height: 400 };

/** 캔버스를 담을 때의 배율(1) */
const CAPTURE_SCALE = 'scale(1)';

const flowElement = () => document.querySelector<HTMLElement>('.react-flow')!;
/** 캔버스 시점(옮긴 거리 · 배율) */
const viewportTransform = () =>
  document.querySelector<HTMLElement>('.react-flow__viewport')!.style.transform;

interface Download {
  readonly name: string;
  readonly blob: Promise<Blob>;
}

/** 내려받기(a[download] 누르기)를 가로채 파일 이름 · 내용을 남긴다. 임시 주소는 그대로 만들어 진짜 파일을 읽는다 */
function catchDownloads(): Download[] {
  const files: Download[] = [];
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    if (this.download) {
      files.push({
        name: this.download,
        blob: fetch(this.href).then((response) => response.blob()),
      });
    }
  });
  return files;
}

/** 이미지 주소는 못 읽는 파일을 가리키고, 다른 API는 빈 답 */
function stubAssets() {
  stubApiOnly((call) =>
    call.path === `${ASSETS_PATH}/${ASSET_ID}`
      ? { body: downloadBody(BROKEN_IMAGE_URL) }
      : {},
  );
}

async function headOf(blob: Blob, length: number): Promise<string> {
  return new TextDecoder().decode(await blob.slice(0, length).arrayBuffer());
}

async function pdfPages(blob: Blob) {
  const pdf = await PDFDocument.load(await blob.arrayBuffer());
  return pdf.getPages().map((pdfPage) => pdfPage.getSize());
}

async function exportAs(item: string) {
  await page.getByRole('button', { name: MORE }).click();
  const menuItem = page
    .getByRole('menu', { name: MORE })
    .getByRole('menuitem', { name: item });
  await expect.element(menuItem).toBeEnabled();
  await menuItem.click();
}

async function nextDownload(files: Download[], count: number) {
  await vi.waitFor(() => expect(files).toHaveLength(count), {
    timeout: FILE_EXPORT_WAIT_MS,
  });
  const file = files[count - 1]!;
  return { name: file.name, blob: await file.blob };
}

/** 문서명 · 1절 문단(굵게) + 못 읽는 이미지 · FR 행 하나 */
function seedPrdDocument(doc: Y.Doc) {
  seedPrd(doc, { docName: '공고 지원' });
  appendPrdParagraph(doc, 0, [['지원 흐름을 '], ['한 화면', { strong: {} }]]);
  appendPrdImage(doc, 0, ASSET_ID);
  addPrdRow(doc, PrdTableKey.enum.functional);
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('기획 문서 내보내기 (PRD-14 · AC-PE-03 · AC-PE-35)', () => {
  useViewport(VIEWPORT);

  it('PRD: Word · PDF를 문서명 파일로 내려받고, 못 읽은 이미지가 있어도 끝나며 자리 표시 안내를 띄운다', async () => {
    stubAssets();
    const files = catchDownloads();
    const { screen } = await renderPlanningPage('prd', seedPrdDocument);
    await expect.element(screen.getByText('한 화면')).toBeVisible();

    await exportAs('Word로 내보내기');
    const word = await nextDownload(files, 1);
    expect(word.name).toBe('공고 지원.docx');
    expect(word.blob.type).toBe(DOCX_TYPE);
    expect(await headOf(word.blob, ZIP_MAGIC.length)).toBe(ZIP_MAGIC);
    await expect
      .element(screen.getByRole('alert'))
      .toHaveTextContent(missingImagesMessage(1));

    await exportAs('PDF로 내보내기');
    const pdf = await nextDownload(files, 2);
    expect(pdf.name).toBe('공고 지원.pdf');
    expect(pdf.blob.type).toBe(PDF_TYPE);
    expect(await headOf(pdf.blob, PDF_MAGIC.length)).toBe(PDF_MAGIC);
    const pages = await pdfPages(pdf.blob);
    expect(pages.length).toBeGreaterThan(1);
    expect(pages[0]!.width).toBeCloseTo(A4_PT.width);
    expect(pages[0]!.height).toBeCloseTo(A4_PT.height);
  });

  it('정책 정의표: `PDF로 내보내기`만 있고, 캔버스 문서 전체를 한 쪽 그림으로 종류 이름 파일에 담은 뒤 화면은 그대로다', async () => {
    stubAssets();
    const files = catchDownloads();
    const { screen } = await renderPlanningPage('policy', (doc) => {
      ensureSchemaVersion(doc);
      const { tableId } = addPolicyTable(doc, {
        title: '회원',
        at: { x: 0, y: 0 },
      });
      addPolicyRow(doc, tableId);
    });
    const cell = screen.getByRole('gridcell', { name: '1행 정책명' });
    await expect.element(cell).toBeVisible();
    // 담을 때 쓰는 시점(배율 1)과 다르게 옮겨 두고, 담은 뒤 그 시점 · 자리로 돌아오는지 본다
    await screen.getByRole('button', { name: '축소' }).click();
    await expect.poll(viewportTransform).not.toContain(CAPTURE_SCALE);
    const before = viewportTransform();
    const flowStyle = flowElement().style.cssText;

    await page.getByRole('button', { name: MORE }).click();
    const menu = page.getByRole('menu', { name: MORE });
    await expect
      .element(menu.getByRole('menuitem', { name: 'PDF로 내보내기' }))
      .toBeEnabled();
    expect(
      menu.getByRole('menuitem', { name: 'Word로 내보내기' }).query(),
    ).toBeNull();
    await menu.getByRole('menuitem', { name: 'PDF로 내보내기' }).click();

    const pdf = await nextDownload(files, 1);
    expect(pdf.name).toBe('정책 정의표.pdf');
    expect(await headOf(pdf.blob, PDF_MAGIC.length)).toBe(PDF_MAGIC);
    const [size, ...rest] = await pdfPages(pdf.blob);
    expect(rest).toEqual([]);
    expect(size!.width).not.toBeCloseTo(A4_PT.width);
    await expect.poll(viewportTransform).toBe(before);
    expect(flowElement().style.cssText).toBe(flowStyle);
    await expect.element(cell).toBeVisible();
  });

  it('화면 설계: PNG 내보내기와 같은 그리기로 문서 전체(최상위 노드 + 여백)를 한 쪽에 담는다', async () => {
    stubAssets();
    const files = catchDownloads();
    await renderPlanningPage('screens', (doc) =>
      addNode(doc, { type: 'frame', parent: null, rect: FRAME, name: '목록' }),
    );

    await exportAs('PDF로 내보내기');
    const pdf = await nextDownload(files, 1);
    expect(pdf.name).toBe('화면 설계.pdf');
    const [size] = await pdfPages(pdf.blob);
    expect(size!.width).toBeCloseTo(
      (FRAME.width + SCREENS_MARGIN * 2) * PT_PER_PX,
    );
    expect(size!.height).toBeCloseTo(
      (FRAME.height + SCREENS_MARGIN * 2) * PT_PER_PX,
    );
  });
});
