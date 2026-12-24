import { useRouter } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import '@/features/link-scope/lib/return-item';

/** 새로 이동한 것이 아니라 있던 방문 기록으로 돌아온 것 */
const TRAVERSALS: ReadonlySet<string> = new Set(['BACK', 'FORWARD', 'GO']);
const PUSH = 'PUSH';

/** 뒤로 · 앞으로 · 새로고침으로 온 방문 기록에 남은 항목. 새로 이동하면 없다. 한 번만 열 곳은 열고 나서 지운다 */
export function useReturnItem() {
  const { history } = useRouter();
  const [item, setItem] = useState(() => history.location.state.returnItem);
  useEffect(
    () =>
      history.subscribe(({ location, action }) => {
        if (TRAVERSALS.has(action.type)) {
          setItem(location.state.returnItem);
        } else if (action.type === PUSH) {
          setItem(undefined);
        }
      }),
    [history],
  );
  return [item, setItem] as const;
}
