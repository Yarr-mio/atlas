import { deletePolicyRows } from '@polaris/doc-model';
import { useCallback, useState } from 'react';
import type * as Y from 'yjs';
import { useLinkCount } from '@/editors/links';
import { asUndoStep, type UndoOrigin } from '@/shared/undo';

interface Pending {
  readonly ids: readonly string[];
  /** 끊길 연결 수. 확인하지 못했으면 null */
  readonly linkCount: number | null;
  readonly done: () => void;
}

/**
 * 행 삭제(POL-13): 다른 항목과 이어진 행이 없으면 바로 지우고, 있으면 "연결 n개가 끊깁니다" 확인 뒤 지운다.
 * 연결 수를 확인하지 못하면(들어온 연결 조회 실패 · 이 탭에서 바꾼 연결이 아직 투영 전) 바로 지우지 않고 그 사실을 알리는 확인을 거친다.
 * 지운 뒤 연결은 "삭제된 항목"이 되고 ⌘Z로 행과 함께 돌아온다. 지울 때마다 ⌘Z 한 번 단위
 */
export function useRowDeleteConfirm(doc: Y.Doc, undoOrigin: UndoOrigin) {
  const countLinks = useLinkCount(doc);
  const [pending, setPending] = useState<Pending | null>(null);
  const remove = useCallback(
    (ids: readonly string[], done: () => void) => {
      asUndoStep(undoOrigin, () => deletePolicyRows(doc, ids, undoOrigin));
      done();
    },
    [doc, undoOrigin],
  );
  const request = useCallback(
    (ids: readonly string[], done: () => void) => {
      void countLinks(ids).then((linkCount) =>
        linkCount === 0
          ? remove(ids, done)
          : setPending({ ids, linkCount, done }),
      );
    },
    [countLinks, remove],
  );
  const cancel = useCallback(() => setPending(null), []);
  const confirm = useCallback(() => {
    if (pending) {
      remove(pending.ids, pending.done);
    }
    setPending(null);
  }, [pending, remove]);
  return {
    request,
    asking: pending !== null,
    linkCount: pending?.linkCount ?? null,
    cancel,
    confirm,
  };
}
