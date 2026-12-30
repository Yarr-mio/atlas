import { beforeEach, describe, expect, it } from 'vitest';
import {
  CHANGES_PATH,
  CONFLICT_DETAIL,
  decisionPath,
  FakeProposalServer,
  PROPOSALS_PATH,
  revertPath,
} from '@/features/proposals/testing/fake-proposal-server';
import {
  CHANGE_ID,
  DOC_ID,
  PROP_CONFLICT_ID,
  PROP_OPEN_ID,
} from '@/features/proposals/testing/proposal-seed';
import { openReview } from '@/features/proposals/testing/render-banner';
import { wsKeys } from '@/shared/query/keys';
import { createQueryClient } from '@/shared/query/query-client';
import { type ApiReply, HttpMethod, stubApi } from '@/shared/testing/stub-api';

const SECOND_INTENT = '문구 수정 제안';
const SERVER_ERROR: ApiReply = {
  status: 500,
  body: { detail: '잠시 뒤 다시 시도하세요.' },
};

let server: FakeProposalServer;

beforeEach(() => {
  server = new FakeProposalServer();
  server.openProposal(PROP_CONFLICT_ID, SECOND_INTENT);
});

/** 열 때까지 답을 붙잡아 둔다 */
function createGate() {
  let open = () => {};
  const opened = new Promise<void>((resolve) => {
    open = resolve;
  });
  return { open: () => open(), opened };
}

/** 이미 온 응답이 화면에 그려질 때까지 기다린다 */
async function nextPaint() {
  for (let frame = 0; frame < 3; frame += 1) {
    await new Promise((resolve) => requestAnimationFrame(resolve));
  }
}

