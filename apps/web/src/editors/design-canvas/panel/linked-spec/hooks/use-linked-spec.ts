import type { ScreenNodeView } from '@polaris/doc-model';
import { type RefObject, useCallback, useMemo, useState } from 'react';
import type { CanvasView, CanvasViewport } from '@/editors/canvas';
import type { LinkedSpecValue } from '@/editors/design-canvas/panel/linked-spec/hooks/linked-spec-context';
import { absoluteBoxes } from '@/editors/design-canvas/selection';

export interface LinkedSpecInput {
  nodes: readonly ScreenNodeView[];
  selectedIds: ReadonlySet<string>;
  setSelected: (ids: ReadonlySet<string>) => void;
  viewRef: RefObject<CanvasView | null>;
}

/** 펼치기 전 설계 위치(SP-10) */
interface DesignPlace {
  readonly selected: readonly string[];
  readonly viewport: CanvasViewport | undefined;
}

/**
 * 연결 명세 상태(10절): 펼침, 펼치기 전 설계 위치(SP-10), 노드를 골라 펼치기(openOn, SP-11 — 캔버스 열기 요청
 * CanvasFocus가 부른다)와 그때 패널을 그 절로 스크롤할 요청(결정 8)
 */
export function useLinkedSpec({
  nodes,
  selectedIds,
  setSelected,
  viewRef,
}: LinkedSpecInput): LinkedSpecValue {
  const [open, setOpenState] = useState(false);
  const scroll = useSpecScroll();
  const place = useDesignPlace({ selectedIds, setSelected, viewRef });
  const reveal = useCallback(
    (nodeId: string) => {
      setSelected(new Set([nodeId]));
      const box = absoluteBoxes(nodes).get(nodeId);
      if (box) {
        viewRef.current?.reveal(box);
      }
    },
    [nodes, setSelected, viewRef],
  );
  const { remember, forget, restore } = place;
  const requestScroll = scroll.request;
  const setOpen = useCallback(
    (next: boolean) => {
      if (next) {
        remember();
      } else {
        forget();
      }
      setOpenState(next);
    },
    [remember, forget],
  );
  const returnToDesign = useCallback(() => {
    restore();
    setOpenState(false);
  }, [restore]);
  const openOn = useCallback(
    (nodeId: string) => {
      remember();
      setOpenState(true);
      requestScroll();
      reveal(nodeId);
    },
    [remember, reveal, requestScroll],
  );
  return useMemo(
    () => ({
      open,
      setOpen,
      canReturn: place.kept,
      returnToDesign,
      reveal,
      openOn,
      scrollPending: scroll.pending,
      scrolled: scroll.scrolled,
    }),
    [open, setOpen, place.kept, returnToDesign, reveal, openOn, scroll],
  );
}

/** `연결 명세 열기` 도착 때 패널을 그 절로 스크롤할 요청(결정 8) */
function useSpecScroll() {
  const [pending, setPending] = useState(false);
  const request = useCallback(() => setPending(true), []);
  const scrolled = useCallback(() => setPending(false), []);
  return useMemo(
    () => ({ pending, request, scrolled }),
    [pending, request, scrolled],
  );
}

type PlaceInput = Pick<
  LinkedSpecInput,
  'selectedIds' | 'setSelected' | 'viewRef'
>;

/** 펼치기 전 설계 위치(SP-10)를 한 번 기억하고, 돌아가거나 접으면 잊는다 */
function useDesignPlace({ selectedIds, setSelected, viewRef }: PlaceInput) {
  const [place, setPlace] = useState<DesignPlace | null>(null);
  const remember = useCallback(() => {
    setPlace(
      (kept) =>
        kept ?? {
          selected: [...selectedIds],
          viewport: viewRef.current?.viewport(),
        },
    );
  }, [selectedIds, viewRef]);
  const forget = useCallback(() => setPlace(null), []);
  const restore = useCallback(() => {
    if (place) {
      setSelected(new Set(place.selected));
      if (place.viewport) {
        viewRef.current?.restore(place.viewport);
      }
    }
    setPlace(null);
  }, [place, setSelected, viewRef]);
  return { kept: place !== null, remember, forget, restore };
}
