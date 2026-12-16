import { LinkKind } from '@polaris/schema';
import type * as Y from 'yjs';
import { addLink } from './link-commands.ts';
import { type LinkView, selectLinks } from './links.ts';
import { screenDescendants, type ScreenNodeView } from './screens-tree.ts';
import { linksOf } from './structure.ts';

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

/** 출발 항목 → 다른 문서 항목 한 쌍 */
export interface ScreenLinkInput {
  readonly source: string;
  readonly targetDocument: string;
  readonly targetItem: string;
}

const samePair = (link: LinkView, input: ScreenLinkInput) =>
  link.source === input.source &&
  link.targetDocument === input.targetDocument &&
  link.targetItem === input.targetItem;

/**
 * 화면 · 요소에서 다른 문서 항목으로 추적 연결을 단다(SB-6 `＋ 기능 연결`). 이미 같은 쌍이 있으면 더하지 않는다.
 * 그래도 두 사람이 동시에 달면 둘이 남을 수 있어, 읽는 쪽은 쌍으로 보고 해제는 쌍을 모두 지운다
 */
export function linkScreen(
  doc: Y.Doc,
  input: ScreenLinkInput,
  origin?: unknown,
): boolean {
  if (selectLinks(doc).some((link) => samePair(link, input))) {
    return false;
  }
  addLink(
    doc,
    { id: crypto.randomUUID(), kind: LinkKind.enum.trace, ...input },
    origin,
  );
  return true;
}

/** 그 쌍의 연결을 모두 지운다(동시 편집으로 생긴 겹친 연결 포함). 한 트랜잭션이라 ⌘Z 한 번에 돌아온다. 지운 수 */
export function unlinkScreen(
  doc: Y.Doc,
  input: ScreenLinkInput,
  origin?: unknown,
): number {
  const matches = selectLinks(doc).filter((link) => samePair(link, input));
  if (matches.length > 0) {
    doc.transact(() => {
      for (const link of matches) {
        linksOf(doc).delete(link.id);
      }
    }, origin);
  }
  return matches.length;
}
