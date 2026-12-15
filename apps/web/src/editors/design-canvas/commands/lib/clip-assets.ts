import type { CopiedAssets, ScreenClip } from '@polaris/schema';
import type { AssetTarget } from '@/shared/asset-upload';

/** 붙이기 전 클립 고치기. 고칠 것이 없으면 null(바로 붙인다), 남은 노드가 없으면 null로 끝난다 */
export type PrepareClip = (
  clip: ScreenClip,
) => Promise<ScreenClip | null> | null;

/** 복사한 화면 설계의 팀 · 프로젝트를 클립에 적는다. 붙일 곳이 다른 프로젝트인지 가를 때 쓴다 */
export function sourcedClip(
  clip: ScreenClip,
  source: AssetTarget | undefined,
): ScreenClip {
  return source
    ? { ...clip, source: { ws: source.ws, projectKey: source.projectKey } }
    : clip;
}

/** 클립 안 이미지 노드의 파일 id(겹치지 않게) */
export function clipAssetIds(clip: ScreenClip): string[] {
  return [
    ...new Set(clip.nodes.flatMap((node) => (node.asset ? [node.asset] : []))),
  ];
}

/** 붙일 프로젝트와 출처가 다르고(출처를 모르면 다르다고 본다) 이미지가 있으면 서버 복사가 필요하다 */
export function needsAssetCopy(
  clip: ScreenClip,
  target: AssetTarget | undefined,
): target is AssetTarget {
  const same =
    clip.source?.ws === target?.ws &&
    clip.source?.projectKey === target?.projectKey;
  return target !== undefined && !same && clipAssetIds(clip).length > 0;
}

export interface CopiedClip {
  /** 남은 노드가 없으면 null */
  clip: ScreenClip | null;
  /** 붙여 넣지 못해 뺀 이미지 노드 수 */
  dropped: number;
}

/** 이미지 노드의 파일 id를 복사본 id로 바꾼다. 복사하지 못한 이미지 노드는 뺀다 */
export function withCopiedAssets(
  clip: ScreenClip,
  copied: CopiedAssets,
): CopiedClip {
  const nodes = clip.nodes.flatMap((node) => {
    if (!node.asset) {
      return [node];
    }
    const asset = copied[node.asset];
    return asset ? [{ ...node, asset }] : [];
  });
  return {
    clip: nodes.length > 0 ? { ...clip, nodes } : null,
    dropped: clip.nodes.length - nodes.length,
  };
}
