import { HocuspocusProvider } from '@hocuspocus/provider';
import { useState } from 'react';
import { describe, expect, inject, it } from 'vitest';
import { render } from 'vitest-browser-react';
import * as Y from 'yjs';
import { useCollabDocument } from '@/shared/collab';

function Viewer({ label, documentId }: { label: string; documentId: string }) {
  const { presence } = useCollabDocument(documentId, inject('collabUrl'));
  return (
    <>
      <p data-testid={`${label}-self`}>{presence.self?.name ?? ''}</p>
      <p data-testid={`${label}-others`}>
        {presence.others.map((user) => user.name).join(',')}
      </p>
    </>
  );
}

function Room({ documentId }: { documentId: string }) {
  const [bOpen, setBOpen] = useState(true);
  return (
    <>
      <Viewer label="a" documentId={documentId} />
      {bOpen && <Viewer label="b" documentId={documentId} />}
      <button type="button" onClick={() => setBOpen(false)}>
        b 닫기
      </button>
    </>
  );
}

/** 서버 신호를 awareness에 싣지 않는 연결(에이전트처럼 사람 정보가 없는 연결) */
function bareConnection(documentId: string): HocuspocusProvider {
  return new HocuspocusProvider({
    url: inject('collabUrl'),
    name: documentId,
    document: new Y.Doc(),
  });
}

describe('접속자 (awareness)', () => {
  it('같은 문서를 연 두 사람이 서로를 보고, 하나가 닫으면 사라진다. 사람 정보 없는 연결은 빠진다', async () => {
    const documentId = crypto.randomUUID();
    const bare = bareConnection(documentId);
    const screen = await render(<Room documentId={documentId} />);

    await expect
      .element(screen.getByTestId('a-self'))
      .not.toBeEmptyDOMElement();
    await expect
      .element(screen.getByTestId('b-self'))
      .not.toBeEmptyDOMElement();
    const aName = screen.getByTestId('a-self').element().textContent;
    const bName = screen.getByTestId('b-self').element().textContent;
    await expect
      .element(screen.getByTestId('a-others'))
      .toHaveTextContent(bName ?? '');
    await expect
      .element(screen.getByTestId('b-others'))
      .toHaveTextContent(aName ?? '');
    expect(screen.getByTestId('a-others').element().textContent).toBe(bName);

    await screen.getByRole('button', { name: 'b 닫기' }).click();
    await expect.element(screen.getByTestId('a-others')).toBeEmptyDOMElement();
    bare.destroy();
  });
});
