import {
  addApiEndpoint,
  selectApiSpec,
  updateApiEndpoint,
} from '@polaris/doc-model';
import { useEffect } from 'react';
import { describe, expect, inject, it } from 'vitest';
import { render } from 'vitest-browser-react';
import type * as Y from 'yjs';
import { ApiSpecPage } from '@/editors/api-spec/testing/api-spec-page';
import { idOf } from '@/editors/api-spec/testing/sample-spec';
import { composeHangul } from '@/editors/markdown/testing/cdp-ime';
import { useCollabDocument } from '@/shared/collab';
import { useViewport } from '@/shared/testing/viewport';

const VIEWPORT = { width: 1000, height: 1600 };

interface PersonProps {
  label: string;
  documentId: string;
  onSynced: (label: string, doc: Y.Doc) => void;
}

function Person({ label, documentId, onSynced }: PersonProps) {
  const { doc, connection, remoteHold } = useCollabDocument(
    documentId,
    inject('collabUrl'),
  );
  const { synced } = connection;
  useEffect(() => {
    if (synced) {
      onSynced(label, doc);
    }
  }, [synced, label, doc, onSynced]);
  return <ApiSpecPage label={label} doc={doc} remoteHold={remoteHold} />;
}

async function renderTwo() {
  const docs = new Map<string, Y.Doc>();
  const documentId = crypto.randomUUID();
  const onSynced = (label: string, doc: Y.Doc) => void docs.set(label, doc);
  const screen = await render(
    <>
      <Person label="a" documentId={documentId} onSynced={onSynced} />
      <Person label="b" documentId={documentId} onSynced={onSynced} />
    </>,
  );
  await expect.poll(() => docs.size).toBe(2);
  return { screen, a: docs.get('a')!, b: docs.get('b')! };
}

const firstOf = (doc: Y.Doc) => selectApiSpec(doc).endpoints[0];

describe('API 명세를 두 사람이 함께 고치기', () => {
  useViewport(VIEWPORT);

  it('서로 다른 칸을 고치면 둘 다 남는다', async () => {
    const { screen, a, b } = await renderTwo();
    addApiEndpoint(a, { method: 'get', path: '/saves' });
    const left = screen.getByTestId('a');
    const right = screen.getByTestId('b');
    await expect
      .element(right.getByRole('textbox', { name: '경로' }))
      .toHaveValue('/saves');
    await left.getByRole('textbox', { name: '요약' }).fill('저장 목록');
    await right.getByRole('textbox', { name: '설명' }).fill('최근 것부터');
    for (const doc of [a, b]) {
      await expect
        .poll(() => firstOf(doc))
        .toMatchObject({ summary: '저장 목록', description: '최근 것부터' });
    }
  });

  const SYLLABLES = [
    ['ㅈ', '저', '저'],
    ['ㅈ', '자', '장'],
  ];

  async function composeSummary(
    peerEdit: (peer: Y.Doc, id: string, step: number) => void,
  ) {
    const { screen, a, b } = await renderTwo();
    const id = idOf(addApiEndpoint(a, { method: 'get', path: '/saves' }));
    await expect.poll(() => firstOf(b)?.id).toBe(id);
    await screen
      .getByTestId('a')
      .getByRole('textbox', { name: '요약' })
      .click();
    await composeHangul(SYLLABLES, (step) => peerEdit(b, id, step));
    return { a, b };
  }

  it('한글 조합 중에 팀원이 다른 칸을 고쳐도 글이 그대로 남는다', async () => {
    const { a, b } = await composeSummary((peer, id, step) => {
      updateApiEndpoint(peer, id, { description: `설명 ${step}` });
    });
    for (const doc of [a, b]) {
      await expect
        .poll(() => firstOf(doc))
        .toMatchObject({ summary: '저장', description: '설명 3' });
    }
  });

  it('한글 조합 중에 팀원이 같은 칸을 고쳐도 자모가 깨지지 않고 둘이 같은 글로 모인다', async () => {
    const { a, b } = await composeSummary((peer, id, step) => {
      updateApiEndpoint(peer, id, {
        summary: `팀원 ${step}`,
        description: `설명 ${step}`,
      });
    });
    await expect.poll(() => firstOf(a)?.description).toBe('설명 3');
    await expect.poll(() => firstOf(b)?.summary).toBe(firstOf(a)?.summary);
    expect(firstOf(a)?.summary).toMatch(/장$|^팀원 3$/);
    expect(firstOf(a)?.summary).not.toMatch(/[ㄱ-ㅎ]/);
  });
});
