import { deleteFixedItem, selectErd } from '@polaris/doc-model';
import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import {
  DRAG_STEPS,
  renderErd,
} from '@/editors/erd/testing/erd-editor-fixture';
import { newErdDoc, seedErd } from '@/editors/erd/testing/erd-seed';
import { UNDO_KEYS } from '@/shared/testing/keys';
import { useViewport } from '@/shared/testing/viewport';

async function renderSeeded() {
  const doc = newErdDoc();
  const seeded = seedErd(doc);
  const screen = await renderErd(doc);
  await expect.element(screen.getByText('테이블 3 · 관계 2')).toBeVisible();
  const relation = (id: string) =>
    selectErd(doc).relations.find((each) => each.id === id);
  return { doc, screen, relation, ...seeded };
}

describe('ERD 관계선', () => {
  useViewport({ width: 1280, height: 800 });

  it('컬럼에서 다른 테이블 컬럼으로 끌면 1:N 관계가 생기고 속성 패널이 열린다', async () => {
    const { doc, screen, columns } = await renderSeeded();
    await userEvent.dragAndDrop(
      screen.getByLabelText('user.email 연결점', { exact: true }),
      screen.getByRole('row', { name: 'saved_posting.memo' }),
      { steps: DRAG_STEPS, force: true },
    );
    await vi.waitFor(() => expect(selectErd(doc).relations).toHaveLength(3));
    expect(selectErd(doc).relations.at(-1)).toMatchObject({
      from: columns.email,
      cardinality: 'one_to_many',
      onDelete: null,
    });
    await expect.element(screen.getByText('관계선 속성')).toBeVisible();
    await expect.element(screen.getByText('user.email')).toBeVisible();
  });

  it('외래키에서 PK로 끌어도 PK 쪽이 1이 된다', async () => {
    const { doc, screen, columns } = await renderSeeded();
    await userEvent.dragAndDrop(
      screen.getByLabelText('user.name 연결점', { exact: true }),
      screen.getByRole('row', { name: 'posting.id' }),
      { steps: DRAG_STEPS, force: true },
    );
    await vi.waitFor(() => expect(selectErd(doc).relations).toHaveLength(3));
    expect(selectErd(doc).relations.at(-1)).toMatchObject({
      from: columns.postingId,
      to: columns.name,
    });
  });

  it('선 글자는 왼쪽에서 오른쪽으로 읽힌다. 선을 눌러 관계 · on_delete · 방향을 바꾸고 지운다', async () => {
    const { screen, relations, relation, columns } = await renderSeeded();
    await expect.element(screen.getByText('N:1')).toBeVisible();
    await screen.getByText('1:N', { exact: true }).click();
    const panel = screen.getByRole('complementary', { name: '관계선 속성' });

    await panel.getByRole('combobox', { name: '관계' }).click();
    await screen.getByRole('option', { name: '1:1' }).click();
    expect(relation(relations.byUser)?.cardinality).toBe('one_to_one');
    await panel.getByRole('combobox', { name: /on_delete/ }).click();
    await screen.getByRole('option', { name: 'SET NULL' }).click();
    expect(relation(relations.byUser)?.onDelete).toBe('set_null');
    await panel.getByRole('button', { name: '방향 바꾸기' }).click();
    expect(relation(relations.byUser)).toMatchObject({
      from: columns.savedUser,
      to: columns.userId,
    });

    await panel.getByRole('button', { name: '관계 삭제' }).click();
    await expect.element(panel).not.toBeInTheDocument();
    await expect.element(screen.getByText('테이블 3 · 관계 1')).toBeVisible();
    await userEvent.keyboard(UNDO_KEYS);
    expect(relation(relations.byUser)).toBeDefined();
  });

  it('고른 선을 Delete로 지운다', async () => {
    const { doc, screen } = await renderSeeded();
    await screen.getByText('N:1').click();
    await userEvent.keyboard('{Delete}');
    await vi.waitFor(() => expect(selectErd(doc).relations).toHaveLength(1));
  });

  it('`관계 연결`로 두 컬럼을 차례로 고른다. 이미 이은 쌍은 막고 Esc로 취소한다', async () => {
    const { doc, screen } = await renderSeeded();
    const link = screen.getByRole('button', { name: '관계 연결' });
    await link.click();
    await screen
      .getByRole('button', { name: 'user.id 시작으로 고르기' })
      .click();
    await screen
      .getByRole('button', { name: 'saved_posting.user_id 대상으로 고르기' })
      .click();
    await expect
      .element(screen.getByText(/이미 이은 컬럼입니다/))
      .toBeVisible();
    await screen
      .getByRole('button', { name: 'posting.company 대상으로 고르기' })
      .click();
    expect(selectErd(doc).relations).toHaveLength(3);
    await expect.element(link).toHaveAttribute('aria-pressed', 'false');
    await link.click();
    await userEvent.keyboard('{Escape}');
    await expect.element(link).toHaveAttribute('aria-pressed', 'false');
  });

  it('고른 시작 컬럼을 팀원이 지우면 시작부터 다시 고른다', async () => {
    const { doc, screen, columns } = await renderSeeded();
    await screen.getByRole('button', { name: '관계 연결' }).click();
    await screen
      .getByRole('button', { name: 'user.email 시작으로 고르기' })
      .click();
    await expect
      .element(screen.getByText(/이을 컬럼을 고르세요/))
      .toBeVisible();
    deleteFixedItem(doc, columns.email);
    await expect
      .element(screen.getByText(/시작할 컬럼을 고르세요/))
      .toBeVisible();
    await screen
      .getByRole('button', { name: 'user.name 시작으로 고르기' })
      .click();
    await expect
      .element(screen.getByText(/이을 컬럼을 고르세요/))
      .toBeVisible();
  });
});
