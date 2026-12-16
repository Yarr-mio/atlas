import { PRD_IMAGE_NODE } from '@polaris/schema';
import { EditorState } from 'prosemirror-state';
import { EditorView } from 'prosemirror-view';
import { afterEach, describe, expect, it } from 'vitest';
import { ImageView } from '@/editors/prd/lib/image-view';
import { ImageAttr, prdSchema } from '@/editors/prd/lib/prd-schema';

const HOST_WIDTH = '600px';
const START_WIDTH = 200;
const PRESS_X = 100;
const DRAG = 80;
const MOUSE_POINTER = 1;
const NEVER_LOADS = () => new Promise<string>(() => undefined);

let host: HTMLElement | null = null;

afterEach(() => {
  host?.remove();
  host = null;
});

function mountImage() {
  host = document.createElement('div');
  host.style.width = HOST_WIDTH;
  document.body.append(host);
  const image = prdSchema.nodes[PRD_IMAGE_NODE].create({
    [ImageAttr.AssetId]: 'asset',
    [ImageAttr.Width]: START_WIDTH,
  });
  const view = new EditorView(host, {
    state: EditorState.create({
      doc: prdSchema.topNodeType.create(null, [image]),
    }),
    nodeViews: {
      [PRD_IMAGE_NODE]: (node, editor, getPos) =>
        new ImageView(node, editor, getPos, NEVER_LOADS),
    },
  });
  const handle = host.querySelector<HTMLElement>('[role="separator"]')!;
  const img = host.querySelector('img')!;
  const width = (): unknown =>
    view.state.doc.firstChild?.attrs[ImageAttr.Width];
  return { view, handle, img, width };
}

function pointer(target: Element, type: string, clientX: number) {
  target.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      clientX,
      pointerId: MOUSE_POINTER,
    }),
  );
}

describe('본문 이미지 크기 손잡이(PRD-12 · 리뷰 #2)', () => {
  it('끄는 중 포인터가 취소(pointercancel)되면 너비가 그대로고, 뒤의 놓기도 쓰지 않는다', () => {
    const { handle, img, width } = mountImage();
    pointer(handle, 'pointerdown', PRESS_X);
    pointer(handle, 'pointermove', PRESS_X + DRAG);
    expect(img.style.width).toBe(`${START_WIDTH + DRAG}px`);

    pointer(handle, 'pointercancel', PRESS_X + DRAG);
    expect(img.style.width).toBe(`${START_WIDTH}px`);
    pointer(handle, 'pointerup', PRESS_X + DRAG);
    expect(width()).toBe(START_WIDTH);
  });

  it('끄는 중에 화면이 없어지면(destroy) 리스너를 뗀다', () => {
    const { view, handle, img } = mountImage();
    pointer(handle, 'pointerdown', PRESS_X);
    view.destroy();
    pointer(handle, 'pointermove', PRESS_X + DRAG);
    expect(img.style.width).toBe(`${START_WIDTH}px`);
  });

  it('놓으면 끈 너비를 문서에 쓴다', () => {
    const { handle, width } = mountImage();
    pointer(handle, 'pointerdown', PRESS_X);
    pointer(handle, 'pointermove', PRESS_X + DRAG);
    pointer(handle, 'pointerup', PRESS_X + DRAG);
    expect(width()).toBe(START_WIDTH + DRAG);
  });
});
