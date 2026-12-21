import { describe, expect, it } from 'vitest';
import { callQa, NOT_FOUND } from './support/qa-case-fixture.ts';
import {
  createWorkbook,
  newCase,
  useQaTcContext,
  workbookPath,
} from './support/qa-tc-fixture.ts';

const c = useQaTcContext();

describe('편집 잠금 제거', () => {
  it('잠금 획득, heartbeat, 해제 API와 전체 변경 PATCH는 제공하지 않는다', async () => {
    const id = await newCase(c);
    await createWorkbook(c, id);
    const requests = [
      callQa(c.f, workbookPath(id, '/lock'), c.f.member.cookie, {
        method: 'POST',
        body: {},
      }),
      callQa(c.f, workbookPath(id, '/lock/heartbeat'), c.f.member.cookie, {
        method: 'POST',
        body: { lockToken: 'token' },
      }),
      callQa(c.f, workbookPath(id, '/lock'), c.f.member.cookie, {
        method: 'DELETE',
        body: { lockToken: 'token' },
      }),
      callQa(c.f, workbookPath(id), c.f.member.cookie, {
        method: 'PATCH',
        body: {},
      }),
    ];
    for (const response of await Promise.all(requests)) {
      expect(response.status).toBe(NOT_FOUND);
    }
  });
});
