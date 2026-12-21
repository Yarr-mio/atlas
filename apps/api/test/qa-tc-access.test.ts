import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { jsonRequest } from './support/json-request.ts';
import {
  callQa,
  NOT_FOUND,
  OK,
  OTHER_PROJECT_KEY,
  qaCasesUrl,
} from './support/qa-case-fixture.ts';
import {
  cellOp,
  createWorkbook,
  firstSheet,
  grant,
  newCase,
  patch,
  readWorkbook,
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

    const outsiderWrite = await callQa(
      c.f,
      workbookPath(id, '/lock'),
      c.f.outsider.cookie,
      { method: 'POST', body: {} },
    );
    expect(outsiderWrite.status).toBe(NOT_FOUND);

    const otherProjectWrite = await callQa(
      c.f,
      workbookPath(id),
      c.f.member.cookie,
      {
        method: 'PATCH',
        projectKey: OTHER_PROJECT_KEY,
        body: {
          lockToken: 'x',
          baseVersion: 1,
          requestId: randomUUID(),
          operations: [
            { type: 'rename_sheet', sheetId: randomUUID(), name: '침입' },
          ],
        },
      },
    );
    expect(otherProjectWrite.status).toBe(NOT_FOUND);
  });

  it('이미 반영된 requestId를 비멤버, 다른 workspace, 다른 프로젝트 경로로 재전송하면 404', async () => {
    const id = await newCase(c);
    const workbook = await createWorkbook(c, id);
    const lock = await grant(c, id);
    const body = {
      lockToken: lock.lockToken,
      baseVersion: 1,
      requestId: randomUUID(),
      operations: [cellOp(workbook, '반영된 변경')],
    };
    const applied = await patch(c, id, c.f.member.cookie, body);
    expect(applied.status).toBe(OK);
    expect(await applied.json()).toEqual({ version: 2 });

    const outsider = await patch(c, id, c.f.outsider.cookie, body);
    expect(outsider.status).toBe(NOT_FOUND);

    const otherTeam = await jsonRequest(
      `${qaCasesUrl(c.f, 'ATLAS', c.f.otherWs)}${workbookPath(id)}`,
      c.f.otherTeamMember.cookie,
      { method: 'PATCH', body },
    );
    expect(otherTeam.status).toBe(NOT_FOUND);

    const otherProject = await callQa(
      c.f,
      workbookPath(id),
      c.f.member.cookie,
      { method: 'PATCH', projectKey: OTHER_PROJECT_KEY, body },
    );
    expect(otherProject.status).toBe(NOT_FOUND);

    const loaded = await readWorkbook(c, id);
    expect(loaded.version).toBe(2);
    expect(firstSheet(loaded).row.cells[firstSheet(loaded).column.id]).toBe(
      '반영된 변경',
    );
  });
});
