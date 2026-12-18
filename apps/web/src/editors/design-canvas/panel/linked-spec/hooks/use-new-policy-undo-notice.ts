import { useEffect } from 'react';
import { NEW_POLICY_UNDO_MARK } from '@/editors/design-canvas/panel/linked-spec/lib/new-policy-undo';
import { onUndoMark, type UndoOrigin } from '@/shared/undo';
import { useExpiringState } from '@/shared/use-expiring-state';

const NOTICE_MS = 4000;

/** `새 정책 만들기`로 단 참조를 ⌘Z로 되돌렸는지(SP-6). ⌘Z마다 다시 보이고 잠시 뒤 사라진다 */
export function useNewPolicyUndoNotice(undoOrigin: UndoOrigin): boolean {
  const [undone, setUndone] = useExpiringState<number>(NOTICE_MS);
  useEffect(
    () =>
      onUndoMark(undoOrigin, NEW_POLICY_UNDO_MARK, () =>
        setUndone((count = 0) => count + 1),
      ),
    [undoOrigin, setUndone],
  );
  return undone !== undefined;
}
