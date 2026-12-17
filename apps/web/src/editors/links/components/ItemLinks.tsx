import type { LinkView } from '@polaris/doc-model';
import type { LinkTarget } from '@polaris/schema';
import { Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import type * as Y from 'yjs';
import { AddLinkForm } from '@/editors/links/components/AddLinkForm';
import { LinkList } from '@/editors/links/components/LinkList';
import { ReviewNotices } from '@/editors/links/components/ReviewNotices';
import { type LinkScope, useLinkScope } from '@/editors/links/hooks/link-scope';
import { useIncomingLinks } from '@/editors/links/hooks/use-incoming-links';
import { useItemLinks } from '@/editors/links/hooks/use-item-links';
import { useLinkWrites } from '@/editors/links/hooks/use-link-writes';
import { targetKey } from '@/editors/links/lib/link-rows';
import type { UndoOrigin } from '@/shared/undo';
import { Button } from '@/ui';

export interface ItemLinksProps {
  /** 출발 문서(연결 원본, ADR-003) */
  doc: Y.Doc;
  /** 출발 항목 id */
  source: string;
  undoOrigin: UndoOrigin;
}

const ADD_TITLE = '연결 추가';
const RETARGET_TITLE = '대상 바꾸기';

/** 고르기 상자: 닫힘 · 새 연결 · 끊긴 연결의 대상 바꾸기 */
type Picking = { readonly retarget: LinkView | null } | null;

/**
 * 공통 연결 부품(TR-1): 한 항목의 "바뀜" 배지(TR-7 ②) · 연결 목록(항목마다 × 해제)과 `＋ 연결 추가`. 다른 항목에서
 * 이 항목으로 단 연결도 근거 행으로 함께 보인다(TR-3, 같은 상대로 나간 연결이 있으면 하나만). 편집기는 "어느 문서 · 어느 항목"만
 * 넘긴다. 문서 화면 밖(연결 범위가 없음)이면 그리지 않는다
 */
export function ItemLinks({ doc, source, undoOrigin }: ItemLinksProps) {
  const scope = useLinkScope();
  return scope ? (
    <ScopedItemLinks
      doc={doc}
      source={source}
      undoOrigin={undoOrigin}
      scope={scope}
    />
  ) : null;
}

function ScopedItemLinks({
  doc,
  source,
  undoOrigin,
  scope,
}: ItemLinksProps & { scope: LinkScope }) {
  const rows = useItemLinks(doc, source, scope);
  const writes = useLinkWrites(doc, undoOrigin, source);
  const [picking, setPicking] = useState<Picking>(null);
  const hidden = useMemo(
    () =>
      new Set([
        targetKey(scope.documentId, source),
        ...rows.map(({ link }) =>
          targetKey(link.targetDocument, link.targetItem),
        ),
      ]),
    [rows, scope.documentId, source],
  );
  const incoming = useIncomingLinks(scope, source, hidden);
  const pick = (target: LinkTarget) => {
    if (picking?.retarget) {
      writes.replace(picking.retarget, target);
    } else {
      writes.link(target);
    }
    setPicking(null);
  };
  return (
    <div className="flex flex-col">
      <ReviewNotices scope={scope} source={source} />
      <LinkList
        rows={rows}
        incoming={incoming}
        onUnlink={writes.unlink}
        onRetarget={(link) => setPicking({ retarget: link })}
      />
      {picking ? (
        <AddLinkForm
          scope={scope}
          title={picking.retarget ? RETARGET_TITLE : ADD_TITLE}
          hidden={hidden}
          onPick={pick}
          onCancel={() => setPicking(null)}
        />
      ) : (
        <Button
          variant="ghost"
          size="sm"
          className="m-4 self-start"
          leadingIcon={<Plus aria-hidden />}
          onClick={() => setPicking({ retarget: null })}
        >
          연결 추가
        </Button>
      )}
    </div>
  );
}
