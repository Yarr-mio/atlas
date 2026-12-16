import { useEffect, useState } from 'react';
import type { DescriptionsValue } from '@/editors/design-canvas/descriptions';
import {
  type CanvasFocus,
  CanvasFocusKind,
} from '@/editors/design-canvas/lib/canvas-focus';

export interface FocusRequestProps {
  focus?: CanvasFocus;
  /** 할 일을 마쳤다. 부모가 요청을 지워 다시 열 때 되풀이하지 않는다 */
  onFocused?: () => void;
}

export interface FocusRequestEditor {
  selection: { selectOne: (id: string | null) => void };
  descriptions: { value: DescriptionsValue };
}

/**
 * 캔버스를 열 때 넘겨받은 할 일(스토리보드 ↗ · 번호 · 디스크립션 추가)을 한 번 한다: 고르기 · 핀 강조 ·
 * 화면 디스크립션 입력칸 열기. 처음 맞출 노드(그 화면 프레임)를 돌려주고, 맞춤은 캔버스가 처음 열 때 한다
 */
export function useFocusRequest(
  { focus, onFocused }: FocusRequestProps,
  { selection, descriptions }: FocusRequestEditor,
): readonly string[] | undefined {
  const [initialFit] = useState(() => focus && [focus.frameId]);
  const { selectOne } = selection;
  const { descriptions: list, pick, setDescribing } = descriptions.value;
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
  return initialFit;
}
