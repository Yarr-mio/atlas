import { ArchitectureDiagram } from '@/editors/architecture/components/ArchitectureDiagram';
import type { ArchitectureEditingInput } from '@/editors/architecture/hooks/use-architecture-editing';
import { MarkdownEditor, type MarkdownEditorProps } from '@/editors/markdown';

export interface ArchitectureEditorProps
  extends
    ArchitectureEditingInput,
    Pick<MarkdownEditorProps, 'remoteHold' | 'wikilinks' | 'revealAt'> {}

const DESCRIPTION = '설명';

/** 아키텍처 개요 편집기(D14): 위 구성도 · 아래 설명 글 */
export function ArchitectureEditor({
  remoteHold,
  wikilinks,
  revealAt,
  ...diagram
}: ArchitectureEditorProps) {
  return (
    <>
      <section aria-label="구성도" className="h-105 shrink-0">
        <ArchitectureDiagram {...diagram} />
      </section>
      <section aria-label={DESCRIPTION} className="flex flex-col gap-2 p-5">
        <h2 className="text-h3 font-semibold">{DESCRIPTION}</h2>
        <MarkdownEditor
          doc={diagram.doc}
          undoOrigin={diagram.undoOrigin}
          remoteHold={remoteHold}
          label={DESCRIPTION}
          wikilinks={wikilinks}
          revealAt={revealAt}
        />
      </section>
    </>
  );
}
