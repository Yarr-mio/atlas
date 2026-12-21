import { selectPrdInfo } from '@polaris/doc-model';
import { PlanningKind } from '@polaris/schema';
import type * as Y from 'yjs';
import {
  ExportFormat,
  exportFileName,
} from '@/features/planning-document/lib/export-file-name';
import {
  type CanvasCapture,
  type ExportImageUrl,
  exportImageIds,
  loadExportImages,
  pdfFromPages,
  writeDocPdf,
  writeDocx,
} from '@/shared/export';

export interface PlanningExportInput {
  readonly kind: PlanningKind;
  readonly format: ExportFormat;
  readonly doc: Y.Doc;
  /** 이미지 파일 주소 받기(presigned GET) */
  readonly resolveImage: ExportImageUrl;
  /** 지금 화면의 캔버스(IA · 정책 정의표 · 사용자 흐름)가 건 담기 함수. 캔버스가 아직 없으면 null */
  readonly capture: CanvasCapture | null;
}

/** 만든 파일 · 이름과, 못 읽어 자리 표시로 넣은 이미지 수 */
export interface PlanningExportFile {
  readonly file: Blob;
  readonly name: string;
  readonly missingImages: number;
}

interface MadeFile {
  readonly file: Blob;
  readonly missingImages: number;
}

/** PRD → Word · PDF: 블록을 문서로 바꾸고, 이미지를 받아 넣는다 */
async function prdFile({
  doc,
  format,
  resolveImage,
}: PlanningExportInput): Promise<MadeFile> {
  const { prdExportDoc } = await import('@/editors/prd');
  const exported = prdExportDoc(doc);
  const ids = exportImageIds(exported);
  const images = await loadExportImages(ids, resolveImage);
  const file =
    format === ExportFormat.Word
      ? await writeDocx(exported, images)
      : await writeDocPdf(exported, images);
  return { file, missingImages: ids.length - images.size };
}

/** 화면 설계 → PDF: PNG 내보내기와 같은 그리기로 문서 전체를 한 쪽에 */
async function screensFile({
  doc,
  resolveImage,
}: PlanningExportInput): Promise<MadeFile> {
  const { renderScreensImage } = await import('@/editors/design-canvas');
  const { page, missingImages } = await renderScreensImage(doc, resolveImage);
  return { file: await pdfFromPages([page]), missingImages };
}

/** IA · 정책 정의표 · 사용자 흐름 → PDF: 화면의 캔버스가 문서 전체를 그림으로 담아 한 쪽에 */
async function canvasFile({ capture }: PlanningExportInput): Promise<MadeFile> {
  if (!capture) {
    throw new Error('캔버스가 아직 그려지지 않았다');
  }
  return { file: await pdfFromPages([await capture()]), missingImages: 0 };
}

const MAKE_FILE: Readonly<
  Record<PlanningKind, (input: PlanningExportInput) => Promise<MadeFile>>
> = {
  prd: prdFile,
  ia: canvasFile,
  policy: canvasFile,
  flow: canvasFile,
  screens: screensFile,
};

/** 화면의 캔버스를 그림으로 담는 문서(IA · 정책 정의표 · 사용자 흐름) */
const CANVAS_KINDS: ReadonlySet<PlanningKind> = new Set([
  PlanningKind.enum.ia,
  PlanningKind.enum.policy,
  PlanningKind.enum.flow,
]);

/** 지금 내보낼 수 있는지: 캔버스 문서는 캔버스가 담기 함수를 건 뒤 */
export const canExport = (
  kind: PlanningKind,
  capture: CanvasCapture | null,
): boolean => !CANVAS_KINDS.has(kind) || capture !== null;

/** 지금 기획 문서를 파일로 만든다(PRD-14). 편집기 모듈은 내보낼 때 받는다 */
export async function exportPlanningDocument(
  input: PlanningExportInput,
): Promise<PlanningExportFile> {
  const made = await MAKE_FILE[input.kind](input);
  const docName =
    input.kind === PlanningKind.enum.prd
      ? selectPrdInfo(input.doc).docName
      : '';
  return {
    ...made,
    name: exportFileName(input.kind, docName, input.format),
  };
}
