import { selectItem } from '@polaris/doc-model';
import { useNavigate, useRouter, useSearch } from '@tanstack/react-router';
import { useCallback, useEffect, useState } from 'react';
import type * as Y from 'yjs';
import type { FollowRequest } from '@/editors/links';
import '@/features/planning-document/lib/return-item';
import { useExpiringState } from '@/shared/use-expiring-state';

const DELETED_NOTICE_MS = 4000;

/** 새로 이동한 것이 아니라 있던 방문 기록으로 돌아온 것 */
const TRAVERSALS: ReadonlySet<string> = new Set(['BACK', 'FORWARD', 'GO']);

export interface FollowState {
  /** 편집기가 고를 항목. 새 주소마다 새 객체다 */
  request: FollowRequest | undefined;
  /** 주소의 항목이 지워졌거나 없다(C-6 "삭제된 항목입니다") */
  missing: boolean;
  dismiss: () => void;
}

/** 뒤로 · 앞으로 · 새로고침으로 온 방문 기록에 남은 항목. 한 번 열고 나면 지운다 */
function useReturnItem() {
  const { history } = useRouter();
  const [item, setItem] = useState(() => history.location.state.returnItem);
  useEffect(
    () =>
      history.subscribe(({ location, action }) => {
        if (TRAVERSALS.has(action.type)) {
          setItem(location.state.returnItem);
        }
      }),
    [history],
  );
  return [item, setItem] as const;
}

/**
 * 주소 `?anchor=<항목>`(C-6 · TR-2)을 편집기에 넘길 따라가기 요청으로 바꾼다. 문서 내용을 받은 뒤 한 번 보고,
 * 항목이 살아 있으면 요청, 없으면 안내를 띄운 뒤 주소에서 빼고 방문 기록에만 남긴다(스펙 요청 `?spec=`처럼 한 번만 한다).
 * 그 기록으로 다시 오면 같은 요청으로 연다. 그사이 지워진 항목이면 문서만 연다
 */
export function useFollowRequest(doc: Y.Doc, loaded: boolean): FollowState {
  const { anchor } = useSearch({ strict: false });
  const navigate = useNavigate();
  const [seen, setSeen] = useState<string | null>(null);
  const [request, setRequest] = useState<FollowRequest>();
  const [missing, setMissing] = useExpiringState<true>(DELETED_NOTICE_MS);
  const pending = loaded && anchor ? anchor : null;
  if (pending !== seen) {
    setSeen(pending);
    if (pending && selectItem(doc, pending)) {
      setRequest({ itemId: pending });
    } else if (pending) {
      setMissing(true);
    }
  }
  const [returnItem, setReturnItem] = useReturnItem();
  if (loaded && returnItem !== undefined) {
    setReturnItem(undefined);
    if (selectItem(doc, returnItem)) {
      setRequest({ itemId: returnItem });
    }
  }
  useEffect(() => {
    if (pending) {
      void navigate({
        to: '.',
        replace: true,
        state: (prev) => ({ ...prev, returnItem: pending }),
        search: (prev) => ({ ...prev, anchor: undefined }),
      });
    }
  }, [pending, navigate]);
  const dismiss = useCallback(() => setMissing(undefined), [setMissing]);
  return { request, missing: missing === true, dismiss };
}
