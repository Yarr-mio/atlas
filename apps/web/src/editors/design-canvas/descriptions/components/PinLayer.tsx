import { pinLabel, type ScreenNodeView } from '@polaris/doc-model';
import { useViewport } from '@xyflow/react';
import { useDescriptionsContext } from '@/editors/design-canvas/descriptions/hooks/descriptions-context';
import { pinPlaces } from '@/editors/design-canvas/descriptions/lib/pin-place';
import { PIN_ATTRIBUTE } from '@/editors/design-canvas/lib/pin-attribute';
import { cx } from '@/ui';

/** 핀과 요소 모서리 사이 틈(화면 px). 핀이 선택 손잡이 · 요소 내용을 가리지 않는다 */
const PIN_GAP = 4;
/** 한 요소의 핀 사이 거리(화면 px, 핀 지름 20 + 틈 4) */
const PIN_STEP = 24;

export interface PinLayerProps {
  /** 끄는 중 미리보기를 덮은 노드(핀이 요소를 따라 움직인다) */
  shown: readonly ScreenNodeView[];
  /** 하나만 고른 노드. 고른 핀은 그 요소를 골랐을 때만 강조한다 */
  selectedId: string | null;
}

/**
 * 번호 핀 층(공통 캔버스 panels, DS-1): 요소 디스크립션마다 요소 왼쪽 위 모서리 바깥에 파란 번호 원을 그린다
 * (여럿이면 위 변을 따라 오른쪽으로).
 * 확대해도 크기가 같고, 누르면 그 핀을 고른다(요소를 고르고 핀을 강조)
 */
export function PinLayer({ shown, selectedId }: PinLayerProps) {
  const { descriptions, active, show } = useDescriptionsContext();
  const { x, y, zoom } = useViewport();
  return (
    <div className="pointer-events-none absolute inset-0 z-canvas-overlay overflow-hidden">
      {pinPlaces(shown, descriptions).map((place) => {
        const label = pinLabel(place.number);
        const picked =
          place.description.id === active &&
          place.description.target === selectedId;
        return (
          <button
            key={place.description.id}
            type="button"
            {...{ [PIN_ATTRIBUTE]: place.description.id }}
            aria-label={`번호 핀 ${label}`}
            aria-pressed={picked}
            className={cx(
              'nodrag nopan pointer-events-auto absolute flex size-5 -translate-full items-center justify-center rounded-full bg-accent text-tiny font-semibold text-text-inverse',
              picked && 'outline-2 outline-offset-2 outline-accent',
            )}
            style={{
              left: place.x * zoom + x - PIN_GAP + place.slot * PIN_STEP,
              top: place.y * zoom + y - PIN_GAP,
            }}
            onClick={() => show(place.description)}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}
