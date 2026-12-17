import { type AnchorKind, DocItem } from '@polaris/schema';
import type * as Y from 'yjs';
import { itemsJson } from './json.ts';
import type { LinkView } from './links.ts';
import { screenAnchorItems } from './screens-projection.ts';
import { screenDescendants, type ScreenNodeView } from './screens-tree.ts';

/** 화면(최상위 프레임) 하나가 다른 문서 항목과 이어진 모양(SB-3 · SB-6) */
export interface FrameLinkTargets {
  /** 화면에 바로 단 연결의 대상 항목 */
  readonly direct: ReadonlySet<string>;
  /** 화면 안 요소를 거쳐 이어진 대상 항목(바로 단 것은 뺀다) */
  readonly viaElements: ReadonlySet<string>;
}

/**
 * 그 화면과 하위 요소에서 대상 문서로 나간 연결. 동시 편집으로 같은 (출발, 대상) 연결이 둘 생겨도 대상 집합이라
 * 하나로 본다
 */
export function frameLinkTargets(
  links: readonly LinkView[],
  nodes: readonly ScreenNodeView[],
  frameId: string,
  targetDocument: string,
): FrameLinkTargets {
  const inside = screenDescendants(nodes, frameId);
  const toTarget = links.filter(
    (link) => link.targetDocument === targetDocument,
  );
  const direct = new Set(
    toTarget
      .filter((link) => link.source === frameId)
      .map((link) => link.targetItem),
  );
  const viaElements = new Set(
    toTarget
      .filter((link) => inside.has(link.source) && !direct.has(link.targetItem))
      .map((link) => link.targetItem),
  );
  return { direct, viaElements };
}

/**
 * 화면 설계 항목 id → 연결 대상 유형(화면 · 화면 요소 · 설명 핀). 투영(anchor)과 같은 판정이라 지운 항목도
 * 지울 때 모양으로 담는다. 다른 문서에서 이 문서로 단 연결이 화면인지 요소인지 가를 때 쓴다(IA-10 · FL-12)
 */
export function selectScreenAnchorKinds(doc: Y.Doc): Map<string, AnchorKind> {
  const items = Object.fromEntries(
    Object.entries(itemsJson(doc)).flatMap(([id, item]) => {
      const parsed = DocItem.safeParse(item);
      return parsed.success ? [[id, parsed.data]] : [];
    }),
  );
  return new Map(
    screenAnchorItems(items).flatMap(({ itemKey, kind }) =>
      kind ? [[itemKey, kind]] : [],
    ),
  );
}
