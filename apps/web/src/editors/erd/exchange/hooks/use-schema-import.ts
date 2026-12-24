import {
  applyErdImport,
  planErdImport,
  selectCanvasNodes,
  selectErd,
} from '@polaris/doc-model';
import { type RefObject, useMemo, useState } from 'react';
import type * as Y from 'yjs';
import type { CanvasView } from '@/editors/canvas';
import {
  layoutTables,
  tableSizesAfter,
} from '@/editors/erd/exchange/lib/import-layout';
import type { PickedSchema } from '@/editors/erd/exchange/lib/schema-file';
import { useDocSelector } from '@/shared/collab';
import { asUndoStep, type UndoOrigin } from '@/shared/undo';

const NO_SIZE = { width: 0, height: 0 };

export interface SchemaImportInput {
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
  schema: PickedSchema;
  viewRef: RefObject<CanvasView | null>;
}

/**
 * 미리보기에 보일 변경과 반영. 창을 연 사이 팀원이 문서를 고치면 변경도 다시 계산한다.
 * 그 사이 생기거나 바뀐 것은 파일에 없어도 지우지 않는다
 */
export function useSchemaImport({
  doc,
  undoOrigin,
  schema,
  viewRef,
}: SchemaImportInput) {
  const erd = useDocSelector(doc, selectErd);
  const [opened] = useState(erd);
  const plan = useMemo(
    () => planErdImport(erd, schema.source, opened),
    [erd, schema.source, opened],
  );
  const apply = () => {
    const sizes = new Map(tableSizesAfter(erd, plan));
    const occupied = selectCanvasNodes(doc).flatMap(({ id, x, y }) => {
      const size = sizes.get(id);
      sizes.delete(id);
      return size ? [{ x, y, ...size }] : [];
    });
    // 자리가 아직 없는 테이블만 남았다
    const spots = layoutTables(sizes, occupied);
    asUndoStep(undoOrigin, () => applyErdImport(doc, plan, spots, undoOrigin));
    const [first] = spots;
    if (first) {
      const [id, at] = first;
      viewRef.current?.reveal({ ...at, ...(sizes.get(id) ?? NO_SIZE) });
    }
  };
  // 읽은 테이블이 하나도 없으면 문서를 통째로 비우게 되므로 막는다
  const canApply = schema.source.tables.length > 0 && plan.changes.length > 0;
  return { plan, canApply, apply };
}
