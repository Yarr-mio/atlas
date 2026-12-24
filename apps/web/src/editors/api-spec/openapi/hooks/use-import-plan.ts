import {
  API_IMPORT_TYPES,
  importApiSpec,
  liveItemIds,
  planApiImport,
} from '@polaris/doc-model';
import { useCallback, useState } from 'react';
import type * as Y from 'yjs';
import { useApiSpec } from '@/editors/api-spec/hooks/api-spec-context';
import type { ApiSpecDraft } from '@/editors/api-spec/openapi/lib/openapi-file';
import { useDocSelector } from '@/shared/collab';
import { asUndoStep } from '@/shared/undo';

/**
 * 지금 문서에 가져오면 바뀔 것과 반영. 반영은 ⌘Z 한 번으로 되돌아온다.
 * 지우는 것은 미리보기를 열 때 있던 항목뿐이다: 그 뒤 팀원이 만든 것이 "파일에 없는 것"으로 지워지지 않는다
 */
export function useImportPlan(draft: ApiSpecDraft) {
  const { doc, undoOrigin } = useApiSpec();
  const [known] = useState(() => liveItemIds(doc));
  const [failed, setFailed] = useState(false);
  const plan = useDocSelector(
    doc,
    useCallback(
      (current: Y.Doc) => planApiImport(current, draft, known),
      [draft, known],
    ),
  );
  const apply = (): boolean => {
    try {
      asUndoStep(undoOrigin, () =>
        importApiSpec(doc, draft, { known, origin: undoOrigin }),
      );
      return true;
    } catch {
      setFailed(true);
      return false;
    }
  };
  const isEmpty = API_IMPORT_TYPES.every((type) => plan[type].length === 0);
  return { plan, isEmpty, failed, apply };
}
