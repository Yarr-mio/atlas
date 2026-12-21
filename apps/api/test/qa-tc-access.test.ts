import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { jsonRequest } from './support/json-request.ts';
import {
  agentInput,
  agentParams,
  agentService,
  failure,
} from './support/qa-tc-agent-fixture.ts';
import {
  callQa,
  NOT_FOUND,
  OTHER_PROJECT_KEY,
  PROJECT_KEY,
  qaCasesUrl,
} from './support/qa-case-fixture.ts';
import {
  createWorkbook,
  newCase,
  useQaTcContext,
  workbookPath,
} from './support/qa-tc-fixture.ts';

const c = useQaTcContext();

describe('TC 통합 문서 격리', () => {
  it('다른 workspace, 다른 프로젝트, 비멤버는 404', async () => {
    const id = await newCase(c);
    await createWorkbook(c, id);

    const otherProject = await callQa(
      c.f,
      workbookPath(id),
      c.f.member.cookie,
      { projectKey: OTHER_PROJECT_KEY },
    );
    expect(otherProject.status).toBe(NOT_FOUND);

    const otherTeam = await jsonRequest(
      `${qaCasesUrl(c.f, 'ATLAS', c.f.otherWs)}${workbookPath(id)}`,
      c.f.otherTeamMember.cookie,
    );
    expect(otherTeam.status).toBe(NOT_FOUND);

    const outsider = await callQa(c.f, workbookPath(id), c.f.outsider.cookie);
    expect(outsider.status).toBe(NOT_FOUND);

    const history = await callQa(
      c.f,
      workbookPath(id, '/history'),
      c.f.outsider.cookie,
    );
    expect(history.status).toBe(NOT_FOUND);
  });

  it('이미 반영된 에이전트 requestId를 다른 프로젝트, 다른 workspace, 비멤버가 재전송하면 404', async () => {
    const id = await newCase(c);
    await createWorkbook(c, id);
    const input = agentInput(undefined, 1, randomUUID());
    await agentService(c).saveAgentDraft(
      c.f.member.id,
      agentParams(c, id),
      input,
    );

    const attempts = [
      () =>
        agentService(c).saveAgentDraft(
          c.f.member.id,
          agentParams(c, id, OTHER_PROJECT_KEY),
          input,
        ),
      () =>
        agentService(c).saveAgentDraft(
          c.f.otherTeamMember.id,
          agentParams(c, id, PROJECT_KEY, c.f.otherWs),
          input,
        ),
      () =>
        agentService(c).saveAgentDraft(
          c.f.outsider.id,
          agentParams(c, id),
          input,
        ),
    ];
    for (const attempt of attempts) {
      expect((await failure(attempt())).status).toBe(NOT_FOUND);
    }
  });
});
