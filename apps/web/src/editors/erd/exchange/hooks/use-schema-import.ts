import { applyErdImport, planErdImport, selectErd } from '@polaris/doc-model';
import { type RefObject, useMemo } from 'react';
import type * as Y from 'yjs';
import type { CanvasView } from '@/editors/canvas';
import {
  layoutTables,
  newTableSizes,
} from '@/editors/erd/exchange/lib/import-layout';
import type { PickedSchema } from '@/editors/erd/exchange/lib/schema-file';
import { estimateTableSize } from '@/editors/erd/lib/erd-config';
import { useDocSelector } from '@/shared/collab';
import type { UndoOrigin } from '@/shared/undo';

export interface SchemaImportInput {
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
  schema: PickedSchema;
  viewRef: RefObject<CanvasView | null>;
}

/** 미리보기에 보일 변경과 반영. 창을 연 사이 팀원이 문서를 고치면 변경도 다시 계산한다 */
export function useSchemaImport({
  doc,
  undoOrigin,
  schema,
  viewRef,
}: SchemaImportInput) {
  const erd = useDocSelector(doc, selectErd);
  const plan = useMemo(
    () => planErdImport(erd, schema.source),
    [erd, schema.source],
  );
  const apply = () => {
    const sizes = newTableSizes(plan);
    const occupied = viewRef.current?.nodeBoxes(estimateTableSize(0)) ?? [];
    const spots = layoutTables(sizes, occupied);
    applyErdImport(doc, plan, spots, undoOrigin);
    const [first] = spots;
    if (first) {
      const [id, at] = first;
      const size = sizes.get(id) ?? estimateTableSize(0);
      viewRef.current?.reveal({ ...at, ...size });
    }
  };
  // 읽은 테이블이 하나도 없으면 문서를 통째로 비우게 되므로 막는다
  const canApply = schema.source.tables.length > 0 && plan.changes.length > 0;
  return { plan, canApply, apply };
}
