import { setTimeout } from 'node:timers/promises';
import { ErrorCode, type QaBugDetail } from '@polaris/schema';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { jsonRequest } from './support/json-request.ts';
import { CONFLICT, QaBugFixture } from './support/qa-bug-fixture.ts';
import { CREATED, NOT_FOUND, OK } from './support/qa-case-fixture.ts';
import { AGENT, QaMcpClient } from './support/qa-mcp-client.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

/** 뒤에 보낸 요청이 나중에 줄 서도록 두는 간격 */
const QUEUE_GAP_MS = 150;
const BODY = {
  kind: 'bug',
  title: '원래 제목',
  featureArea: '홈',
  severity: 'major',
  deviceInfo: '원래 기기',
  reproSteps: '원래 절차',
  links: [
    { kind: 'github_pr', url: 'https://github.com/polaris/atlas/pull/1' },
  ],
};
const NEW_LINK = {
  kind: 'github_pr',
  url: 'https://github.com/polaris/atlas/pull/2',
};
const NEW_TITLE = { title: '새 제목' };
const NEW_DEVICE = { deviceInfo: '새 기기' };
const NEW_STEPS = { reproSteps: '사람이 웹에서 고친 절차' };

type Outcome = string | number | null;

let b: QaBugFixture;
let mcp: QaMcpClient;
/** 보고한 member의 토큰 */
let reporter: string;

beforeAll(async () => {
  b = await QaBugFixture.start();
  mcp = new QaMcpClient(b);
  reporter = await mcp.token(b.f.member.cookie, ['read', 'qa:write']);
}, CONTAINER_TIMEOUT_MS);

afterAll(() => b.stop());

/** 먼저 보낸 쪽이 먼저 쓰도록 줄 세운 두 요청의 결과 */
function overlapped(
  id: string,
  first: () => Promise<Outcome>,
  second: () => Promise<Outcome>,
): Promise<Outcome[]> {
  return b.whileRowLocked(id, () => [
    first(),
    setTimeout(QUEUE_GAP_MS).then(second),
  ]);
}

function changesOf(bug: QaBugDetail) {
  return bug.activities.flatMap(({ via, detail }) =>
    detail && 'changes' in detail
      ? detail.changes.map(({ field }) => ({ via, field }))
      : [],
  );
}

describe('겹친 초안 쓰기', () => {
  let id: string;

  const patch = (change: object) => () =>
    mcp.refusal(reporter, 'update_qa_bug_report_draft', {
      bugId: id,
      kind: 'bug',
      ...change,
    });
  const submit = () =>
    mcp.refusal(reporter, 'submit_qa_bug_report', { bugId: id });
  const webSave = (intent: string, change: object) => async () => {
    const { cookie } = b.f.member;
    const body = { ...BODY, assigneeId: b.f.owner.id, ...change, intent };
    const init = { method: 'PATCH', body };
    return (await jsonRequest(`${b.url()}/${id}`, cookie, init)).status;
  };

  beforeEach(async () => {
    const draft = await b.ok('', b.f.member.cookie, {
      intent: 'draft',
      ...BODY,
      assigneeId: b.f.owner.id,
    });
    id = draft.id;
  });

  it('서로 다른 칸을 고치면 둘 다 남는다', async () => {
    const sent = await overlapped(id, patch(NEW_TITLE), patch(NEW_DEVICE));
    expect(sent).toEqual([null, null]);
    expect(await b.detail(id)).toMatchObject({
      ...NEW_TITLE,
      ...NEW_DEVICE,
      reproSteps: BODY.reproSteps,
    });
  });

  it('먼저 고친 내용까지 담아 올린다', async () => {
    const sent = await overlapped(id, patch(NEW_TITLE), submit);
    expect(sent).toEqual([null, null]);
    expect(await b.detail(id)).toMatchObject({
      ...NEW_TITLE,
      status: 'awaiting_fix',
    });
  });

  it('올린 리포트를 초안으로 되돌리지 않는다', async () => {
    const sent = await overlapped(id, submit, patch(NEW_TITLE));
    expect(sent).toEqual([null, ErrorCode.RequestNotFound]);
    expect(await b.detail(id, b.f.owner.cookie)).toMatchObject({
      title: BODY.title,
      status: 'awaiting_fix',
    });
  });

  it('웹에서 올릴 때 겹친 초안 저장도 되돌리지 않는다', async () => {
    const sent = await overlapped(
      id,
      webSave('submit', {}),
      webSave('draft', NEW_TITLE),
    );
    expect(sent).toEqual([OK, NOT_FOUND]);
    expect(await b.detail(id, b.f.owner.cookie)).toMatchObject({
      title: BODY.title,
      status: 'awaiting_fix',
    });
  });
});

describe('겹친 본문 수정', () => {
  let id: string;

  const patch = (change: object) => () =>
    mcp.refusal(reporter, 'update_qa_bug_report', {
      bugId: id,
      kind: 'bug',
      ...change,
    });
  const webSave = (change: object) => async () => {
    const body = { ...BODY, ...change };
    const path = `/${id}/supplement`;
    return (await b.post(path, b.f.member.cookie, body)).status;
  };

  beforeEach(async () => {
    id = (await b.assigned('bug', BODY)).id;
  });

  it('서로 다른 칸을 고치면 둘 다 남고 기록도 실제 변경과 같다', async () => {
    const sent = await overlapped(id, patch(NEW_TITLE), patch(NEW_DEVICE));
    expect(sent).toEqual([null, null]);
    const after = await b.detail(id);
    expect(after).toMatchObject({ ...NEW_TITLE, ...NEW_DEVICE });
    expect(changesOf(after)).toEqual([
      { via: AGENT, field: 'title' },
      { via: AGENT, field: 'device_info' },
    ]);
  });

  it('같은 때 사람이 웹에서 고친 칸을 옛 값으로 되돌리지 않는다', async () => {
    const sent = await overlapped(id, webSave(NEW_STEPS), patch(NEW_DEVICE));
    expect(sent).toEqual([CREATED, null]);
    expect(await b.detail(id)).toMatchObject({ ...NEW_STEPS, ...NEW_DEVICE });
  });

  it.each([
    ['본문', NEW_DEVICE, NEW_DEVICE],
    ['연결', { links: [NEW_LINK] }, { links: [{ url: NEW_LINK.url }] }],
  ])(
    'AI가 먼저 %s을 고치면 폼 전체를 보내는 웹 저장은 거절한다',
    async (_, change, kept) => {
      const sent = await overlapped(id, patch(change), webSave(NEW_STEPS));
      expect(sent).toEqual([null, CONFLICT]);
      const after = await b.detail(id);
      expect(after).toMatchObject({ ...kept, reproSteps: BODY.reproSteps });
    },
  );
});
