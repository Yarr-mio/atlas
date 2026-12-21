import { A4_HEIGHT, A4_WIDTH } from '@/shared/export/lib/a4-page';
import { canvasPng } from '@/shared/export/lib/canvas-size';

/** PDF 한 쪽: 그린 그림과 쪽 크기(CSS px). 그림은 크기보다 촘촘할 수 있다 */
export interface ExportPage {
  readonly canvas: HTMLCanvasElement;
  readonly width: number;
  readonly height: number;
}

const PDF_TYPE = 'application/pdf';
/** CSS 1px = 0.75pt(96dpi → 72dpi) */
const PT_PER_PX = 0.75;
/** PDF 쪽 한 변 한도(pt, 200인치). 넘으면 쪽만 줄인다(그림 해상도는 그대로) */
const MAX_PAGE_PT = 14_400;

function pageSize({ width, height }: ExportPage): [number, number] {
  const scale = Math.min(PT_PER_PX, MAX_PAGE_PT / width, MAX_PAGE_PT / height);
  return [width * scale, height * scale];
}

/** 그릴 것이 없는 문서의 빈 쪽(A4) */
export function blankPage(): ExportPage {
  const canvas = document.createElement('canvas');
  canvas.width = 1;
  canvas.height = 1;
  return { canvas, width: A4_WIDTH, height: A4_HEIGHT };
}

/** 쪽 그림들 → PDF 파일. pdf-lib는 이때 받는다 */
export async function pdfFromPages(
  pages: readonly ExportPage[],
): Promise<Blob> {
  const { PDFDocument } = await import('pdf-lib');
  const pdf = await PDFDocument.create();
  for (const page of pages) {
    const png = await pdf.embedPng(
      await (await canvasPng(page.canvas)).arrayBuffer(),
    );
    const [width, height] = pageSize(page);
    pdf.addPage([width, height]).drawImage(png, { x: 0, y: 0, width, height });
  }
  const bytes = await pdf.save();
  return new Blob([new Uint8Array(bytes)], { type: PDF_TYPE });
}
