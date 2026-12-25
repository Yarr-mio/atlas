import { PRD_IMAGE_MAX_EDGE, PRD_IMAGE_NODE } from '@polaris/schema';
import { insertPoint } from 'prosemirror-transform';
import type { EditorView } from 'prosemirror-view';
import { useCallback, useMemo, useRef } from 'react';
import type { ImageTools } from '@/editors/prd/components/SectionEditor';
import type { AssetTarget } from '@/shared/asset-upload';
import { cachedDownloadUrls } from '@/shared/asset-url-cache';
import { downscaleImage } from '@/shared/image-downscale';
import { useAssetUpload } from '@/shared/use-asset-upload';

/** 넣을 때 긴 변을 1920px로 줄인다(PRD-12). 크기 한도는 원본으로 먼저 막는다(LB-4) */
function shrink(file: File): Promise<File> {
  return downscaleImage(file, PRD_IMAGE_MAX_EDGE);
}

/** 올리는 동안 문서가 바뀌었을 수 있어 넣을 수 있는 가장 가까운 자리를 다시 찾는다 */
function insertImage(view: EditorView, pos: number, assetId: string): void {
  if (view.isDestroyed) {
    return;
  }
  const { state } = view;
  const node = state.schema.nodes[PRD_IMAGE_NODE]?.create({ assetId });
  if (!node) {
    return;
  }
  const clamped = Math.min(pos, state.doc.content.size);
  const at = insertPoint(state.doc, clamped, node.type) ?? clamped;
  view.dispatch(state.tr.insert(at, node));
}

interface PickTarget {
  view: EditorView;
  pos: number;
}

/**
 * 이미지 넣기(PRD-12): 붙여넣기 · 끌어 놓기 · `/이미지`. 형식 · 크기를 고를 때 막고, 줄여서 올리고,
 * 서버 완료 확인을 통과한 자산만 문서에 넣는다(W03 결정 8)
 */
export function useImageInsert({ ws, projectKey }: AssetTarget) {
  const { upload, message, clearMessage } = useAssetUpload(
    { ws, projectKey },
    { prepare: shrink },
  );
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pickTargetRef = useRef<PickTarget | null>(null);

  const insertFiles = useCallback(
    (view: EditorView, pos: number, files: File[]): boolean => {
      if (files.length === 0) {
        return false;
      }
      void (async () => {
        for (const file of files) {
          const asset = await upload(file);
          if (asset) {
            insertImage(view, pos, asset.id);
          }
        }
      })();
      return true;
    },
    [upload],
  );

  const tools = useMemo<ImageTools>(
    () => ({
      resolveUrl: cachedDownloadUrls({ ws, projectKey }),
      onFiles: insertFiles,
      pickImage: (view) => {
        pickTargetRef.current = { view, pos: view.state.selection.from };
        fileInputRef.current?.click();
      },
    }),
    [ws, projectKey, insertFiles],
  );

  const onPicked = useCallback(
    (files: File[]) => {
      const picked = pickTargetRef.current;
      pickTargetRef.current = null;
      if (picked) {
        insertFiles(picked.view, picked.pos, files);
        picked.view.focus();
      }
    },
    [insertFiles],
  );

  return { tools, fileInputRef, onPicked, message, clearMessage };
}
