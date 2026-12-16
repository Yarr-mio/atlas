import { useNavigate, useSearch } from '@tanstack/react-router';
import { useCallback, useMemo } from 'react';
import { type CanvasFocus, CanvasFocusKind } from '@/editors/design-canvas';

/**
 * 주소 `?spec=<노드>`(흐름 단계에서 열기, SP-11)를 캔버스 열기 요청(CanvasFocus의 연결 명세)으로 바꾼다.
 * 캔버스가 한 번 열고 나면 clear로 주소에서 뺀다(스토리보드 요청처럼 한 번만 한다)
 */
export function useSpecRequest() {
  const { spec } = useSearch({ strict: false });
  const navigate = useNavigate();
  const focus = useMemo<CanvasFocus | undefined>(
    () => (spec ? { kind: CanvasFocusKind.Spec, nodeId: spec } : undefined),
    [spec],
  );
  const clear = useCallback(() => {
    if (!spec) {
      return;
    }
    void navigate({
      to: '.',
      replace: true,
      search: (prev) => ({ ...prev, spec: undefined }),
    });
  }, [navigate, spec]);
  return { focus, clear };
}
