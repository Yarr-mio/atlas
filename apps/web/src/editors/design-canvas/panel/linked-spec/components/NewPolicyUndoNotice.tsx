import { useNewPolicyUndoNotice } from '@/editors/design-canvas/panel/linked-spec/hooks/use-new-policy-undo-notice';
import { NEW_POLICY_UNDO_NOTICE } from '@/editors/design-canvas/panel/linked-spec/lib/new-policy-undo';
import type { UndoOrigin } from '@/shared/undo';
import { Toast } from '@/ui';

/** 화면 설계 ⌘Z로 새 정책 참조만 되돌아갔다는 안내(SP-6). 정책 정의표의 행 · 표는 그대로다 */
export function NewPolicyUndoNotice({
  undoOrigin,
}: {
  undoOrigin: UndoOrigin;
}) {
  return useNewPolicyUndoNotice(undoOrigin) ? (
    <div className="fixed bottom-6 left-1/2 z-20 -translate-x-1/2">
      <Toast>{NEW_POLICY_UNDO_NOTICE}</Toast>
    </div>
  ) : null;
}
