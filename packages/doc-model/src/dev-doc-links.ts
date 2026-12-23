import type { DocLink } from '@polaris/schema';
import type { TraceLinkInput } from './link-commands.ts';

type LinkEnd = Pick<TraceLinkInput, 'targetDocument' | 'targetItem'>;

/**
 * 개발 문서를 가리키는 링크 대상(알림 노트 6절). 개발 문서는 Y.Doc 항목이 아니라 문서 하나가 대상이라
 * 두 칸에 모두 개발 문서 id를 넣는다. `linkItems(doc, { source, ...devDocTarget(id) }, origin)`
 */
export function devDocTarget(devDocId: string): LinkEnd {
  return { targetDocument: devDocId, targetItem: devDocId };
}

/** 링크가 가리키는 개발 문서 id. 기획 항목을 가리키면 null */
export function devDocIdOf(
  link: Pick<DocLink, 'targetDocument' | 'targetItem'>,
): string | null {
  return link.targetDocument === link.targetItem ? link.targetDocument : null;
}
