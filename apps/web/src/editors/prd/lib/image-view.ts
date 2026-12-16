import type { Node } from 'prosemirror-model';
import type { EditorView, NodeView } from 'prosemirror-view';
import { ImageAttr } from '@/editors/prd/lib/prd-schema';

/** asset_id → 표시할 주소(presigned GET) */
export type ImageUrlResolver = (assetId: string) => Promise<string>;

/** 모서리 손잡이로 줄일 수 있는 가장 작은 너비 */
export const IMAGE_MIN_WIDTH = 40;

export const IMAGE_CLASS = 'prd-image';
export const IMAGE_SELECTED_CLASS = 'prd-image-selected';
const FRAME_CLASS = 'prd-image-frame';
const HANDLE_CLASS = 'prd-image-handle';
const ALIGN_ATTR = 'data-align';
const IMAGE_ALT = '본문 이미지';
const HANDLE_LABEL = '이미지 크기 조절';

function px(value: number): string {
  return `${value}px`;
}

/**
 * 본문 이미지(PRD-12 · 13). 정렬 · 너비는 노드 속성, 오른쪽 아래 손잡이를 끌면 너비가 바뀐다(포인터 취소면 그대로).
 * 문단 사이로 끌어 옮기기는 노드의 draggable(ProseMirror)이 한다
 */
export class ImageView implements NodeView {
  readonly dom: HTMLElement;
  private readonly frame: HTMLElement;
  private readonly img: HTMLImageElement;
  private readonly handle: HTMLElement;
  private node: Node;
  /** 손잡이를 끄는 중이면 그 리스너를 떼는 함수 */
  private stopResize: (() => void) | null = null;

  constructor(
    node: Node,
    private readonly view: EditorView,
    private readonly getPos: () => number | undefined,
    resolveUrl: ImageUrlResolver,
  ) {
    this.node = node;
    this.dom = document.createElement('div');
    this.dom.className = IMAGE_CLASS;
    this.frame = document.createElement('div');
    this.frame.className = FRAME_CLASS;
    this.img = document.createElement('img');
    this.img.alt = IMAGE_ALT;
    this.img.draggable = false;
    this.handle = document.createElement('span');
    this.handle.className = HANDLE_CLASS;
    this.handle.setAttribute('role', 'separator');
    this.handle.setAttribute('aria-label', HANDLE_LABEL);
    this.handle.addEventListener('pointerdown', this.startResize);
    this.frame.append(this.img, this.handle);
    this.dom.append(this.frame);
    this.render();
    resolveUrl(String(node.attrs[ImageAttr.AssetId])).then(
      (url) => {
        this.img.src = url;
      },
      () => undefined,
    );
  }

  update(node: Node): boolean {
    if (
      node.type !== this.node.type ||
      node.attrs[ImageAttr.AssetId] !== this.node.attrs[ImageAttr.AssetId]
    ) {
      return false;
    }
    this.node = node;
    this.render();
    return true;
  }

  selectNode(): void {
    this.dom.classList.add(IMAGE_SELECTED_CLASS);
  }

  deselectNode(): void {
    this.dom.classList.remove(IMAGE_SELECTED_CLASS);
  }

  stopEvent(event: Event): boolean {
    return event.target === this.handle;
  }

  ignoreMutation(): boolean {
    return true;
  }

  destroy(): void {
    this.handle.removeEventListener('pointerdown', this.startResize);
    this.stopResize?.();
  }

  private render(): void {
    this.dom.setAttribute(ALIGN_ATTR, String(this.node.attrs[ImageAttr.Align]));
    const width = this.node.attrs[ImageAttr.Width] as number | null;
    this.img.style.width = width === null ? '' : px(width);
  }

  private readonly startResize = (event: PointerEvent): void => {
    event.preventDefault();
    this.stopResize?.();
    const startX = event.clientX;
    const startWidth = this.img.getBoundingClientRect().width;
    const maxWidth = this.dom.clientWidth;
    let width = startWidth;
    // 손잡이를 끄는 동안 노드 끌어 옮기기가 시작되지 않게 한다
    this.dom.draggable = false;
    this.handle.setPointerCapture(event.pointerId);

    const onMove = (move: PointerEvent) => {
      width = Math.min(
        maxWidth,
        Math.max(IMAGE_MIN_WIDTH, startWidth + move.clientX - startX),
      );
      this.img.style.width = px(width);
    };
    const stop = () => {
      this.handle.removeEventListener('pointermove', onMove);
      this.handle.removeEventListener('pointerup', onUp);
      this.handle.removeEventListener('pointercancel', onCancel);
      this.dom.draggable = true;
      this.stopResize = null;
    };
    const onCancel = () => {
      stop();
      this.render();
    };
    const onUp = () => {
      stop();
      const pos = this.getPos();
      if (pos !== undefined) {
        this.view.dispatch(
          this.view.state.tr.setNodeAttribute(
            pos,
            ImageAttr.Width,
            Math.round(width),
          ),
        );
      }
    };
    this.stopResize = stop;
    this.handle.addEventListener('pointermove', onMove);
    this.handle.addEventListener('pointerup', onUp);
    this.handle.addEventListener('pointercancel', onCancel);
  };
}
