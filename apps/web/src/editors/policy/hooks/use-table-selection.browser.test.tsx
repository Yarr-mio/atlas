import { describe, expect, it } from 'vitest';
import { renderHook } from 'vitest-browser-react';
import { useTableSelection } from '@/editors/policy/hooks/use-table-selection';

const FIRST = { rowId: 'r1', columnId: 'c1' };
const SECOND = { rowId: 'r2', columnId: 'c1' };

describe('정책 표 끌어 고르기(리뷰 #2)', () => {
  it('누른 채 다른 셀에 들어가면 넓히고, 포인터가 취소(pointercancel)되면 넓히기를 멈춘다', async () => {
    const { result, act } = await renderHook(() => useTableSelection());
    await act(() => result.current.pressCell(FIRST, false));
    await act(() => {
      window.dispatchEvent(new PointerEvent('pointercancel'));
    });
    await act(() => result.current.enterCell(SECOND));
    expect(result.current.selection).toMatchObject({
      anchor: FIRST,
      focus: FIRST,
    });
  });

  it('취소가 없으면 끄는 동안 들어간 셀까지 넓힌다', async () => {
    const { result, act } = await renderHook(() => useTableSelection());
    await act(() => result.current.pressCell(FIRST, false));
    await act(() => result.current.enterCell(SECOND));
    expect(result.current.selection).toMatchObject({
      anchor: FIRST,
      focus: SECOND,
    });
  });
});
