import { PRD_IMAGE_MAX_EDGE } from '@polaris/schema';
import { insertPoint } from 'prosemirror-transform';
import type { EditorView } from 'prosemirror-view';
import { useCallback, useMemo, useRef } from 'react';
import type { ImageUrlResolver } from '@/editors/prd/lib/image-view';
import { prdNodes } from '@/editors/prd/lib/prd-schema';
import type { ImageTools } from '@/editors/prd/components/SectionEditor';
import { type AssetTarget, assetDownloadUrl } from '@/shared/asset-upload';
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
  const node = prdNodes.image.create({ assetId });
  const clamped = Math.min(pos, state.doc.content.size);
  const at = insertPoint(state.doc, clamped, node.type) ?? clamped;
  view.dispatch(state.tr.insert(at, node));
}

/** 같은 이미지 주소는 한 번만 받는다 */
function cachedDownloadUrls(target: AssetTarget): ImageUrlResolver {
  const cache = new Map<string, Promise<string>>();
  return (assetId) => {
    const cached = cache.get(assetId) ?? assetDownloadUrl(target, assetId);
    cache.set(assetId, cached);
    // 리뷰(2026-12-17): 동작 바뀜. 실패한 주소 요청도 캐시에 남아 다시 마운트할 때까지 그 이미지를 영영 못 받았다. 실패하면 캐시에서 빼 다음에 다시 받는다
    cached.catch(() => {
      if (cache.get(assetId) === cached) {
        cache.delete(assetId);
      }
    });
    return cached;
  };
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
