import { ErdEditor as ErdCanvasEditor } from '@/editors/erd';
import type { FixedDocEditorProps } from '@/features/dev-docs/common/lib/fixed-doc-editor';

/** ERD 본문: 캔버스 편집기 */
export function ErdEditor({
  doc,
  undoOrigin,
  focusItemId,
}: FixedDocEditorProps) {
  return (
    <div className="relative min-h-0 flex-1">
      <div className="absolute inset-0">
        <ErdCanvasEditor
          doc={doc}
          undoOrigin={undoOrigin}
          focusItemId={focusItemId}
        />
      </div>
    </div>
  );
}
