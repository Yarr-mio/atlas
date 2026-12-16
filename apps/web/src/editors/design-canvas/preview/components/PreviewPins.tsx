import {
  pinLabel,
  type ScreenDescriptionView,
  type ScreenNodeView,
} from '@polaris/doc-model';
import { pinName } from '@/editors/design-canvas/descriptions/lib/pin-name';
import {
  framePinPlaces,
  PIN_MARK_CLASS,
  pinMarkPosition,
} from '@/editors/design-canvas/descriptions/lib/pin-place';
import { cx } from '@/ui';

export interface PreviewPinsProps {
  nodes: readonly ScreenNodeView[];
  frame: ScreenNodeView;
  descriptions: readonly ScreenDescriptionView[];
  /** 화면 배율: 핀 자리를 무대 px로 바꾼다(핀 크기는 그대로) */
  scale: number;
}

/**
 * 미리보기 화면 위 번호 핀(PV-4 · C18): 캔버스 · 스토리보드와 같은 자리 규칙으로 요소 디스크립션 번호를 보인다.
 * 읽기 전용이라 누를 수 없고, 아래 클릭 동작 자리를 가리지 않는다
 */
export function PreviewPins({
  nodes,
  frame,
  descriptions,
  scale,
}: PreviewPinsProps) {
  return framePinPlaces(nodes, descriptions, frame).map((place) => (
    <span
      key={place.description.id}
      role="img"
      aria-label={pinName(frame, place.number)}
      className={cx('pointer-events-none', PIN_MARK_CLASS)}
      style={pinMarkPosition(place, scale)}
    >
      {pinLabel(place.number)}
    </span>
  ));
}
