import { EditorView } from '@codemirror/view';
import { markdownTextOf } from '@polaris/doc-model';
import { StrictMode, useEffect, useRef } from 'react';
import { expect, inject } from 'vitest';
import { type Locator } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import type * as Y from 'yjs';
import { MarkdownEditor } from '@/editors/markdown/components/MarkdownEditor';
import type { WikilinkSource } from '@/editors/markdown/wikilinks';
import { useCollabDocument } from '@/shared/collab';
import { useDocUndo } from '@/shared/undo';

const BOX = { width: 560, height: 320 };

interface CollabMarkdownPageProps {
  name: string;
  documentId: string;
  onSynced: (doc: Y.Doc) => void;
  wikilinks?: WikilinkSource;
}

/** 실제 문서 화면과 같은 조건: Hocuspocus provider로 연 문서 + 공통 ⌘Z 안에 Markdown 편집기를 둔다 */
function CollabMarkdownPage({
  name,
  documentId,
  onSynced,
  wikilinks,
}: CollabMarkdownPageProps) {
  const { doc, connection, remoteHold } = useCollabDocument(
    documentId,
    inject('collabUrl'),
  );
  const scope = useRef<HTMLDivElement>(null);
  const undoOrigin = useDocUndo(doc, scope);
  const { synced } = connection;
  useEffect(() => {
    if (synced) {
      onSynced(doc);
    }
  }, [synced, doc, onSynced]);
  return (
    <div ref={scope} data-testid={name} style={BOX}>
      <MarkdownEditor
        doc={doc}
        undoOrigin={undoOrigin}
        remoteHold={remoteHold}
        label={`${name} 본문`}
        wikilinks={wikilinks}
      />
    </div>
  );
}

export interface MarkdownClient {
  doc: Y.Doc;
  text: Y.Text;
  box: Locator;
  /** 화면(CodeMirror)이 보여 주는 원문 */
  shown: () => string;
  view: () => EditorView;
}

function viewIn(box: Locator): EditorView {
  const content = box.element().querySelector<HTMLElement>('.cm-content');
  const view = content ? EditorView.findFromDOM(content) : null;
  if (view === null) {
    throw new Error('편집기 화면이 없다');
  }
  return view;
}

/**
 * 앱처럼 StrictMode 안에서 같은 문서를 연 편집기 둘(a · b)을 실제 협업 연결로 띄운다.
 * StrictMode는 편집기 화면을 만들었다 지우고 다시 만들므로 그때 남는 화면 · 연결까지 실제와 같게 겪는다
 */
export async function renderCollabMarkdown(
  initial = '',
  wikilinks?: WikilinkSource,
) {
  const documentId = crypto.randomUUID();
  const docs: { a?: Y.Doc; b?: Y.Doc } = {};
  const screen = await render(
    <StrictMode>
      <CollabMarkdownPage
        name="a"
        documentId={documentId}
        onSynced={(doc) => (docs.a = doc)}
        wikilinks={wikilinks}
      />
      <CollabMarkdownPage
        name="b"
        documentId={documentId}
        onSynced={(doc) => (docs.b = doc)}
        wikilinks={wikilinks}
      />
    </StrictMode>,
  );
  await expect.poll(() => docs.a && docs.b).toBeTruthy();
  const client = (name: 'a' | 'b', doc: Y.Doc): MarkdownClient => {
    const box = screen.getByTestId(name);
    return {
      doc,
      text: markdownTextOf(doc),
      box,
      shown: () => viewIn(box).state.doc.toString(),
      view: () => viewIn(box),
    };
  };
  const a = client('a', docs.a!);
  const b = client('b', docs.b!);
  if (initial !== '') {
    a.text.insert(0, initial);
    await expect.poll(() => b.shown()).toBe(initial);
  }
  return { screen, a, b };
}
