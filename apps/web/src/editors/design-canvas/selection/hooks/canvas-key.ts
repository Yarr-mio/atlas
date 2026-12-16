import { isEditorTarget, TEXT_FIELD_SELECTOR } from '@/shared/editor-target';

const TEXT_FIELD_OR_TREE = `${TEXT_FIELD_SELECTOR}, [role="tree"]`;

/** 이 편집기 안(또는 아무것도 잡지 않은 화면)에서, 입력칸 · 레이어 트리 · 창 · 메뉴 밖으로 온 키인지 */
export function isCanvasKey(
  event: KeyboardEvent,
  scope: Element | null,
): boolean {
  return isEditorTarget(event.target, scope, {
    textFields: TEXT_FIELD_OR_TREE,
  });
}
