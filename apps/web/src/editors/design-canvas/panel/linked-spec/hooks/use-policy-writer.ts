import {
  acknowledgePolicyUse,
  addCommonPolicy,
  addPolicyUse,
  policyRowSeen,
  policyRowState,
  type PolicyRowState,
  removePolicyUse,
} from '@polaris/doc-model';
import { useMemo } from 'react';
import type { PolicySource } from '@/editors/design-canvas/panel/linked-spec/hooks/policy-source-context';
import { NEW_POLICY_UNDO_MARK } from '@/editors/design-canvas/panel/linked-spec/lib/new-policy-undo';
import { useScreenPanel } from '@/editors/design-canvas/panel/hooks/screen-panel-context';
import { markUndoStep } from '@/shared/undo';

/**
 * 공통 정책 참조 쓰기(SP-6 · SP-9). 참조는 화면 설계 문서에(⌘Z 대상), 새 정책 행은 정책 정의표 문서에 쓴다
 * (화면 설계의 ⌘Z로는 지워지지 않고, 그 ⌘Z 단계에 안내 표시를 단다)
 */
export function usePolicyWriter(source: PolicySource) {
  const { doc, undoOrigin } = useScreenPanel();
  return useMemo(() => {
    const refer = (owner: string, row: PolicyRowState) =>
      addPolicyUse(
        doc,
        owner,
        {
          policyDocument: source.documentId,
          policyRow: row.rowId,
          seen: policyRowSeen(row),
        },
        undoOrigin,
      );
    return {
      refer,
      create: (owner: string, name: string) => {
        const rowId = addCommonPolicy(source.doc, name);
        const row = rowId ? policyRowState(source.doc, rowId) : null;
        const id = row ? refer(owner, row) : null;
        if (id) {
          markUndoStep(undoOrigin, NEW_POLICY_UNDO_MARK);
        }
        return id;
      },
      acknowledge: (id: string, row: PolicyRowState) =>
        acknowledgePolicyUse(doc, id, policyRowSeen(row), undoOrigin),
      remove: (id: string) => removePolicyUse(doc, id, undoOrigin),
    };
  }, [doc, undoOrigin, source]);
}
