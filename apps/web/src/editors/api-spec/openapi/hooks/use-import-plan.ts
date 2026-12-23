import {
  API_IMPORT_TYPES,
  importApiSpec,
  planApiImport,
} from '@polaris/doc-model';
import { ItemChangeKind } from '@polaris/schema';
import { useCallback, useState } from 'react';
import type * as Y from 'yjs';
import { useApiSpec } from '@/editors/api-spec/hooks/api-spec-context';
import type { ApiSpecDraft } from '@/editors/api-spec/openapi/lib/openapi-file';
import { useDocSelector } from '@/shared/collab';
import { asUndoStep } from '@/shared/undo';

/** 지금 문서에 가져오면 바뀔 것과 반영. 반영은 ⌘Z 한 번으로 되돌아온다 */
export function useImportPlan(draft: ApiSpecDraft) {
  const { doc, undoOrigin } = useApiSpec();
  const [failed, setFailed] = useState(false);
  const plan = useDocSelector(
    doc,
    useCallback((current: Y.Doc) => planApiImport(current, draft), [draft]),
  );
  const changes = API_IMPORT_TYPES.flatMap((type) => plan[type]);
  const apply = (): boolean => {
    try {
      asUndoStep(undoOrigin, () => importApiSpec(doc, draft, undoOrigin));
      return true;
    } catch {
      setFailed(true);
      return false;
    }
  };
  return {
    plan,
    changes,
    deletes: changes.some(({ kind }) => kind === ItemChangeKind.enum.deleted),
    failed,
    apply,
  };
}
