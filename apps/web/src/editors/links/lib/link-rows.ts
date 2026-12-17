import type { LinkView } from '@polaris/doc-model';
import type { LinkTarget } from '@polaris/schema';

export const LinkRowState = {
  Loading: 'loading',
  Live: 'live',
  Deleted: 'deleted',
} as const;
export type LinkRowState = (typeof LinkRowState)[keyof typeof LinkRowState];

/** 연결 목록 한 줄: Y.Doc 연결 + 투영된 대상 */
export interface LinkRowView {
  readonly link: LinkView;
  readonly target: LinkTarget | null;
  readonly state: LinkRowState;
}

export function targetKey(documentId: string, itemKey: string): string {
  return `${documentId}:${itemKey}`;
}

/**
 * 연결마다 대상을 붙인다. 대상을 아직 받지 못했으면 불러오는 중, 받았는데 없거나 지운 항목이면 "삭제된 항목"(TR-5).
 * 투영에 없는 대상(지운 문서 · 다른 팀)도 삭제된 항목으로 본다
 */
export function linkRows(
  links: readonly LinkView[],
  targets: readonly LinkTarget[] | undefined,
): LinkRowView[] {
  const byKey = new Map(
    (targets ?? []).map((target) => [
      targetKey(target.documentId, target.itemKey),
      target,
    ]),
  );
  return links.map((link) => {
    const target =
      byKey.get(targetKey(link.targetDocument, link.targetItem)) ?? null;
    const state =
      targets === undefined
        ? LinkRowState.Loading
        : target && !target.deleted
          ? LinkRowState.Live
          : LinkRowState.Deleted;
    return { link, target, state };
  });
}
