import { selectCanvasNodes } from '@polaris/doc-model';
import { type RefObject, useEffect, useRef } from 'react';
import type * as Y from 'yjs';
import {
  type CanvasBox,
  type CanvasPoint,
  type CanvasSize,
  type CanvasView,
  LOD_ZOOM,
  useCanvasFitPending,
  useCanvasSize,
} from '@/editors/canvas';
import { CARD_ATTRIBUTE } from '@/editors/policy/hooks/use-resize';
import {
  type LinkRowLayout,
  linkRowViewport,
  tableCornerViewport,
} from '@/editors/policy/lib/link-row-view';
import { SELECTION_BAR_LABEL } from '@/editors/policy/lib/selection-actions';

/** 연결 패널을 여는 요청 하나(`연결 편집` 한 번 · 따라가기 도착 한 번). 객체가 같으면 같은 요청이다 */
export interface LinkRowRequest {
  readonly rowId: string;
  readonly tableId: string | undefined;
}

export interface RevealLinkRowInput {
  doc: Y.Doc;
  viewRef: RefObject<CanvasView | null>;
  request: LinkRowRequest | null;
  /** 그 행의 `#` 칸. 화면 밖 · 축소 배율이라 그리지 않았으면 null */
  cell: HTMLElement | null;
}

interface Handled {
  readonly request: LinkRowRequest;
  readonly width: number;
  readonly height: number;
}

function boxOf(element: Element, view: CanvasView, zoom: number): CanvasBox {
  const rect = element.getBoundingClientRect();
  const corner = view.toCanvasPoint({ x: rect.left, y: rect.top });
  return { ...corner, width: rect.width / zoom, height: rect.height / zoom };
}

function measure(cell: HTMLElement, view: CanvasView): LinkRowLayout | null {
  const card = cell.closest(`[${CARD_ATTRIBUTE}]`);
  if (!card) {
    return null;
  }
  const { zoom } = view.viewport();
  const bar = card.querySelector(`[aria-label="${SELECTION_BAR_LABEL}"]`);
  return {
    card: boxOf(card, view, zoom),
    row: boxOf(cell, view, zoom),
    bar: bar ? boxOf(bar, view, zoom) : null,
  };
}

/** 표 왼쪽 위(문서의 표 위치). 행을 아직 그리지 않았을 때 먼저 그 표로 간다 */
function tableCorner(
  doc: Y.Doc,
  tableId: string | undefined,
): CanvasPoint | null {
  const table = selectCanvasNodes(doc).find(({ id }) => id === tableId);
  return table ? { x: table.x, y: table.y } : null;
}

const samePass = (done: Handled | null, next: Handled): boolean =>
  done?.request === next.request &&
  done.width === next.width &&
  done.height === next.height;

/** 그 행을 잴 수 있으면(그렸고 축소 배율이 아님) 맞추고 true. 아직 그리지 않았으면 false */
function fitRow(
  cell: HTMLElement | null,
  view: CanvasView,
  size: CanvasSize,
): boolean {
  const layout =
    cell && view.viewport().zoom >= LOD_ZOOM ? measure(cell, view) : null;
  if (!layout) {
    return false;
  }
  const next = linkRowViewport(layout, view.viewport(), size);
  if (next) {
    view.restore(next);
  }
  return true;
}

/**
 * 연결 패널을 열 때(POL-12) · 따라가기로 정책 행에 올 때(TR-2) 그 행의 `#` 칸이 보이는 영역(패널을 뺀
 * 캔버스의 여백 안)에 없으면 화면을 옮긴다. 전체 보기가 끝난 뒤 보고, 패널이 열려 캔버스가 좁아지면 다시 본다. 행을 아직 그리지
 * 않았으면(화면 밖 · 축소 배율) 그 표로 한 번 옮기고 행이 그려지면 맞춘다. 맞춘 뒤 사용자가 옮긴 화면은 두고
 * 다음 요청 · 캔버스 크기 변경 때만 다시 본다
 */
export function useRevealLinkRow({
  doc,
  viewRef,
  request,
  cell,
}: RevealLinkRowInput): void {
  const { width, height } = useCanvasSize();
  const fitPending = useCanvasFitPending();
  const ready = width > 0 && height > 0 && !fitPending;
  const handled = useRef<Handled | null>(null);
  const movedToTable = useRef<LinkRowRequest | null>(null);
  useEffect(() => {
    const view = viewRef.current;
    if (!request || !view || !ready) {
      return;
    }
    const current = { request, width, height };
    if (samePass(handled.current, current)) {
      return;
    }
    const tried =
      handled.current?.request === request || movedToTable.current === request;
    if (fitRow(cell, view, { width, height })) {
      handled.current = current;
      return;
    }
    const corner = tried ? null : tableCorner(doc, request.tableId);
    if (corner) {
      movedToTable.current = request;
      view.restore(tableCornerViewport(corner, view.viewport()));
    }
  }, [doc, viewRef, request, cell, width, height, ready]);
}
