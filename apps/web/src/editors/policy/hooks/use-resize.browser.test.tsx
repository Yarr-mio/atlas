import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-react';
import { ResizeAxis, useResize } from '@/editors/policy/hooks/use-resize';

const START_SIZE = 120;
const MIN_SIZE = 40;
const PRESS_X = 100;
const DRAG = 30;
const NO_PREVIEW = 'none';

function Probe({ commit }: { commit: (size: number) => void }) {
  const { preview, start } = useResize();
  return (
    <div>
      <span
        data-testid="handle"
        onPointerDown={(event) =>
          start(event, {
            id: 'column',
            axis: ResizeAxis.Width,
            size: START_SIZE,
            min: MIN_SIZE,
            commit,
          })
        }
      >
        손잡이
      </span>
      <output data-testid="preview">{preview?.size ?? NO_PREVIEW}</output>
    </div>
  );
}

function pointer(target: EventTarget, type: string, clientX: number) {
  target.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX }));
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('정책 열 너비 · 행 높이 끌기(POL-26 · 리뷰 #2)', () => {
  it('끄는 중 포인터가 취소(pointercancel)되면 미리보기가 사라지고 문서에 쓰지 않는다', async () => {
    const commit = vi.fn();
    const screen = await render(<Probe commit={commit} />);
    pointer(screen.getByTestId('handle').element(), 'pointerdown', PRESS_X);
    pointer(window, 'pointermove', PRESS_X + DRAG);
    await expect
      .element(screen.getByTestId('preview'))
      .toHaveTextContent(String(START_SIZE + DRAG));

    pointer(window, 'pointercancel', PRESS_X + DRAG);
    await expect
      .element(screen.getByTestId('preview'))
      .toHaveTextContent(NO_PREVIEW);
    pointer(window, 'pointerup', PRESS_X + DRAG);
    expect(commit).not.toHaveBeenCalled();
  });

  it('끄는 중에 화면에서 빠지면 리스너를 떼어 놓기에도 쓰지 않는다', async () => {
    const commit = vi.fn();
    const screen = await render(<Probe commit={commit} />);
    pointer(screen.getByTestId('handle').element(), 'pointerdown', PRESS_X);
    await screen.unmount();
    pointer(window, 'pointerup', PRESS_X + DRAG);
    expect(commit).not.toHaveBeenCalled();
  });

  it('놓으면 끈 크기를 한 번 쓴다', async () => {
    const commit = vi.fn();
    const screen = await render(<Probe commit={commit} />);
    pointer(screen.getByTestId('handle').element(), 'pointerdown', PRESS_X);
    pointer(window, 'pointerup', PRESS_X + DRAG);
    expect(commit).toHaveBeenCalledExactlyOnceWith(START_SIZE + DRAG);
  });
});
