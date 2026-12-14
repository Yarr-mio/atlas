import { insertItem, selectItems } from '@polaris/doc-model';
import { useState } from 'react';
import { describe, expect, inject, it } from 'vitest';
import { render } from 'vitest-browser-react';
import { useCollabDocument, useDocSelector } from '@/shared/collab';
import type { CollabDocument } from '@/shared/collab';

const countItems = (doc: Parameters<typeof selectItems>[0]) =>
  selectItems(doc).length;

function Viewer({
  label,
  documentId,
  onReady,
}: {
  label: string;
  documentId: string;
  onReady?: (collab: CollabDocument) => void;
}) {
  const collab = useCollabDocument(documentId, inject('collabUrl'));
  const count = useDocSelector(collab.doc, countItems);
  const [reported, setReported] = useState(false);
  if (onReady && !reported && collab.connection.synced) {
    setReported(true);
    onReady(collab);
  }
  const { status, synced } = collab.connection;
  return (
    <>
      <p data-testid={`${label}-status`}>{synced ? 'synced' : status}</p>
      <p data-testid={`${label}-count`}>{count}</p>
    </>
  );
}

describe('useCollabDocument · useDocSelector', () => {
  it('두 provider가 같은 문서의 같은 값을 본다', async () => {
    const documentId = crypto.randomUUID();
    let writer: CollabDocument | undefined;
    const screen = await render(
      <>
        <Viewer
          label="a"
          documentId={documentId}
          onReady={(collab) => {
            writer = collab;
          }}
        />
        <Viewer label="b" documentId={documentId} />
      </>,
    );
    await expect
      .element(screen.getByTestId('a-status'))
      .toHaveTextContent('synced');
    await expect
      .element(screen.getByTestId('b-status'))
      .toHaveTextContent('synced');

    insertItem(writer!.doc, {
      id: crypto.randomUUID(),
      fields: { title: 'x' },
    });

    await expect.element(screen.getByTestId('a-count')).toHaveTextContent('1');
    await expect.element(screen.getByTestId('b-count')).toHaveTextContent('1');
  });
});
