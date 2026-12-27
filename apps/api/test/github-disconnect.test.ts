import { AuditAction } from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  addRepository,
  createBranch,
  freshProject,
} from './support/dev-doc-fixture.ts';
import {
  connectedRepository,
  docPullRequest,
  docWithPullRequest,
  type GitHubFixture,
  LOGIN,
  pullUrl,
  readRepositories,
  returnFromGitHub,
  sendPullRequest,
  sendWebhook,
  startConnect,
  startGitHubFixture,
  uniqueId,
  uniqueRepository,
} from './support/github-fixture.ts';
import { NO_CONTENT } from './support/qa-case-fixture.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

let g: GitHubFixture;

beforeAll(async () => {
  g = await startGitHubFixture();
}, CONTAINER_TIMEOUT_MS);

afterAll(() => g.stop());

const tenant = () => g.testDb.db.tenant(g.f.workspaceId);

async function setup(prefix: string) {
  const key = await freshProject(g.f, prefix);
  return { key, connected: await connectedRepository(g, key) };
}

async function sourceOf(key: string): Promise<string | undefined> {
  return (await readRepositories(g, key)).items[0]?.source;
}

describe('설치 해제', () => {
  it.each(['deleted', 'suspend'])(
    'installation %s이면 수동 등록으로 돌아가고 문서 · 폴더는 그대로다',
    async (action) => {
      const { key, connected } = await setup('WK');
      const { repository, installationId } = connected;
      const branch = await createBranch(g.f, key, {
        name: 'feat/keep',
        repositoryId: repository.id,
      });
      const url = pullUrl(connected, 10);
      const { docId } = await docWithPullRequest(g, key, url);
      await sendPullRequest(g, connected, 'opened', { number: 10 });
      expect(await docPullRequest(g, key, docId)).not.toBeNull();
      const response = await sendWebhook(g, 'installation', {
        action,
        installation: { id: installationId },
      });
      expect(response.status).toBe(NO_CONTENT);
      const { items } = await readRepositories(g, key);
      expect(items).toMatchObject([{ id: repository.id, source: 'manual' }]);
      expect(await docPullRequest(g, key, docId)).toBeNull();
      const folder = await tenant().devBranch.findUniqueOrThrow({
        where: { id: branch.id },
      });
      expect(folder.repositoryId).toBe(repository.id);
      const audit = await tenant().auditLog.findFirstOrThrow({
        where: {
          action: AuditAction.RepositoryAppDisconnect,
          targetId: repository.id,
        },
      });
      expect(audit.actorUserId).toBeNull();
    },
  );

  it('설치에서 뺀 레포만 되돌린다', async () => {
    const first = await setup('WL');
    const second = await setup('WM');
    const { connected } = first;
    await sendWebhook(g, 'installation_repositories', {
      action: 'removed',
      installation: { id: connected.installationId },
      repository_selection: 'selected',
      repositories_removed: [{ id: connected.github.id }],
    });
    expect(await sourceOf(first.key)).toBe('manual');
    expect(await sourceOf(second.key)).toBe('github_app');
  });

  it('"모든 레포"에서 "고른 레포"로 바꿔 뺀 목록이 비면 지금 남은 레포를 물어 되돌린다', async () => {
    const key = await freshProject(g.f, 'WN');
    const [kept, dropped] = [uniqueRepository(), uniqueRepository()];
    const installationId = uniqueId();
    g.github.install(installationId, [kept, dropped]);
    g.github.grant(LOGIN, installationId);
    const row = await addRepository(g.f, key, {
      fullName: kept.fullName,
      alias: 'BE',
    });
    await addRepository(g.f, key, { fullName: dropped.fullName, alias: 'FE' });
    await returnFromGitHub(g, 'callback', {
      code: g.github.codeFor(LOGIN),
      state: await startConnect(g, key, row.id),
    });
    g.github.keepOnly(installationId, [kept]);
    await sendWebhook(g, 'installation_repositories', {
      action: 'removed',
      installation: { id: installationId },
      repository_selection: 'selected',
      repositories_removed: [],
    });
    const { items } = await readRepositories(g, key);
    expect(items.map(({ alias, source }) => [alias, source])).toEqual([
      ['BE', 'github_app'],
      ['FE', 'manual'],
    ]);
  });
});
