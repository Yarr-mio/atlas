import { useFlowEditor } from '@/editors/flow/hooks/flow-editor-context';
import { useFlowLinks } from '@/editors/flow/hooks/flow-links-context';
import { ScreenSlot, useScreenSlot } from '@/editors/links';

/**
 * 단계의 연결할 화면 · 요소 칸(FL-8): 두 칸의 연결, 살아 있는 대상, 고를 요소(연결한 화면 안), 연결 명세를 열 대상
 * (요소, 없으면 화면). 화면을 바꾸면 요소 칸은 비운다
 */
export function useStepScreens(stepId: string) {
  const { doc, undoOrigin } = useFlowEditor();
  const { screens } = useFlowLinks();
  const input = { doc, undoOrigin, itemId: stepId, source: screens };
  const screen = useScreenSlot({ ...input, slot: ScreenSlot.Screen });
  const element = useScreenSlot({ ...input, slot: ScreenSlot.Element });
  const liveScreen = screen.linked?.live ? screen.linked.id : null;
  const liveElement = element.linked?.live ? element.linked.id : null;
  const elements =
    screens?.screens.find((candidate) => candidate.id === liveScreen)
      ?.elements ?? [];
  const chooseScreen = (value: string) => {
    screen.choose(value || null);
    if (value !== liveScreen) {
      element.choose(null);
    }
  };
  return {
    screen,
    element,
    liveScreen,
    elements,
    specTarget: liveElement ?? liveScreen,
    chooseScreen,
  };
}
