import { selectPolicyTable } from '@polaris/doc-model';
import { useCallback, useState } from 'react';
import type * as Y from 'yjs';
import { useDocSelector } from '@/shared/collab';

/** `가져올 표`의 새 표 값. 나머지 값은 기존 표 id */
export const NEW_TABLE = 'new';

/** 가져올 표(POL-10): 새 표 또는 기존 표. 고른 표를 누가 지우면 새 표로 본다 */
export function useImportTarget(doc: Y.Doc) {
  const [picked, setTarget] = useState<string>(NEW_TABLE);
  const selectTarget = useCallback(
    (current: Y.Doc) =>
      picked === NEW_TABLE ? undefined : selectPolicyTable(current, picked),
    [picked],
  );
  const table = useDocSelector(doc, selectTarget);
  return { table, target: table ? table.id : NEW_TABLE, setTarget };
}
