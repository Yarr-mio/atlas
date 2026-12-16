import { isEditorTarget } from '@/shared/editor-target';

/** IA 편집기 · 그 오른쪽 패널 안(또는 아무것도 잡지 않은 화면)에서, 입력칸 · 열린 창 밖으로 온 키인지 */
export const isIaKeyTarget = (
  target: EventTarget | null,
  editor: Element | null,
  panel: Element | null,
): boolean => isEditorTarget(target, editor) || isEditorTarget(target, panel);
