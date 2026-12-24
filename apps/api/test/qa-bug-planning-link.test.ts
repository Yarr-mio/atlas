import { randomUUID } from 'node:crypto';
import type { AnchorKind, PlanningKind } from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { QaBugFixture } from './support/qa-bug-fixture.ts';
import { PROJECT_KEY } from './support/qa-case-fixture.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

const HASH = 'hash';

let t: QaBugFixture;

beforeAll(async () => {
  t = await QaBugFixture.start();
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await t.stop();
});

function tenant() {
  return t.f.testDb.db.tenant(t.f.workspaceId);
}

async function planningItem(type: PlanningKind, kind: AnchorKind) {
  const { workspaceId } = t.f;
  const project = await tenant().project.findFirstOrThrow({
    where: { key: PROJECT_KEY },
    select: { id: true },
  });
  const document = await tenant().document.create({
    data: { workspaceId, projectId: project.id, type },
    select: { id: true },
  });
  return tenant().anchor.create({
    data: {
      workspaceId,
      documentId: document.id,
      itemKey: randomUUID(),
      kind,
      label: '웹 상세',
      contentHash: HASH,
    },
    select: { id: true, documentId: true, itemKey: true },
  });
}

describe('버그 리포트의 기획 연결', () => {
  it('이동할 문서 종류를 주고, 항목이 지워지면 비운다', async () => {
    const fr = await planningItem('prd', 'requirement');
    const screen = await planningItem('screens', 'screen');
    const bug = await t.submit('bug', {
      links: [fr, screen].map(({ documentId, itemKey }) => ({
        kind: 'planning',
        anchor: { documentId, itemKey },
      })),
    });
    expect(bug.links).toMatchObject([
      { kind: 'planning', deleted: false, documentKind: 'prd' },
      { kind: 'planning', deleted: false, documentKind: 'screens' },
    ]);

    await tenant().anchor.update({
      where: { id: fr.id },
      data: { deleted: true },
    });
    expect((await t.detail(bug.id)).links).toMatchObject([
      { deleted: true, documentKind: null, itemKey: fr.itemKey },
      { deleted: false, documentKind: 'screens' },
    ]);
  });
});
