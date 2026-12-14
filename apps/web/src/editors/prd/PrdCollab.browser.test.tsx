import { seedPrd, selectPrdSections } from '@polaris/doc-model';
import { PRD_SECTION_KEYS } from '@polaris/schema';
import { describe, expect, inject, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import type * as Y from 'yjs';
import { bodyOf, PrdPage, textOf } from '@/editors/prd/testing/prd-page';
import { useCollabDocument } from '@/shared/collab';

const SECTION_COUNT = PRD_SECTION_KEYS.length;

interface Opened {
  doc: Y.Doc;
  synced: boolean;
}

function Peer({
  documentId,
  label,
  onOpen,
}: {
  documentId: string;
  label: string;
  onOpen: (opened: Opened) => void;
}) {
  const { doc, connection } = useCollabDocument(
    documentId,
    inject('collabUrl'),
  );
  onOpen({ doc, synced: connection.synced });
  return (
    <section aria-label={label}>
      {connection.synced && <PrdPage doc={doc} />}
    </section>
  );
}

describe('함께 편집 (C-10 · 두 provider)', () => {
  it('두 사람이 같은 절에 동시에 쳐도 둘 다 남는다', async () => {
    const documentId = crypto.randomUUID();
    const opened: { a?: Opened; b?: Opened } = {};
    const screen = await render(
      <>
        <Peer
          documentId={documentId}
          label="A"
          onOpen={(value) => (opened.a = value)}
        />
        <Peer
          documentId={documentId}
          label="B"
          onOpen={(value) => (opened.b = value)}
        />
      </>,
    );
    await expect.poll(() => opened.a?.synced && opened.b?.synced).toBe(true);
    seedPrd(opened.a!.doc, {});
    await expect
      .poll(() => selectPrdSections(opened.b!.doc))
      .toHaveLength(SECTION_COUNT);

    const editorOf = (label: string) =>
      screen
        .getByRole('region', { name: label, exact: true })
        .getByRole('textbox', { name: '1. 개요 본문' });
    await editorOf('A').click();
    await userEvent.keyboard('가나다');
    await editorOf('B').click();
    await userEvent.keyboard('XYZ');

    for (const doc of [opened.a!.doc, opened.b!.doc]) {
      await expect.poll(() => textOf(bodyOf(doc, 0))).toContain('가나다');
      await expect.poll(() => textOf(bodyOf(doc, 0))).toContain('XYZ');
    }
  });
});
