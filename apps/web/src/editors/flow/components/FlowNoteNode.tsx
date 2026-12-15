import type { FlowNoteView } from '@polaris/doc-model';
import { FlowItemType } from '@polaris/schema';
import { CANVAS_DRAG_HANDLE_CLASS } from '@/editors/canvas';
import { useFlowEditor } from '@/editors/flow/hooks/flow-editor-context';
import { LabelEditor } from '@/editors/flow/components/LabelEditor';
import { cx } from '@/ui';

const NOTE_LABEL = {
  [FlowItemType.enum.flow_text]: '텍스트',
  [FlowItemType.enum.flow_memo]: '메모',
} as const;

const NOTE_CLASS = {
  [FlowItemType.enum.flow_text]: 'min-w-6 px-1 text-body text-text',
  [FlowItemType.enum.flow_memo]:
    'rounded-card border border-canvas-note-border bg-canvas-note-bg p-3 text-body-sm text-text',
} as const;

/** 캔버스 텍스트(FL-5) · 메모. 더블클릭하면 글을 그 자리에서 고친다 */
export function FlowNoteNode({ note }: { note: FlowNoteView }) {
  const { editing, startEditing, finishEditing } = useFlowEditor();
  const label = NOTE_LABEL[note.type];
  return (
    <div
      role="note"
      aria-label={label}
      style={{ width: note.width, height: note.height }}
      onDoubleClick={() => startEditing({ id: note.id })}
      className={cx(
        CANVAS_DRAG_HANDLE_CLASS,
        'whitespace-pre-wrap',
        NOTE_CLASS[note.type],
      )}
    >
      {editing?.id === note.id ? (
        <LabelEditor
          key={editing.initial}
          label={`${label} 내용`}
          initial={editing.initial ?? note.text}
          onDone={finishEditing}
          selectAll={editing.initial === undefined}
          className="w-full min-w-24"
        />
      ) : (
        note.text
      )}
    </div>
  );
}
