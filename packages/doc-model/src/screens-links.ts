import { LinkKind } from '@polaris/schema';
import type * as Y from 'yjs';
import { addLink } from './link-commands.ts';
import { type LinkView, selectLinks } from './links.ts';
import { screenDescendants, type ScreenNodeView } from './screens-tree.ts';

/** 화면(최상위 프레임) 하나가 다른 문서 항목과 이어진 모양(SB-3 · SB-6) */
export interface FrameLinkTargets {
  /** 화면에 바로 단 연결: 대상 항목 id → 링크 id */
  readonly direct: ReadonlyMap<string, string>;
  /** 화면 안 요소를 거쳐 이어진 대상 항목(바로 단 것은 뺀다) */
  readonly viaElements: ReadonlySet<string>;
}

/** 그 화면과 하위 요소에서 대상 문서로 나간 연결 */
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
  const direct = new Map(
    toTarget
      .filter((link) => link.source === frameId)
      .map((link) => [link.targetItem, link.id]),
  );
  const viaElements = new Set(
    toTarget
      .filter((link) => inside.has(link.source) && !direct.has(link.targetItem))
      .map((link) => link.targetItem),
  );
  return { direct, viaElements };
}

export interface ScreenLinkInput {
  readonly source: string;
  readonly targetDocument: string;
  readonly targetItem: string;
}

/**
 * 화면 · 요소에서 다른 문서 항목으로 추적 연결을 단다(SB-6 `＋ 기능 연결`). 이미 같은 연결이 있으면 그 id를 돌려주고
 * 더하지 않는다
 */
export function linkScreen(
  doc: Y.Doc,
  input: ScreenLinkInput,
  origin?: unknown,
): string {
  const existing = selectLinks(doc).find(
    (link) =>
      link.source === input.source &&
      link.targetDocument === input.targetDocument &&
      link.targetItem === input.targetItem,
  );
  if (existing) {
    return existing.id;
  }
  const id = crypto.randomUUID();
  addLink(doc, { id, kind: LinkKind.enum.trace, ...input }, origin);
  return id;
}
