import { beforeEach, describe, expect, it } from 'vitest';
import {
  ALREADY_RESOLVED,
  decisionPath,
  FakeProposalServer,
  PROPOSALS_PATH,
  START_REASON,
} from '@/features/proposals/testing/fake-proposal-server';
import {
  PROP_CONFLICT_ID,
  PROP_OPEN_ID,
} from '@/features/proposals/testing/proposal-seed';
import { renderBanner } from '@/features/proposals/testing/render-banner';
import { stubApi } from '@/shared/testing/stub-api';

const NEW_CHANGE_ID = '01950000-0000-7000-8000-000000000016';

let server: FakeProposalServer;

beforeEach(() => {
  server = new FakeProposalServer();
});

describe('에이전트 제안 검토 UI (C14 · C14-1 · C20)', () => {
  it('배너 · 제안 수락 · 충돌 제안(수락 비활성/거절 가능) · 변경 되돌리기가 동작한다', async () => {
    stubApi(server.reply);

    const screen = await renderBanner();
    await expect
      .element(screen.getByText('에이전트 제안 2건 검토 대기'))
      .toBeVisible();
    await expect.element(screen.getByText('충돌 1건')).toBeVisible();

    await screen.getByRole('button', { name: '제안 검토' }).click();
    const dialog = screen.getByRole('dialog');
    await expect
      .element(dialog.getByText('결제 요구사항 추가').first())
      .toBeVisible();
    await dialog.getByRole('button', { name: '제안 수락' }).click();

    await expect
      .element(dialog.getByText("'FR-01 결제' 항목이 바뀌었습니다"))
      .toBeVisible();
    await expect.element(dialog.getByText('· FR-01 결제')).toBeVisible();
    await expect.element(dialog.getByText('기존 요구사항')).toBeVisible();
    await expect.element(dialog.getByText('변경된 요구사항')).toBeVisible();
    await expect
      .element(dialog.getByRole('button', { name: '제안 수락' }))
      .toBeDisabled();
    await dialog.getByRole('button', { name: '제안 거절' }).click();
    await expect
      .element(dialog.getByText('검토 대기 중인 제안이 없습니다.'))
      .toBeVisible();

    await dialog.getByRole('button', { name: /바로 반영된 변경/ }).click();
    await dialog.getByRole('button', { name: '되돌리기' }).click();
    await expect.element(dialog.getByText('되돌림')).toBeVisible();
  });

  it('수락이 충돌로 실패하면 그 제안만 충돌로 바뀌고 다른 제안에는 오류가 남지 않는다', async () => {
    server.openProposal(PROP_CONFLICT_ID, '문구 수정 제안');
    server.failAcceptWithConflict(PROP_OPEN_ID);
    stubApi(server.reply);

    const screen = await renderBanner();
    await screen.getByRole('button', { name: '제안 검토' }).click();
    const dialog = screen.getByRole('dialog');
    const accept = dialog.getByRole('button', { name: '제안 수락' });
    await accept.click();

    await expect
      .element(dialog.getByText('제안한 뒤 문서가 바뀌어 수락할 수 없습니다.'))
      .toBeVisible();
    await expect.element(dialog.getByText(START_REASON)).toBeVisible();
    await expect
      .element(dialog.getByText(/지금 문서를 확인하고 제안을 거절하세요/))
      .toBeVisible();
    await expect
      .element(dialog.getByText(/screens:start/))
      .not.toBeInTheDocument();
    await expect.element(accept).toBeDisabled();
    await expect.element(screen.getByText('충돌 1건')).toBeVisible();
    expect(dialog.getByRole('alert').elements()).toHaveLength(1);

    await dialog.getByRole('button', { name: /문구 수정 제안/ }).click();
    await expect.element(accept).toBeEnabled();
    await expect.element(dialog.getByRole('alert')).not.toBeInTheDocument();
  });

  it('충돌이 아닌 실패 문구도 실패한 제안에만 보인다', async () => {
    server.openProposal(PROP_CONFLICT_ID, '문구 수정 제안');
    stubApi((call) =>
      call.path === decisionPath(PROP_OPEN_ID, 'reject')
        ? { status: 500, body: { detail: '잠시 뒤 다시 시도하세요.' } }
        : server.reply(call),
    );

    const screen = await renderBanner();
    await screen.getByRole('button', { name: '제안 검토' }).click();
    const dialog = screen.getByRole('dialog');
    await dialog.getByRole('button', { name: '제안 거절' }).click();
    await expect.element(dialog.getByRole('alert')).toBeVisible();

    await dialog.getByRole('button', { name: /문구 수정 제안/ }).click();
    await expect.element(dialog.getByRole('alert')).not.toBeInTheDocument();
    await dialog.getByRole('button', { name: /결제 요구사항 추가/ }).click();
    await expect.element(dialog.getByRole('alert')).toBeVisible();
  });

  it('다른 사람이 먼저 처리한 제안은 목록에서 빠져도 실패를 알린다', async () => {
    server.openProposal(PROP_CONFLICT_ID, '문구 수정 제안');
    stubApi((call) => {
      const id = [PROP_OPEN_ID, PROP_CONFLICT_ID].find((proposalId) =>
        call.path.startsWith(`${PROPOSALS_PATH}/${proposalId}/`),
      );
      return id ? server.replyAlreadyResolved(id) : server.reply(call);
    });

    const screen = await renderBanner();
    await screen.getByRole('button', { name: '제안 검토' }).click();
    const dialog = screen.getByRole('dialog');
    await dialog.getByRole('button', { name: '제안 수락' }).click();
    await expect
      .element(dialog.getByRole('alert'))
      .toHaveTextContent(`'결제 요구사항 추가' 제안: ${ALREADY_RESOLVED}`);
    await expect
      .element(dialog.getByRole('button', { name: /결제 요구사항 추가/ }))
      .not.toBeInTheDocument();

    await dialog.getByRole('button', { name: '제안 거절' }).click();
    await expect
      .element(dialog.getByText('검토 대기 중인 제안이 없습니다.'))
      .toBeVisible();
    await expect
      .element(dialog.getByRole('alert'))
      .toHaveTextContent(`'문구 수정 제안' 제안: ${ALREADY_RESOLVED}`);
  });

  it('검토 창을 열면 그사이 생긴 충돌을 다시 불러온다', async () => {
    stubApi(server.reply);
    const screen = await renderBanner();
    await expect.element(screen.getByText('충돌 1건')).toBeVisible();

    server.markConflicted(PROP_OPEN_ID);
    await screen.getByRole('button', { name: '제안 검토' }).click();
    await expect
      .element(screen.getByRole('dialog').getByText(START_REASON))
      .toBeVisible();
    await expect.element(screen.getByText('충돌 2건')).toBeVisible();
  });

  it('검토 창을 열면 그사이 반영된 변경도 다시 불러온다', async () => {
    stubApi(server.reply);
    const screen = await renderBanner();
    await expect
      .element(screen.getByRole('button', { name: '변경 되돌리기' }))
      .toBeVisible();

    const [change] = server.changes.items;
    server.changes = {
      items: [...server.changes.items, { ...change!, changeId: NEW_CHANGE_ID }],
    };
    await screen.getByRole('button', { name: '제안 검토' }).click();
    await expect
      .element(screen.getByRole('button', { name: '바로 반영된 변경 (2)' }))
      .toBeVisible();
  });
});
