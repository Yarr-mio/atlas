import type { DocumentProposalChangeSummary } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { ProposalChangeList } from '@/features/proposals/components/ProposalChangeList';

const GOAL_BEFORE = '1. 예약 오픈 시각을 놓치지 않게 한다.';
const GOAL_AFTER = `${GOAL_BEFORE}\n2. 빈자리가 생기면 빠르게 알린다.\n${'가'.repeat(130)}`;

const APPENDED: DocumentProposalChangeSummary = {
  opKind: 'edit',
  label: 'PRD 절에 내용 덧붙임',
  targetLabel: '목표',
  before: GOAL_BEFORE,
  after: '2. 빈자리가 생기면 빠르게 알린다.…',
  detail: { before: GOAL_BEFORE, after: GOAL_AFTER },
};
const FILLED: DocumentProposalChangeSummary = {
  opKind: 'create',
  label: 'PRD 절 작성',
  targetLabel: '개요',
  after: '방탈출 예약을 돕는다.',
  detail: { before: null, after: '방탈출 예약을 돕는다.' },
};
const REMOVED: DocumentProposalChangeSummary = {
  opKind: 'delete',
  label: 'PRD 표 행 삭제',
  targetLabel: '친구 초대',
  before: '친구 초대',
  detail: { before: '설명: 링크로 친구를 초대한다.', after: null },
};

const renderList = (...changes: DocumentProposalChangeSummary[]) =>
  render(<ProposalChangeList proposalId="p1" changes={changes} />);

describe('제안 변경 펼쳐 보기 (C14-2 · C14-3)', () => {
  it('누르면 전과 후의 전체 내용이 줄바꿈 그대로 보이고 다시 누르면 접힌다', async () => {
    const screen = await renderList(APPENDED, FILLED);
    const row = screen.getByRole('button', { name: /목표/ });
    await expect.element(row).toHaveAttribute('aria-expanded', 'false');
    await expect
      .element(screen.getByRole('group', { name: '변경 전' }))
      .not.toBeInTheDocument();

    await row.click();
    await expect.element(row).toHaveAttribute('aria-expanded', 'true');
    const after = screen.getByRole('group', { name: '변경 후' });
    await expect.element(after).toBeVisible();
    expect(after.element().textContent).toContain(GOAL_AFTER);
    expect(
      screen.getByRole('group', { name: '변경 전' }).element().textContent,
    ).toContain(GOAL_BEFORE);

    await row.click();
    await expect.element(after).not.toBeInTheDocument();
  });

  it('추가는 변경 후만, 삭제는 변경 전만 보인다', async () => {
    const screen = await renderList(FILLED, REMOVED);
    const before = screen.getByRole('group', { name: '변경 전' });
    const after = screen.getByRole('group', { name: '변경 후' });

    await screen.getByRole('button', { name: /개요/ }).click();
    await expect
      .element(after.getByText('방탈출 예약을 돕는다.'))
      .toBeVisible();
    await expect.element(before).not.toBeInTheDocument();
    await screen.getByRole('button', { name: /개요/ }).click();

    await screen.getByRole('button', { name: /친구 초대/ }).click();
    await expect
      .element(before.getByText('설명: 링크로 친구를 초대한다.'))
      .toBeVisible();
    await expect.element(after).not.toBeInTheDocument();
  });

  it('키보드로 펼치고 접으며, 한 변경을 펼쳐도 다른 변경은 접혀 있다', async () => {
    const screen = await renderList(APPENDED, FILLED);
    const first = screen.getByRole('button', { name: /목표/ });
    const second = screen.getByRole('button', { name: /개요/ });
    await userEvent.tab();
    await expect.element(first).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect.element(first).toHaveAttribute('aria-expanded', 'true');
    await expect.element(second).toHaveAttribute('aria-expanded', 'false');
    await userEvent.keyboard(' ');
    await expect.element(first).toHaveAttribute('aria-expanded', 'false');
  });

  it('전체 내용이 없는 변경은 펼치는 버튼 없이 요약만 보인다', async () => {
    const screen = await renderList({
      opKind: 'delete',
      label: 'IA 노드 삭제',
    });
    await expect.element(screen.getByText('IA 노드 삭제')).toBeVisible();
    expect(screen.getByRole('button').elements()).toHaveLength(0);
  });
});
