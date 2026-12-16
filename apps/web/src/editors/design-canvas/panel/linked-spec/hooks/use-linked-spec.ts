import type { ScreenNodeView } from '@polaris/doc-model';
import {
  type RefObject,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { CanvasView, CanvasViewport } from '@/editors/canvas';
import type { LinkedSpecValue } from '@/editors/design-canvas/panel/linked-spec/hooks/linked-spec-context';
import { absoluteBoxes } from '@/editors/design-canvas/selection';

export interface LinkedSpecInput {
  nodes: readonly ScreenNodeView[];
  selectedIds: ReadonlySet<string>;
  setSelected: (ids: ReadonlySet<string>) => void;
  viewRef: RefObject<CanvasView | null>;
  /** 흐름 단계 등 밖에서 연 노드(SP-11). 바뀔 때마다 그 노드를 골라 연결 명세를 펼친다. 마지막 값만 따른다 */
  focus: string | null;
}

/** 펼치기 전 설계 위치(SP-10) */
interface DesignPlace {
  readonly selected: readonly string[];
  readonly viewport: CanvasViewport | undefined;
}

/**
 * 연결 명세 상태(10절): 펼침, 펼치기 전 설계 위치(SP-10), 밖에서 열기(SP-11).
 * 밖에서 연 노드가 아직 문서에 없으면(불러오는 중) 생길 때 연다. 그 사이 다른 노드로 바뀌면 마지막 것만 연다
 */
export function useLinkedSpec({
  nodes,
  selectedIds,
  setSelected,
  viewRef,
  focus,
}: LinkedSpecInput): LinkedSpecValue {
  const [open, setOpenState] = useState(false);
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
  const expand = useCallback(() => {
    remember();
    setOpenState(true);
  }, [remember]);
  useOpenFrom(focus, nodes, expand, reveal);
  return useMemo(
    () => ({
      open,
      setOpen,
      canReturn: place.kept,
      returnToDesign,
      reveal,
    }),
    [open, setOpen, place.kept, returnToDesign, reveal],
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

/** 밖에서 연 노드가 문서에 있으면 한 번만 연다(같은 값으로 다시 그려도 다시 열지 않는다) */
function useOpenFrom(
  focus: string | null,
  nodes: readonly ScreenNodeView[],
  expand: () => void,
  reveal: (nodeId: string) => void,
) {
  const handled = useRef<string | null>(null);
  const present = focus !== null && nodes.some((node) => node.id === focus);
  useEffect(() => {
    if (!present || focus === null || handled.current === focus) {
      return;
    }
    handled.current = focus;
    expand();
    reveal(focus);
  }, [focus, present, expand, reveal]);
}
