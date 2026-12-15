import { seedPrd, selectPrdSections } from '@polaris/doc-model';
import { PRD_SECTION_KEYS, type PresenceUser } from '@polaris/schema';
import { describe, expect, inject, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import type * as Y from 'yjs';
import { REMOTE_CURSOR_CLASS } from '@/editors/blocks/lib/remote-cursors';
import { bodyOf, PrdPage, textOf } from '@/editors/prd/testing/prd-page';
import { CollabAwarenessProvider, useCollabDocument } from '@/shared/collab';
import { PRESENCE_TOKEN } from '@/ui';

const SECTION_COUNT = PRD_SECTION_KEYS.length;

interface Opened {
  doc: Y.Doc;
  synced: boolean;
  self: PresenceUser | null;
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
  const { doc, connection, presence, awareness } = useCollabDocument(
    documentId,
    inject('collabUrl'),
  );
  onOpen({ doc, synced: connection.synced, self: presence.self });
  return (
    <section aria-label={label}>
      <CollabAwarenessProvider value={awareness}>
        {connection.synced && <PrdPage doc={doc} />}
      </CollabAwarenessProvider>
    </section>
  );
}

type PeerLabel = 'A' | 'B';
type OpenedPeers = Partial<Record<PeerLabel, Opened>>;

function Peers({
  documentId,
  showB = true,
  onOpen,
}: {
  documentId: string;
  showB?: boolean;
  onOpen: (label: PeerLabel, opened: Opened) => void;
}) {
  return (
    <>
      <Peer
        documentId={documentId}
        label="A"
        onOpen={(value) => onOpen('A', value)}
      />
      {showB && (
        <Peer
          documentId={documentId}
          label="B"
          onOpen={(value) => onOpen('B', value)}
        />
      )}
    </>
  );
}

/** 열린 상태를 사람별로 모은다 */
function openedPeers() {
  const opened: OpenedPeers = {};
  const onOpen = (label: PeerLabel, value: Opened) => {
    opened[label] = value;
  };
  return { opened, onOpen };
}

describe('함께 편집 (C-10 · 두 provider)', () => {
  it('두 사람이 같은 절에 동시에 쳐도 둘 다 남는다', async () => {
    const documentId = crypto.randomUUID();
    const { opened, onOpen } = openedPeers();
    const screen = await render(
      <Peers documentId={documentId} onOpen={onOpen} />,
    );
    await expect.poll(() => opened.A?.synced && opened.B?.synced).toBe(true);
    seedPrd(opened.A!.doc, {});
    await expect
      .poll(() => selectPrdSections(opened.B!.doc))
      .toHaveLength(SECTION_COUNT);

    const editorOf = (label: string) =>
      screen
        .getByRole('region', { name: label, exact: true })
        .getByRole('textbox', { name: '1. 개요 본문' });
    await editorOf('A').click();
    await userEvent.keyboard('가나다');
    await editorOf('B').click();
    await userEvent.keyboard('XYZ');

    for (const doc of [opened.A!.doc, opened.B!.doc]) {
      await expect.poll(() => textOf(bodyOf(doc, 0))).toContain('가나다');
      await expect.poll(() => textOf(bodyOf(doc, 0))).toContain('XYZ');
    }
  });

  it('B가 절 안 커서를 옮기면 A 화면에 B 이름 · 색 커서가 보이고, B가 나가면 사라진다 (C-13)', async () => {
    const documentId = crypto.randomUUID();
    const { opened, onOpen } = openedPeers();
    const screen = await render(
      <Peers documentId={documentId} onOpen={onOpen} />,
    );
    await expect
      .poll(() => opened.A?.synced && opened.B?.synced && opened.B.self)
      .toBeTruthy();
    seedPrd(opened.A!.doc, {});
    await expect
      .poll(() => selectPrdSections(opened.B!.doc))
      .toHaveLength(SECTION_COUNT);

    const region = (label: string) =>
      screen.getByRole('region', { name: label, exact: true });
    const editorOf = (label: string, name: string) =>
      region(label).getByRole('textbox', { name });
    const cursorsIn = (label: string, name: string) =>
      Array.from(
        editorOf(label, name)
          .element()
          .querySelectorAll<HTMLElement>(`.${REMOTE_CURSOR_CLASS}`),
      );

    await editorOf('B', '3. 목표 본문').click();
    await userEvent.keyboard('목표');

    const b = opened.B!.self!;
    await expect.poll(() => cursorsIn('A', '3. 목표 본문')).toHaveLength(1);
    const [cursor] = cursorsIn('A', '3. 목표 본문');
    expect(cursor?.textContent).toContain(b.name);
    expect(cursor?.dataset.user).toBe(b.id);
    expect(cursor?.getAttribute('style')).toContain(
      `var(--color-${PRESENCE_TOKEN[b.color]})`,
    );
    expect(cursorsIn('A', '1. 개요 본문')).toHaveLength(0);
    expect(cursorsIn('B', '3. 목표 본문')).toHaveLength(0);

    await editorOf('B', '1. 개요 본문').click();
    await expect.poll(() => cursorsIn('A', '1. 개요 본문')).toHaveLength(1);
    await expect.poll(() => cursorsIn('A', '3. 목표 본문')).toHaveLength(0);

    await screen.rerender(
      <Peers documentId={documentId} onOpen={onOpen} showB={false} />,
    );
    await expect.poll(() => cursorsIn('A', '1. 개요 본문')).toHaveLength(0);
  });
});
