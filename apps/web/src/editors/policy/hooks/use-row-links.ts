import { selectPolicyRowName } from '@polaris/doc-model';
import { useCallback, useState } from 'react';
import type * as Y from 'yjs';
import type { FollowRequest } from '@/editors/links';
import type { LinkRowRequest } from '@/editors/policy/hooks/use-reveal-link-row';

/**
 * 연결 패널을 연 정책 행(POL-12). 관계선 패널과 같은 자리라 하나만 연다. 연결을 따라 도착하면(TR-2) 그 행의
 * 패널을 연다(새 요청마다 한 번). 여는 때마다 요청이 새로 생기고, 그 행의 `#` 칸 DOM을 화면 맞춤에 넘긴다
 */
export function useRowLinks(
  doc: Y.Doc,
  follow: FollowRequest | undefined,
  clearRelation: () => void,
) {
  const [request, setRequest] = useState<LinkRowRequest | null>(null);
  const [cell, setCell] = useState<HTMLElement | null>(null);
  const [handled, setHandled] = useState<FollowRequest>();
  const open = useCallback(
    (rowId: string) =>
      setRequest({ rowId, tableId: selectPolicyRowName(doc, rowId)?.tableId }),
    [doc],
  );
  if (follow && follow !== handled) {
    setHandled(follow);
    open(follow.itemId);
  }
  const editLinks = useCallback(
    (rowId: string) => {
      clearRelation();
      open(rowId);
    },
    [clearRelation, open],
  );
  const close = useCallback(() => setRequest(null), []);
  return {
    request,
    linkRowId: request?.rowId ?? null,
    editLinks,
    close,
    cell,
    linkRowRef: setCell,
  };
}
