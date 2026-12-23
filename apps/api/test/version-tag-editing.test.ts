import { addPrdRow } from '@polaris/doc-model';
import { ErrorCode } from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CollabServer } from '@/collab/collab.server.ts';
import { documentHash } from '@/modules/document/document-hash.ts';
import { stateContent } from '@/modules/version/state-content.ts';
import {
  ChangeNoticeFixture,
  LABELS,
} from './support/change-notice-fixture.ts';
import {
  type CollabClient,
  connect,
  waitFor,
} from './support/collab-client.ts';
import { problemOf } from './support/dev-doc-fixture.ts';
import type { NoticeTeam } from './support/notice-planning-fixture.ts';
import { CREATED } from './support/qa-case-fixture.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

const CONFLICT = 409;
/** 저장 지연(2초)보다 훨씬 짧아 저장이 계속 밀린다 */
const TYPING_MS = 100;
const TAGS_WHILE_TYPING = ['1.0.0', '1.1.0', '1.2.0'];
/** 저장 지연 최대(10초)와 다시 시도까지 */
const STORE_FAILED_MS = 20_000;

let t: ChangeNoticeFixture;

beforeAll(async () => {
  t = await ChangeNoticeFixture.start();
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await t.stop();
});

/** PRD를 연 팀원. run이 끝나면 닫는다 */
async function whileOpen(
  team: NoticeTeam,
  run: (client: CollabClient) => Promise<void>,
): Promise<void> {
  const client = await connect(
    t.f.auth.baseUrl,
    team.prd.documentId,
    team.b.cookie,
  );
  try {
    await run(client);
  } finally {
    client.close();
  }
}

/** FR을 더하고 서버가 받을 때까지 기다린다 */
async function addSyncedFr({ doc, provider }: CollabClient): Promise<string> {
  const id = addPrdRow(doc, 'functional');
  await waitFor(() => !provider.hasUnsyncedChanges);
  return id;
}

/** 밀린 저장이 다시 시도까지 끝내고 더 기다리는 저장이 없다 */
function storeGaveUp({ prd }: NoticeTeam): boolean {
  const { debouncer } = t.f.auth.app.get(CollabServer).hocuspocus;
  const storeId = `onStoreDocument-${prd.documentId}`;
  return (
    !debouncer.isDebounced(storeId) && !debouncer.isCurrentlyExecuting(storeId)
  );
}

function savedPrd({ prd }: NoticeTeam) {
  return t.tenant.documentContent.findUniqueOrThrow({
    where: { documentId: prd.documentId },
    select: { state: true, contentHash: true },
  });
}

async function taggedPrd({ prd }: NoticeTeam, label: string) {
  const version = await t.tenant.documentVersion.findFirstOrThrow({
    where: { documentId: prd.documentId, label },
    select: { state: true, contentHash: true },
  });
  return { ...version, content: stateContent(version.state, 'prd') };
}

describe('입력 중 태그 (#349 리뷰 · CD-15)', () => {
  it('동료가 계속 입력하는 문서에도 바로 달리고, 누르기 전 편집이 모두 든다', async () => {
    const team = await t.team('TA');
    await whileOpen(team, async (client) => {
      const typing = setInterval(
        () => addPrdRow(client.doc, 'functional'),
        TYPING_MS,
      );
      try {
        for (const label of TAGS_WHILE_TYPING) {
          const before = await addSyncedFr(client);
          const response = await t.callTag(team, { label });
          expect(response.status).toBe(CREATED);
          const { content, contentHash } = await taggedPrd(team, label);
          expect(Object.keys(content.items)).toContain(before);
          expect(contentHash).toBe(documentHash(content));
        }
      } finally {
        clearInterval(typing);
      }
    });
  });

  it('태그한 내용이 저장된 내용과 같다', async () => {
    const team = await t.team('TB');
    await whileOpen(team, async (client) => {
      const added = await addSyncedFr(client);
      await t.tag(team, { label: LABELS.first });
      const [saved, tagged] = [
        await savedPrd(team),
        await taggedPrd(team, LABELS.first),
      ];
      expect(Object.keys(tagged.content.items)).toContain(added);
      expect(tagged.contentHash).toBe(saved.contentHash);
      expect(Buffer.from(tagged.state)).toEqual(Buffer.from(saved.state));
    });
  });

  it('저장에 실패하면 409로 태그가 남지 않고, 저장되면 그 편집까지 담아 달린다', async () => {
    const team = await t.team('TC');
    await whileOpen(team, async (client) => {
      const added = await t.whileSaveFails(async () => {
        const id = await addSyncedFr(client);
        const problem = await problemOf(
          await t.callTag(team, { label: LABELS.first }),
          CONFLICT,
        );
        expect(problem.code).toBe(ErrorCode.VersionSavePending);
        expect(await t.versions(team)).toEqual([]);
        return id;
      });
      await t.tag(team, { label: LABELS.first });
      const { content } = await taggedPrd(team, LABELS.first);
      expect(Object.keys(content.items)).toContain(added);
    });
  });

  it(
    '밀린 저장이 끝내 실패한 편집도 빼놓고 태그하지 않는다',
    async () => {
      const team = await t.team('TD');
      await whileOpen(team, async (client) => {
        const added = await t.whileSaveFails(async () => {
          const id = await addSyncedFr(client);
          await waitFor(() => storeGaveUp(team), STORE_FAILED_MS);
          return id;
        });
        await t.tag(team, { label: LABELS.first });
        const { content } = await taggedPrd(team, LABELS.first);
        expect(Object.keys(content.items)).toContain(added);
      });
    },
    STORE_FAILED_MS * 2,
  );

  it('저장을 기다리는 문서에 두 사람이 함께 태그해도 하나만 달린다', async () => {
    const team = await t.team('TE');
    await whileOpen(team, async (client) => {
      await addSyncedFr(client);
      const responses = await Promise.all([
        t.callTag(team, { label: LABELS.first }),
        t.callTag(team, { label: LABELS.first, by: team.c }),
      ]);
      expect(responses.map(({ status }) => status).sort()).toEqual([
        CREATED,
        CONFLICT,
      ]);
      expect(await t.versions(team)).toHaveLength(1);
    });
  });
});
