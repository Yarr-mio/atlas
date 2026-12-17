import type { ScreenNodeView } from '@polaris/doc-model';
import { useEffect, useRef, useState } from 'react';
import type { DescriptionsValue } from '@/editors/design-canvas/descriptions';
import {
  type CanvasFocus,
  CanvasFocusKind,
  focusNodeOf,
} from '@/editors/design-canvas/lib/canvas-focus';

export interface FocusRequestProps {
  focus?: CanvasFocus;
  /** 할 일을 마쳤다. 부모가 요청을 지워 다시 열 때 되풀이하지 않는다 */
  onFocused?: () => void;
}

export interface FocusRequestEditor {
  nodes: readonly ScreenNodeView[];
  selection: { selectOne: (id: string | null) => void };
  descriptions: { value: DescriptionsValue };
  /** 노드를 골라 보여 주고 연결 명세를 펼친다(SP-11). reveal은 고르고 화면만 옮긴다 */
  linkedSpec: {
    openOn: (nodeId: string) => void;
    reveal: (nodeId: string) => void;
  };
}

/**
 * 캔버스를 열 때 넘겨받은 할 일(스토리보드 ↗ · 번호 · 디스크립션 추가 · 흐름 단계의 연결 명세)을 한 번 한다:
 * 고르기 · 핀 강조 · 화면 디스크립션 입력칸 열기 · 연결 명세 펼치기. 처음 맞출 노드를 돌려주고, 맞춤은 캔버스가
 * 처음 열 때 한다. 캔버스가 이미 열려 있을 때 온 할 일(연결 따라가기 등)은 그 노드 · 핀으로 화면도 옮긴다.
 * 연결 명세 대상이 아직 문서에 없으면(불러오는 중) 생길 때 한다. 그 사이 바뀌면 마지막 것만 한다
 */
export function useFocusRequest(
  { focus, onFocused }: FocusRequestProps,
  { nodes, selection, descriptions, linkedSpec }: FocusRequestEditor,
): readonly string[] | undefined {
  const [initialFocus] = useState(focus);
  const [initialFit] = useState(() => focus && [focusNodeOf(focus)]);
  const { selectOne } = selection;
  const { openOn, reveal } = linkedSpec;
  const { descriptions: list, pick, show, setDescribing } = descriptions.value;
  const specTarget =
    focus?.kind === CanvasFocusKind.Spec &&
    nodes.some((node) => node.id === focus.nodeId)
      ? focus.nodeId
      : null;
  const handledSpec = useRef<CanvasFocus | null>(null);
  useEffect(() => {
    if (specTarget === null || !focus || handledSpec.current === focus) {
      return;
    }
    handledSpec.current = focus;
    openOn(specTarget);
    onFocused?.();
  }, [focus, specTarget, openOn, onFocused]);
  useEffect(() => {
    if (!focus || focus.kind === CanvasFocusKind.Spec) {
      return;
    }
    const pinned =
      focus.kind === CanvasFocusKind.Pin
        ? list.find((description) => description.id === focus.descriptionId)
        : undefined;
    const opened = focus !== initialFocus;
    if (pinned) {
      (opened ? show : pick)(pinned);
    } else {
      setDescribing(
        focus.kind === CanvasFocusKind.Describe ? focus.frameId : null,
      );
      (opened ? reveal : selectOne)(focus.frameId);
    }
    onFocused?.();
  }, [
    focus,
    initialFocus,
    onFocused,
    list,
    pick,
    show,
    setDescribing,
    selectOne,
    reveal,
  ]);
  return initialFit;
}
