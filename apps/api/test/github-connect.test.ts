import { AuditAction } from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { APP_ORIGIN } from './support/auth-app.ts';
import {
  addRepository,
  callProject,
  freshProject,
} from './support/dev-doc-fixture.ts';
import { waitFor } from './support/collab-client.ts';
import {
  callStart,
  type GitHubFixture,
  locationOf,
  LOGIN,
  pullRequest,
  pullUrl,
  docPullRequest,
  docWithPullRequest,
  readRepositories,
  resultOf,
  returnFromGitHub,
  startConnect,
  startGitHubFixture,
  stateOf,
  uniqueId,
  uniqueRepository,
} from './support/github-fixture.ts';
import { NOT_FOUND } from './support/qa-case-fixture.ts';
import { signedInUser } from './support/signed-in-user.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

const EXPIRED_LOCATION = `${APP_ORIGIN}/?github=expired`;

let g: GitHubFixture;

beforeAll(async () => {
  g = await startGitHubFixture();
}, CONTAINER_TIMEOUT_MS);

afterAll(() => g.stop());

const tenant = () => g.testDb.db.tenant(g.f.workspaceId);

/** 등록했지만 아직 잇지 않은 레포와, 그 레포가 든 설치 */
async function registered(prefix: string, { installed = true } = {}) {
  const key = await freshProject(g.f, prefix);
  const github = uniqueRepository();
  const installationId = uniqueId();
  const { id } = await addRepository(g.f, key, {
    fullName: github.fullName,
    alias: 'BE',
  });
  if (installed) {
    g.github.install(installationId, [github]);
    g.github.grant(LOGIN, installationId);
  }
  return { key, github, installationId, id };
}

async function sourceOf(key: string): Promise<string | undefined> {
  return (await readRepositories(g, key)).items[0]?.source;
}

const callback = (state: string, login = LOGIN) =>
  returnFromGitHub(g, 'callback', { code: g.github.codeFor(login), state });

