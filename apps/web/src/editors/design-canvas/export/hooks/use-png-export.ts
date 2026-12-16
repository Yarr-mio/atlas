import type { ScreenNodeView } from '@polaris/doc-model';
import { useCallback, useState } from 'react';
import {
  downloadFile,
  fileNameOf,
} from '@/editors/design-canvas/export/lib/download-file';
import {
  exportScene,
  isExportable,
} from '@/editors/design-canvas/export/lib/export-scene';
import type { ResolveImageUrl } from '@/editors/design-canvas/export/lib/load-images';
import { renderPng } from '@/editors/design-canvas/export/lib/render-png';
import { useAction } from '@/shared/use-action';

const PNG_EXT = 'png';
/** 이름 없는 그룹 · 프레임의 파일 이름 */
const FALLBACK_NAME = '내보내기';
export const EXPORT_FAILED_MESSAGE =
  'PNG로 내보내지 못했습니다. 다시 시도해 주세요.';

/** 파일을 못 읽은 이미지가 있을 때 안내(PNG는 내려받았다) */
export const missingImagesMessage = (count: number) =>
  `이미지 ${count}개를 읽지 못해 자리 표시로 넣었습니다.`;

const NO_OP = () => undefined;
const NONE = 0;

export interface PngExportInput {
  readonly nodes: readonly ScreenNodeView[];
  /** 하나만 고른 노드 id. 없으면 null */
  readonly selectedId: string | null;
  /** 이미지 파일 주소 받기. 없으면 이미지는 점선 자리로 그린다 */
  readonly resolveImage: ResolveImageUrl | null;
}

/**
 * `내보내기`(CV-33): 하나만 고른 그룹 · 프레임을 화면과 같은 모양의 PNG 파일로 내려받는다.
 * 실패하면 message, 이미지 파일을 못 읽어 자리 표시로 넣었으면 notice
 */
export function usePngExport({
  nodes,
  selectedId,
  resolveImage,
}: PngExportInput) {
  const target = nodes.find((node) => node.id === selectedId);
  const enabled = isExportable(target);
  const { busy, message, run, clearMessage } = useAction(
    NO_OP,
    EXPORT_FAILED_MESSAGE,
  );
  const [missing, setMissing] = useState(NONE);
  const exportPng = useCallback(() => {
    const scene = target ? exportScene(nodes, target.id) : null;
    if (!scene) {
      return;
    }
    setMissing(NONE);
    void run(async () => {
      const png = await renderPng(scene, resolveImage);
      downloadFile(
        png.blob,
        fileNameOf(scene.root.name, FALLBACK_NAME, PNG_EXT),
      );
      setMissing(png.missingImages);
    });
  }, [nodes, target, resolveImage, run]);
  const notice = missing > NONE ? missingImagesMessage(missing) : undefined;
  const clearNotice = useCallback(() => setMissing(NONE), []);
  return {
    enabled,
    busy,
    message,
    clearMessage,
    notice,
    clearNotice,
    exportPng,
  };
}

export type PngExport = ReturnType<typeof usePngExport>;
