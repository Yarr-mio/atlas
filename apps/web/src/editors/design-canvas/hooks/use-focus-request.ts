import { useEffect } from 'react';
import type { DescriptionsValue } from '@/editors/design-canvas/descriptions';
import {
  type CanvasFocus,
  CanvasFocusKind,
} from '@/editors/design-canvas/lib/canvas-focus';

export interface FocusRequestInput {
  focus: CanvasFocus | undefined;
  /** 할 일을 마쳤다. 부모가 요청을 지워 다시 열 때 되풀이하지 않는다 */
  onFocused: (() => void) | undefined;
  selectOne: (id: string | null) => void;
  descriptions: DescriptionsValue;
}

/**
 * 캔버스를 열 때 넘겨받은 할 일(스토리보드 ↗ · 번호 · 디스크립션 추가)을 한 번 한다. 화면 맞춤은 캔버스가
 * 처음 열 때(initialFitIds) 하고, 여기서는 고르기 · 핀 강조 · 화면 디스크립션 입력칸 열기만 한다
 */
export function useFocusRequest({
  focus,
  onFocused,
  selectOne,
  descriptions,
}: FocusRequestInput): void {
  const { descriptions: list, pick, setDescribing } = descriptions;
  useEffect(() => {
    if (!focus) {
      return;
    }
    const pinned =
      focus.kind === CanvasFocusKind.Pin
        ? list.find((description) => description.id === focus.descriptionId)
        : undefined;
    if (pinned) {
      pick(pinned);
    } else {
      setDescribing(
        focus.kind === CanvasFocusKind.Describe ? focus.frameId : null,
      );
      selectOne(focus.frameId);
    }
    onFocused?.();
  }, [focus, onFocused, list, pick, setDescribing, selectOne]);
}