describe('GitHub App 연결', () => {
  it('이미 설치된 레포는 인가 한 번으로 같은 행이 App 연결로 바뀐다', async () => {
    const { key, id, github, installationId } = await registered('GA');
    const response = await callback(await startConnect(g, key, id));
    expect(resultOf(response)).toBe('connected');
    expect(new URL(locationOf(response)).pathname).toBe(
      `/w/${g.f.ws}/p/${key}/settings`,
    );
    const { items, githubApp } = await readRepositories(g, key);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ id, source: 'github_app' });
    expect(githubApp?.issueAutoTransition).toBe(true);
    const row = await tenant().projectRepository.findUniqueOrThrow({
      where: { id },
    });
    expect(row.installationId).toBe(BigInt(installationId));
    expect(row.githubRepositoryId).toBe(BigInt(github.id));
    const audit = await tenant().auditLog.findFirstOrThrow({
      where: { action: AuditAction.RepositoryAppConnect, targetId: id },
    });
    expect(audit.actorUserId).toBe(g.f.member.id);
  });

  it('확인에 쓴 사용자 토큰은 바로 폐기한다', async () => {
    const { key, id } = await registered('GT');
    const before = g.github.revokedTokens.length;
    await callback(await startConnect(g, key, id));
    expect(g.github.revokedTokens).toHaveLength(before + 1);
  });

  it('설치돼 있지 않으면 설치 화면으로 보내고, 돌아오면 다시 인가받아 잇는다', async () => {
    const { key, id, github } = await registered('GB', { installed: false });
    const toInstall = locationOf(
      await callback(await startConnect(g, key, id)),
    );
    expect(new URL(toInstall).pathname).toBe(
      '/apps/atlas-test/installations/new',
    );
    const installationId = uniqueId();
    g.github.install(installationId, [github]);
    g.github.grant(LOGIN, installationId);
    const toAuthorize = locationOf(
      await returnFromGitHub(g, 'setup', {
        installation_id: String(installationId),
        setup_action: 'install',
        state: stateOf(toInstall),
      }),
    );
    expect(await sourceOf(key)).toBe('manual');
    expect(resultOf(await callback(stateOf(toAuthorize)))).toBe('connected');
    expect(await sourceOf(key)).toBe('github_app');
  });

  it('남의 installation_id를 끼워 넣어도 접근 권한이 없으면 잇지 않는다', async () => {
    const { key, id, github } = await registered('GC', { installed: false });
    const toInstall = locationOf(
      await callback(await startConnect(g, key, id), 'mallory'),
    );
    const foreign = uniqueId();
    g.github.install(foreign, [github]);
    g.github.grant('victim', foreign);
    const toAuthorize = locationOf(
      await returnFromGitHub(g, 'setup', {
        installation_id: String(foreign),
        setup_action: 'install',
        state: stateOf(toInstall),
      }),
    );
    expect(resultOf(await callback(stateOf(toAuthorize), 'mallory'))).toBe(
      'no_access',
    );
    expect(await sourceOf(key)).toBe('manual');
  });

  it('설치는 볼 수 있어도 그 레포에 접근할 수 없으면 잇지 않는다', async () => {
    const { key, id, installationId } = await registered('GD');
    g.github.grant('partial', installationId, [uniqueRepository()]);
    const state = await startConnect(g, key, id);
    expect(resultOf(await callback(state, 'partial'))).toBe('no_access');
    expect(await sourceOf(key)).toBe('manual');
  });

  it('설치하고도 이 레포를 고르지 않았으면 not_installed로 돌아온다', async () => {
    const { key, id } = await registered('GE', { installed: false });
    const toInstall = locationOf(
      await callback(await startConnect(g, key, id)),
    );
    const toAuthorize = locationOf(
      await returnFromGitHub(g, 'setup', { state: stateOf(toInstall) }),
    );
    expect(resultOf(await callback(stateOf(toAuthorize)))).toBe(
      'not_installed',
    );
  });

  it('조직 관리자 승인을 기다리면 requested로 돌아온다', async () => {
    const { key, id } = await registered('GF', { installed: false });
    const toInstall = locationOf(
      await callback(await startConnect(g, key, id)),
    );
    const response = await returnFromGitHub(g, 'setup', {
      setup_action: 'request',
      state: stateOf(toInstall),
    });
    expect(resultOf(response)).toBe('requested');
  });

  it('GitHub에서 취소하거나 GitHub가 응답하지 않으면 잇지 않고 돌아온다', async () => {
    const { key, id } = await registered('GG');
    const cancelled = await returnFromGitHub(g, 'callback', {
      error: 'access_denied',
      state: await startConnect(g, key, id),
    });
    expect(resultOf(cancelled)).toBe('cancelled');
    const state = await startConnect(g, key, id);
    g.github.down = true;
    try {
      expect(resultOf(await callback(state))).toBe('failed');
    } finally {
      g.github.down = false;
    }
    expect(await sourceOf(key)).toBe('manual');
  });
});

