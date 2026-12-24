import { InboxKind, mentionToken } from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { lastActivity, QaBugFixture } from './support/qa-bug-fixture.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

const { mention } = InboxKind.enum;

let t: QaBugFixture;

beforeAll(async () => {
  t = await QaBugFixture.start();
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await t.stop();
});

async function nameOf(userId: string): Promise<string> {
  const user = await t.f.testDb.db.global.user.findUniqueOrThrow({
    where: { id: userId },
  });
  return user.name;
}

describe('버그 리포트 기록의 멘션', () => {
  it('사용자 id로 저장하고 이름을 팀원 이름으로 맞추고 멘션된 사람에게 알린다', async () => {
    const bug = await t.submit('bug');
    const { teammate, member } = t.f;
    const saved = await t.ok(`/${bug.id}/comments`, member.cookie, {
      body: `${mentionToken('가짜 이름', teammate.id)} 확인 부탁`,
    });
    const token = mentionToken(await nameOf(teammate.id), teammate.id);
    expect(lastActivity(saved)?.body).toBe(`${token} 확인 부탁`);
    expect(await t.noticeCount(teammate.cookie, mention, bug.id)).toBe(1);
    expect(await t.noticeCount(member.cookie, mention, bug.id)).toBe(0);

    await t.ok(`/${bug.id}/comments`, member.cookie, { body: `${token} 또` });
    expect(await t.noticeCount(teammate.cookie, mention, bug.id)).toBe(1);
  });

  it('없는 사용자와 다른 팀 사용자는 일반 글로 저장하고 알리지 않는다', async () => {
    const bug = await t.submit('bug');
    const missing = '0193f6b0-0000-7000-8000-0000000000ff';
    const saved = await t.ok(`/${bug.id}/comments`, t.f.member.cookie, {
      body: `${mentionToken('외부', t.f.otherTeamMember.id)} ${mentionToken('없음', missing)}`,
    });
    expect(lastActivity(saved)?.body).toBe('@외부 @없음');
    const stored = await t.f.testDb.db
      .tenant(t.f.workspaceId)
      .inboxItem.count({ where: { bugReportId: bug.id, kind: mention } });
    expect(stored).toBe(0);
  });

  it('작성 중 리포트의 멘션은 볼 수 없는 사람에게 알리지 않는다', async () => {
    const draft = await t.ok('', t.f.member.cookie, {
      kind: 'bug',
      intent: 'draft',
      title: '초안',
    });
    await t.ok(`/${draft.id}/comments`, t.f.member.cookie, {
      body: mentionToken('팀원', t.f.teammate.id),
    });
    expect(await t.noticeCount(t.f.teammate.cookie, mention, draft.id)).toBe(0);
  });
});
