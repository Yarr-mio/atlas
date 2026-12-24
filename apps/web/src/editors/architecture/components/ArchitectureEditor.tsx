import { useCallback } from 'react';
import { flushSync } from 'react-dom';
import {
  ArchitectureDiagram,
  type ArchitectureDiagramProps,
} from '@/editors/architecture/components/ArchitectureDiagram';
import { useFocusedSelection } from '@/editors/canvas';
import { MarkdownEditor, type MarkdownEditorProps } from '@/editors/markdown';
import { SecretWarning, useSecretWarning } from '@/editors/secret-warning';
import { type CellSelection, focusCell } from '@/shared/draft';

export interface ArchitectureEditorProps
  extends
    Omit<ArchitectureDiagramProps, 'selection'>,
    Pick<MarkdownEditorProps, 'remoteHold' | 'wikilinks' | 'revealAt'> {}

const DESCRIPTION = '설명';

/** 아키텍처 개요 편집기(D14): 위 구성도 · 아래 설명 글 */
export function ArchitectureEditor({
  remoteHold,
  wikilinks,
  revealAt,
  ...diagram
}: ArchitectureEditorProps) {
  const { doc, undoOrigin, focusItemId } = diagram;
  const selection = useFocusedSelection(focusItemId);
  const select = selection.setSelectedId;
  const revealCell = useCallback(
    (cell: CellSelection) => {
      // 고른 뒤에야 패널에 그 칸이 있다
      flushSync(() => select(cell.itemId));
      focusCell(cell);
    },
    [select],
  );
  const { textWatch, ...warning } = useSecretWarning({
    doc,
    undoOrigin,
    revealCell,
  });
  return (
    <>
      <section aria-label="구성도" className="h-105 shrink-0">
        <ArchitectureDiagram {...diagram} selection={selection} />
      </section>
      <section aria-label={DESCRIPTION} className="flex flex-col gap-2 p-5">
        <h2 className="text-h3 font-semibold">{DESCRIPTION}</h2>
        <MarkdownEditor
          doc={doc}
          undoOrigin={undoOrigin}
          remoteHold={remoteHold}
          label={DESCRIPTION}
          wikilinks={wikilinks}
          revealAt={revealAt}
          extension={textWatch}
        />
      </section>
      <SecretWarning {...warning} />
    </>
  );
}
