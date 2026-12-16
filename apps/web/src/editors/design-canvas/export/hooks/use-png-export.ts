import type { ScreenNodeView } from '@polaris/doc-model';
import { useCallback } from 'react';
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

const NO_OP = () => undefined;

export interface PngExportInput {
  readonly nodes: readonly ScreenNodeView[];
  /** 하나만 고른 노드 id. 없으면 null */
  readonly selectedId: string | null;
  /** 이미지 파일 주소 받기. 없으면 이미지는 점선 자리로 그린다 */
  readonly resolveImage: ResolveImageUrl | null;
}

/** `내보내기`(CV-33): 하나만 고른 그룹 · 프레임을 화면과 같은 모양의 PNG 파일로 내려받는다 */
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
  const exportPng = useCallback(() => {
    const scene = target ? exportScene(nodes, target.id) : null;
    if (!scene) {
      return;
    }
    void run(async () =>
      downloadFile(
        await renderPng(scene, resolveImage),
        fileNameOf(scene.root.name, FALLBACK_NAME, PNG_EXT),
      ),
    );
  }, [nodes, target, resolveImage, run]);
  return { enabled, busy, message, clearMessage, exportPng };
}

export type PngExport = ReturnType<typeof usePngExport>;
