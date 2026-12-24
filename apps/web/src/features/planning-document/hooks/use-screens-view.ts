import { useNavigate, useSearch } from '@tanstack/react-router';
import { useCallback } from 'react';
import { ScreensView } from '@/features/planning-document/lib/screens-view';

/** 지금 화면 설계 보기와 바꾸기. 주소(`?view=`)가 원본이라 새로 고침 · 링크로도 같은 보기가 열린다. replace면 방문 기록을 쌓지 않는다 */
export function useScreensView() {
  const { view = ScreensView.Storyboard } = useSearch({ strict: false });
  const navigate = useNavigate();
  const choose = useCallback(
    (next: ScreensView, { replace = false } = {}) =>
      void navigate({
        to: '.',
        ...(replace ? { replace, state: true } : {}),
        search: (prev) => ({
          ...prev,
          view: next === ScreensView.Storyboard ? undefined : next,
        }),
      }),
    [navigate],
  );
  return { view, choose };
}