describe('제안 수락 · 거절 처리 중과 실패 문구 (W14-fix15)', () => {
  it.each([
    { decision: 'accept', name: '제안 수락' },
    { decision: 'reject', name: '제안 거절' },
  ] as const)(
    '$name 성공 뒤에도 목록을 다시 읽을 때까지 버튼을 막는다',
    async ({ decision, name }) => {
      const path = decisionPath(PROP_OPEN_ID, decision);
      const listGate = createGate();
      let decided = false;
      let rereading = false;
      const calls = stubApi(async (call) => {
        decided ||= call.path === path;
        if (decided && call.path === PROPOSALS_PATH) {
          rereading = true;
          await listGate.opened;
        }
        return server.reply(call);
      });
      const countOf = (target: string) =>
        calls.filter((call) => call.path === target).length;

      const dialog = await openReview();
      const accept = dialog.getByRole('button', { name: '제안 수락' });
      const reject = dialog.getByRole('button', { name: '제안 거절' });
      const button = dialog.getByRole('button', { name });
      await expect.element(button).toBeEnabled();
      await button.click();
      await expect.poll(() => rereading).toBe(true);
      await nextPaint();

      expect(accept.element()).toBeDisabled();
      expect(reject.element()).toBeDisabled();
      await button.click({ force: true });
      expect(countOf(path)).toBe(1);

      listGate.open();
      await expect
        .element(dialog.getByRole('button', { name: /결제 요구사항 추가/ }))
        .not.toBeInTheDocument();
      await expect.element(accept).toBeEnabled();
      await expect.element(reject).toBeEnabled();
      expect(countOf(path)).toBe(1);
      await expect.element(dialog.getByRole('alert')).not.toBeInTheDocument();
    },
  );

  it('목록이 바뀌면 되돌릴 변경을 아직 읽는 중이어도 버튼을 푼다', async () => {
    const path = decisionPath(PROP_OPEN_ID, 'accept');
    const gate = createGate();
    let decided = false;
    let rereadingChanges = false;
    stubApi(async (call) => {
      decided ||= call.path === path;
      if (decided && call.path === CHANGES_PATH) {
        rereadingChanges = true;
        await gate.opened;
      }
      return server.reply(call);
    });

    const dialog = await openReview();
    const accept = dialog.getByRole('button', { name: '제안 수락' });
    await accept.click();
    await expect
      .element(dialog.getByRole('button', { name: /결제 요구사항 추가/ }))
      .not.toBeInTheDocument();
    expect(rereadingChanges).toBe(true);
    await expect.element(accept).toBeEnabled();
    gate.open();
  });

  it('충돌로 실패한 제안을 다른 사람이 거절하면 충돌 문구도 사라진다', async () => {
    server.failAcceptWithConflict(PROP_OPEN_ID);
    stubApi(server.reply);
    const client = createQueryClient();
    const dialog = await openReview(client);
    await dialog.getByRole('button', { name: '제안 수락' }).click();
    await expect.element(dialog.getByRole('alert')).toBeVisible();

    server.patchProposal(PROP_OPEN_ID, { status: 'rejected' });
    await client.invalidateQueries({
      queryKey: wsKeys.proposals('polaris', DOC_ID),
    });
    await expect
      .element(dialog.getByRole('button', { name: /결제 요구사항 추가/ }))
      .not.toBeInTheDocument();
    await expect.element(dialog.getByRole('alert')).not.toBeInTheDocument();
    await expect
      .element(dialog.getByText(CONFLICT_DETAIL))
      .not.toBeInTheDocument();
  });

  it('처리 중에 다른 탭에 갔다 와도 실패한 제안과 문구가 보인다', async () => {
    const path = decisionPath(PROP_CONFLICT_ID, 'reject');
    const gate = createGate();
    stubApi(async (call) => {
      if (call.path !== path) {
        return server.reply(call);
      }
      await gate.opened;
      return SERVER_ERROR;
    });
    const dialog = await openReview();
    const proposalsTab = dialog.getByRole('button', { name: /^제안 \(/ });
    const changesTab = dialog.getByRole('button', { name: /바로 반영된 변경/ });
    await dialog.getByRole('button', { name: /문구 수정 제안/ }).click();
    const reject = dialog.getByRole('button', { name: '제안 거절' });
    await reject.click();
    await changesTab.click();
    await proposalsTab.click();
    await expect.element(reject).toBeDisabled();
    await changesTab.click();
    gate.open();
    await nextPaint();
    await proposalsTab.click();

    await expect
      .element(dialog.getByRole('alert'))
      .toHaveTextContent('잠시 뒤 다시 시도하세요.');
    await expect.element(reject).toBeEnabled();
  });

  it('되돌리기 실패 문구도 다른 탭에 갔다 와도 남는다', async () => {
    stubApi((call) =>
      call.path === revertPath(CHANGE_ID) ? SERVER_ERROR : server.reply(call),
    );
    const dialog = await openReview();
    const changesTab = dialog.getByRole('button', { name: /바로 반영된 변경/ });
    await changesTab.click();
    await dialog.getByRole('button', { name: '되돌리기' }).click();
    await expect.element(dialog.getByRole('alert')).toBeVisible();

    await dialog.getByRole('button', { name: /^제안 \(/ }).click();
    await expect.element(dialog.getByRole('alert')).not.toBeInTheDocument();
    await changesTab.click();
    await expect
      .element(dialog.getByRole('alert'))
      .toHaveTextContent('잠시 뒤 다시 시도하세요.');
  });

  it('네트워크 오류를 한국어로 알린다', async () => {
    stubApi((call) =>
      call.method === HttpMethod.Post
        ? Promise.reject(new TypeError('Failed to fetch'))
        : server.reply(call),
    );
    const dialog = await openReview();
    await dialog.getByRole('button', { name: '제안 수락' }).click();
    await expect
      .element(
        dialog
          .getByRole('alert')
          .getByText('처리에 실패했습니다.', { exact: true }),
      )
      .toBeVisible();

    await dialog.getByRole('button', { name: /바로 반영된 변경/ }).click();
    await dialog.getByRole('button', { name: '되돌리기' }).click();
    await expect
      .element(
        dialog
          .getByRole('alert')
          .getByText('되돌리기에 실패했습니다.', { exact: true }),
      )
      .toBeVisible();
  });
});
