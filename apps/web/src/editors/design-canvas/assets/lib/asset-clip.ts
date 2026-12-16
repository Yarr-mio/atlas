import {
  SCREEN_CLIP_FORMAT,
  type ScreenClip,
  type ScreenClipNode,
  type ScreenNodeDesign,
  ScreenNodeType,
} from '@polaris/schema';
import type {
  UiAsset,
  UiAssetColor,
  UiAssetDesign,
  UiAssetPart,
} from '@/editors/design-canvas/assets/lib/ui-asset-types';

/** 의미 토큰 → 문서에 쓸 색(#rrggbb) */
export type ResolveAssetColor = (token: UiAssetColor) => string;

const ROOT_ID = 'asset';

function designOf(
  design: UiAssetDesign = {},
  color: ResolveAssetColor,
): ScreenNodeDesign {
  const { fill, strokeColor, textColor, ...rest } = design;
  return {
    ...rest,
    ...(fill ? { fill: color(fill) } : {}),
    ...(strokeColor ? { strokeColor: color(strokeColor) } : {}),
    ...(textColor ? { textColor: color(textColor) } : {}),
  };
}

function partNode(
  part: UiAssetPart,
  index: number,
  color: ResolveAssetColor,
): ScreenClipNode {
  return {
    id: `${ROOT_ID}-${index}`,
    parent: ROOT_ID,
    type: part.type,
    name: part.name,
    x: part.x,
    y: part.y,
    width: part.width,
    height: part.height,
    design: designOf(part.design, color),
    ...(part.text !== undefined ? { text: part.text } : {}),
    ...(part.points
      ? { points: part.points.map((point) => ({ ...point })) }
      : {}),
  };
}

/**
 * 에셋 → 붙여넣기 클립(CV+4): 에셋 이름의 그룹 하나 아래 레이어(도형 · 텍스트)가 하나씩 풀린다.
 * 그룹 왼쪽 위가 at(캔버스 기준). 색 토큰은 color로 지금 테마 색으로 바꾼다
 */
export function uiAssetClip(
  asset: UiAsset,
  at: { x: number; y: number },
  color: ResolveAssetColor,
): ScreenClip {
  return {
    format: SCREEN_CLIP_FORMAT,
    nodes: [
      {
        id: ROOT_ID,
        parent: null,
        type: ScreenNodeType.enum.group,
        name: asset.name,
        ...at,
        width: asset.width,
        height: asset.height,
        design: {},
      },
      ...asset.parts.map((part, index) => partNode(part, index, color)),
    ],
  };
}
