import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-react';
import * as Y from 'yjs';
import { useUnsavedEdits } from '@/shared/collab';
import { notifyDocumentSaved } from '@/shared/realtime/document-saves';

const DOC_ID = '0192f0a0-0000-7000-8000-000000000003';
const OTHER_DOC_ID = '0192f0a0-0000-7000-8000-000000000004';
const REMOTE = 'remote';

function Probe({ doc }: { doc: Y.Doc }) {
  const unsaved = useUnsavedEdits(doc, DOC_ID);
  return <p data-testid="unsaved">{unsaved ? 'dirty' : 'clean'}</p>;
}

/** 서버에서 받은 변경처럼(origin 있는 비로컬 트랜잭션) 적용한다 */
function applyRemote(doc: Y.Doc) {
  const remote = new Y.Doc();
  remote.getMap('meta').set('title', '다른 사람');
  Y.applyUpdate(doc, Y.encodeStateAsUpdate(remote), REMOTE);
}

describe('useUnsavedEdits (저장 지연)', () => {
  it('내 편집이 생기면 켜지고, 그 문서의 저장 알림이 오면 꺼진다', async () => {
    const doc = new Y.Doc();
    const screen = await render(<Probe doc={doc} />);
    const probe = screen.getByTestId('unsaved');
    await expect.element(probe).toHaveTextContent('clean');

    applyRemote(doc);
    await expect.element(probe).toHaveTextContent('clean');

    doc.getMap('meta').set('title', '내 편집');
    await expect.element(probe).toHaveTextContent('dirty');

    notifyDocumentSaved(OTHER_DOC_ID);
    await expect.element(probe).toHaveTextContent('dirty');
    notifyDocumentSaved(DOC_ID);
    await expect.element(probe).toHaveTextContent('clean');
  });
});