describe('state를 확인하지 못하면 잇지 않고 웹 첫 화면으로 돌려보낸다', () => {
  it('state가 없거나 지어낸 값', async () => {
    const code = g.github.codeFor(LOGIN);
    for (const path of ['setup', 'callback'] as const) {
      const none = await returnFromGitHub(g, path, { code });
      expect(locationOf(none)).toBe(EXPIRED_LOCATION);
      const forged = await returnFromGitHub(g, path, { code, state: 'forged' });
      expect(locationOf(forged)).toBe(EXPIRED_LOCATION);
    }
  });

  it('한 번 쓴 state는 다시 쓸 수 없다', async () => {
    const { key, id } = await registered('GH');
    const state = await startConnect(g, key, id);
    const responses = await Promise.all([callback(state), callback(state)]);
    expect(
      responses.map(locationOf).filter((to) => to === EXPIRED_LOCATION),
    ).toHaveLength(1);
    expect(locationOf(await callback(state))).toBe(EXPIRED_LOCATION);
  });

  it('다른 세션의 state. 원래 세션은 그대로 쓸 수 있다', async () => {
    const { key, id } = await registered('GI');
    const state = await startConnect(g, key, id);
    const stolen = await returnFromGitHub(
      g,
      'callback',
      { code: g.github.codeFor(LOGIN), state },
      g.f.teammate.cookie,
    );
    expect(locationOf(stolen)).toBe(EXPIRED_LOCATION);
    expect(await sourceOf(key)).toBe('manual');
    expect(resultOf(await callback(state))).toBe('connected');
  });

  it('인가용 state를 설치 자리에 쓰거나 기한이 지난 것', async () => {
    const { key, id } = await registered('GJ');
    const wrongStep = await returnFromGitHub(g, 'setup', {
      state: await startConnect(g, key, id),
    });
    expect(locationOf(wrongStep)).toBe(EXPIRED_LOCATION);
    const state = await startConnect(g, key, id);
    await tenant().gitHubConnectRequest.updateMany({
      data: { expiresAt: new Date(0) },
    });
    expect(locationOf(await callback(state))).toBe(EXPIRED_LOCATION);
    expect(await sourceOf(key)).toBe('manual');
  });
});

describe('권한 · 범위', () => {
  it('로그인하지 않았거나 팀 밖 사람이면 시작할 수 없다', async () => {
    const { key, id } = await registered('GK');
    expect((await callStart(g, key, id, '')).status).toBe(401);
    expect((await callStart(g, key, id, g.f.outsider.cookie)).status).toBe(
      NOT_FOUND,
    );
  });

  it('GitHub에 다녀오는 사이 팀에서 빠지면 잇지 않는다', async () => {
    const { key, id } = await registered('GL');
    const leaver = await signedInUser(g.testDb, g.auth);
    await tenant().workspaceMember.create({
      data: {
        workspaceId: g.f.workspaceId,
        userId: leaver.id,
        role: 'member',
      },
    });
    const started = await callStart(g, key, id, leaver.cookie);
    const { url } = (await started.json()) as { url: string };
    await tenant().workspaceMember.deleteMany({
      where: { userId: leaver.id },
    });
    const response = await returnFromGitHub(
      g,
      'callback',
      { code: g.github.codeFor(LOGIN), state: stateOf(url) },
      leaver.cookie,
    );
    expect(response.status).toBe(NOT_FOUND);
    expect(await sourceOf(key)).toBe('manual');
  });

  it('같은 팀의 같은 레포는 함께 바뀌고, 다른 팀의 행은 그대로다', async () => {
    const { key, id, github } = await registered('GM');
    const sibling = await freshProject(g.f, 'GN');
    await addRepository(g.f, sibling, {
      fullName: github.fullName,
      alias: 'BE',
    });
    const other = await callProject(
      g.f,
      'ATLAS/repositories',
      g.f.otherTeamMember.cookie,
      {
        team: g.f.otherWs,
        method: 'POST',
        body: { fullName: github.fullName, alias: 'BE' },
      },
    );
    expect(other.status).toBe(201);
    await callback(await startConnect(g, key, id));
    expect(await sourceOf(sibling)).toBe('github_app');
    const list = await callProject(
      g.f,
      'ATLAS/repositories',
      g.f.otherTeamMember.cookie,
      { team: g.f.otherWs },
    );
    expect(await list.json()).toMatchObject({ items: [{ source: 'manual' }] });
  });
});

it('이으면 이미 붙어 있던 PR의 상태를 읽어 채운다', async () => {
  const { key, id, github } = await registered('GO');
  const url = pullUrl({ github }, 5);
  const { docId, link } = await docWithPullRequest(g, key, url);
  expect(link.pullRequest).toBeNull();
  g.github.putPullRequest(
    github.fullName,
    pullRequest({ github }, { number: 5, title: '미리 연 PR', draft: true }),
  );
  await callback(await startConnect(g, key, id));
  const filled = await waitFor(() => docPullRequest(g, key, docId));
  expect(filled).toEqual({ state: 'draft', title: '미리 연 PR' });
});
