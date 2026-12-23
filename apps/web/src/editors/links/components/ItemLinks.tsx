import { useMemo, useState } from 'react';
import type * as Y from 'yjs';
import { LinkList } from '@/editors/links/components/LinkList';
import {
  LinkPicker,
  type Picking,
} from '@/editors/links/components/LinkPicker';
import { ReviewNotices } from '@/editors/links/components/ReviewNotices';
import { DevItemRows } from '@/editors/links/dev/components/DevItemRows';
import { useDevLinks } from '@/editors/links/dev/hooks/dev-links-context';
import { contractKey } from '@/editors/links/dev/lib/contract-rows';
import { devDocKey } from '@/editors/links/dev/lib/dev-doc-rows';
import { type LinkScope, useLinkScope } from '@/editors/links/hooks/link-scope';
import { useIncomingLinks } from '@/editors/links/hooks/use-incoming-links';
import { useItemLinks } from '@/editors/links/hooks/use-item-links';
import {
  type LinkWrites,
  useLinkWrites,
} from '@/editors/links/hooks/use-link-writes';
import {
  PLANNING_CHOICES,
  REQUIREMENT_CHOICES,
} from '@/editors/links/lib/link-labels';
import { targetKey } from '@/editors/links/lib/link-rows';
import type { UndoOrigin } from '@/shared/undo';

export interface ItemLinksProps {
  /** 출발 문서(연결 원본, ADR-003) */
  doc: Y.Doc;
  /** 출발 항목 id */
  source: string;
  undoOrigin: UndoOrigin;
  /** 개발 담당 · 개발 문서 줄도 둔다(FR, CD-3). DevLinksProvider 안에서만 보인다 */
  withDev?: boolean;
}

/**
 * 공통 연결 부품(TR-1): 한 항목의 "바뀜" 배지(TR-7 ②) · 연결 목록(항목마다 × 해제)과 `＋ 연결 추가`. 다른 항목에서
 * 이 항목으로 단 연결도 근거 행으로 함께 보인다(TR-3, 같은 상대로 나간 연결이 있으면 하나만). 편집기는 "어느 문서 · 어느 항목"만
 * 넘긴다. 항목이 바뀌면 새로 그려, 앞 항목에서 연 `대상 바꾸기`가 새 항목에 쓰이지 않는다. 문서 화면 밖(연결 범위가 없음)이면 그리지 않는다
 */
export function ItemLinks(props: ItemLinksProps) {
  const scope = useLinkScope();
  return scope ? (
    <ScopedItemLinks key={props.source} {...props} scope={scope} />
  ) : null;
}

/** 그 항목의 나간 · 들어온 연결과 개발 줄, 그리고 후보에서 뺄 대상(자기 자신 · 이미 이은 것) */
function useLinkedItems(
  { doc, source, withDev }: ItemLinksProps,
  scope: LinkScope,
) {
  const rows = useItemLinks(doc, source, scope);
  const dev = useDevLinks();
  const devItem = withDev ? dev?.itemOf(source) : undefined;
  const hidden = useMemo(
    () =>
      new Set([
        targetKey(scope.documentId, source),
        ...rows.map(({ link }) =>
          targetKey(link.targetDocument, link.targetItem),
        ),
        ...(devItem?.docs ?? []).map(devDocKey),
        ...(devItem?.contracts ?? []).map(contractKey),
      ]),
    [rows, devItem, scope.documentId, source],
  );
  const incoming = useIncomingLinks(scope, source, hidden);
  return { rows, incoming, devItem, hidden };
}

function ScopedItemLinks({
  scope,
  ...props
}: ItemLinksProps & { scope: LinkScope }) {
  const { doc, source, undoOrigin, withDev } = props;
  const { rows, incoming, devItem, hidden } = useLinkedItems(props, scope);
  const linkWrites = useLinkWrites(doc, undoOrigin, source);
  const writes: Partial<LinkWrites> = scope.readOnly ? {} : linkWrites;
  const [picking, setPicking] = useState<Picking>(null);
  return (
    <div className="flex flex-col">
      <ReviewNotices scope={scope} source={source} />
      <LinkList
        rows={rows}
        otherLinks={
          devItem !== undefined &&
          devItem.docs.length + devItem.contracts.length > 0
        }
        incoming={incoming}
        onUnlink={writes.unlink}
        onRetarget={
          writes.replace && ((link) => setPicking({ retarget: link }))
        }
      />
      {devItem && (
        <DevItemRows scope={scope} item={devItem} onUnlink={writes.unlink} />
      )}
      {!scope.readOnly && (
        <LinkPicker
          project={scope}
          picking={picking}
          onPicking={setPicking}
          addTitle="연결 추가"
          choices={withDev ? REQUIREMENT_CHOICES : PLANNING_CHOICES}
          hidden={hidden}
          className="m-4"
          onPick={(target) =>
            picking?.retarget
              ? linkWrites.replace(picking.retarget, target)
              : linkWrites.link(target)
          }
        />
      )}
    </div>
  );
}
