import { pinLabel, type ScreenNodeView } from '@polaris/doc-model';
import { useViewport } from '@xyflow/react';
import { useContext } from 'react';
import { useDescriptionsContext } from '@/editors/design-canvas/descriptions/hooks/descriptions-context';
import { pinName } from '@/editors/design-canvas/descriptions/lib/pin-name';
import { DesignCanvasContext } from '@/editors/design-canvas/hooks/design-canvas-context';
import {
  PIN_MARK_CLASS,
  pinMarkPosition,
  pinPlaces,
} from '@/editors/design-canvas/descriptions/lib/pin-place';
import { PIN_ATTRIBUTE } from '@/editors/design-canvas/lib/pin-attribute';
import { cx } from '@/ui';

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
  const byId = useContext(DesignCanvasContext);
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
            aria-label={pinName(
              byId.get(place.description.frame ?? ''),
              place.number,
            )}
            aria-pressed={picked}
            className={cx(
              'nodrag nopan pointer-events-auto',
              PIN_MARK_CLASS,
              picked && 'outline-2 outline-offset-2 outline-accent',
            )}
            style={pinMarkPosition(place, zoom, { x, y })}
            onClick={() => show(place.description)}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}
