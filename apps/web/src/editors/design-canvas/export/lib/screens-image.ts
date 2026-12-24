import { selectScreenNodes } from '@polaris/doc-model';
import type * as Y from 'yjs';
import { documentScene } from '@/editors/design-canvas/export/lib/export-scene';
import type { ResolveImageUrl } from '@/editors/design-canvas/export/lib/load-images';
import { renderScene } from '@/editors/design-canvas/export/lib/render-png';
import {
  blankPage,
  canvasScale,
  type ExportPage,
} from '@/shared/export/make-file';

/** 문서 둘레 여백(px) */
const DOCUMENT_MARGIN = 40;
/** 글자가 또렷하게 2배로 그린다(캔버스 한도를 넘으면 줄인다) */
const DOCUMENT_SCALE = 2;

/** 화면 설계 전체 그림과, 파일을 못 읽어 점선 자리로 넣은 이미지 수 */
export interface ScreensImage {
  readonly page: ExportPage;
  readonly missingImages: number;
}

/**
 * 화면 설계 문서 전체를 PNG 내보내기(CV-33)와 같은 그리기로 그린다(PDF 한 쪽).
 * 노드가 없으면 빈 쪽. 이미지 파일을 못 읽어도 자리 표시로 그리고 계속한다
 */
export async function renderScreensImage(
  doc: Y.Doc,
  resolve: ResolveImageUrl | null,
): Promise<ScreensImage> {
  const scene = documentScene(selectScreenNodes(doc), '', DOCUMENT_MARGIN);
  if (!scene) {
    return { page: blankPage(), missingImages: 0 };
  }
  const { canvas, missingImages } = await renderScene(
    scene,
    resolve,
    canvasScale(scene.width, scene.height, DOCUMENT_SCALE),
  );
  return {
    page: { canvas, width: scene.width, height: scene.height },
    missingImages,
  };
}
