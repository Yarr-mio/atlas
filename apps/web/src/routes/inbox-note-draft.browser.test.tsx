import { beforeEach, describe, expect, it } from 'vitest';
import {
  answersIn,
  type FakePlanChanges,
  fakePlanChanges,
  planChange,
  stubPlanChanges,
} from '@/routes/testing/plan-change-stub';
import { renderAt } from '@/routes/testing/render-route';
import { wsKeys } from '@/shared/query/keys';
import type { ApiCall } from '@/shared/testing/stub-api';

const START = '/w/polaris/p/ATLAS/qa/bugs';
const NOTE = '3일 늦어짐';

let server: FakePlanChanges;
let calls: ApiCall[];

beforeEach(() => {
  server = fakePlanChanges();
  server.items = [planChange(server)];
  calls = stubPlanChanges(server);
});

/** 응답 요청에 답하지 않는다. 돌려준 함수를 부르면 답한다 */
function holdResponses(): () => void {
  let release = () => undefined as void;
  server.held = new Promise((resolve) => {
    release = resolve;
  });
  return release;
}

/** 받은함을 열고 일정 영향 메모를 쓰던 중 */
async function writeNote() {
  const { screen, router } = await renderAt(START);
  await screen.getByRole('button', { name: /^나에게 온 요청/ }).click();
  const inbox = screen.getByRole('dialog', { name: '나에게 온 요청' });
  const impact = inbox.getByRole('button', { name: '일정 영향 있음' });
  await impact.click();
  const note = inbox.getByRole('textbox', { name: '일정 영향 메모' });
  await note.fill(NOTE);
  const { queryClient } = router.options.context;
  const reread = () =>
    queryClient.invalidateQueries({ queryKey: wsKeys.inbox('polaris') });
  return { inbox, impact, note, reread };
}

describe('쓰던 일정 영향 메모 (CD-23)', () => {
  it('받은함을 다시 읽다 실패해도 목록과 메모가 남는다', async () => {
    const { inbox, note, reread } = await writeNote();
    server.listFails = true;
    await reread();
    await expect.element(note).toHaveValue(NOTE);
    expect(inbox.getByText('요청을 불러오지 못했습니다.').query()).toBeNull();

    server.listFails = false;
    await reread();
    await expect.element(note).toHaveValue(NOTE);
  });

  it('`해결됨` 탭에 갔다 와도 메모가 남는다', async () => {
    const { inbox, note } = await writeNote();
    await inbox.getByRole('tab', { name: '해결됨' }).click();
    await expect
      .element(inbox.getByText('해결한 요청이 없습니다.'))
      .toBeVisible();
    await inbox.getByRole('tab', { name: '미해결 1' }).click();
    await expect.element(note).toHaveValue(NOTE);
  });

  it('`일정 영향 있음`으로 접었다 펴도 메모가 남고, `취소`하면 지운다', async () => {
    const { inbox, impact, note } = await writeNote();
    await impact.click();
    await expect.element(note).not.toBeInTheDocument();
    await impact.click();
    await expect.element(note).toHaveValue(NOTE);

    await inbox.getByRole('button', { name: '취소' }).click();
    await impact.click();
    await expect.element(note).toHaveValue('');
  });

  it('메모를 접고 `확인함`만 보내도 해결됨 탭에서 쓰던 메모를 이어 보낸다', async () => {
    const { inbox, impact, note } = await writeNote();
    await impact.click();
    await inbox.getByRole('button', { name: '확인함' }).click();
    await expect
      .element(inbox.getByText('처리할 요청이 없습니다.'))
      .toBeVisible();
    await inbox.getByRole('tab', { name: '해결됨' }).click();
    await impact.click();
    await expect.element(note).toHaveValue(NOTE);
    await inbox.getByRole('button', { name: '보내기' }).click();
    await expect.element(inbox.getByText(`메모 · ${NOTE}`)).toBeVisible();
    await expect.element(note).not.toBeInTheDocument();
    expect(answersIn(calls)).toEqual([
      { acknowledged: true },
      { acknowledged: true, scheduleImpactNote: NOTE },
    ]);
  });

  it('보내는 동안 더 쓴 글은 성공해도 해결됨 탭에 남는다', async () => {
    const release = holdResponses();
    const { inbox, note } = await writeNote();
    await inbox.getByRole('button', { name: '보내기' }).click();
    await note.fill(`${NOTE} 더 씀`);
    release();
    await expect
      .element(inbox.getByText('처리할 요청이 없습니다.'))
      .toBeVisible();
    await inbox.getByRole('tab', { name: '해결됨' }).click();
    await expect.element(note).toHaveValue(`${NOTE} 더 씀`);
    expect(answersIn(calls)).toEqual([
      { acknowledged: true, scheduleImpactNote: NOTE },
    ]);
  });

  it('보내는 동안 탭을 옮겨도 보내는 중이 유지되고, 실패하면 돌아왔을 때 이유가 보인다', async () => {
    const release = holdResponses();
    server.failure = '잠시 뒤 다시 시도해 주세요';
    const { inbox, note } = await writeNote();
    const send = inbox.getByRole('button', { name: '보내기' });
    await send.click();
    await inbox.getByRole('tab', { name: '해결됨' }).click();
    await expect.element(note).not.toBeInTheDocument();
    await inbox.getByRole('tab', { name: '미해결 1' }).click();
    await expect.element(send).toBeDisabled();
    await inbox.getByRole('tab', { name: '해결됨' }).click();
    await expect.element(note).not.toBeInTheDocument();
    release();
    await inbox.getByRole('tab', { name: '미해결 1' }).click();
    await expect
      .element(inbox.getByRole('alert'))
      .toHaveTextContent('잠시 뒤 다시 시도해 주세요');
    await expect.element(note).toHaveValue(NOTE);

    server.failure = null;
    await send.click();
    await expect
      .element(inbox.getByText('처리할 요청이 없습니다.'))
      .toBeVisible();
  });
});
