import { selectErd, updateErdTable } from '@polaris/doc-model';
import { FIXED_DOC_TEXT_MAX } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { renderErd } from '@/editors/erd/testing/erd-editor-fixture';
import { newErdDoc, seedErd } from '@/editors/erd/testing/erd-seed';
import { UNDO_KEYS } from '@/shared/testing/keys';
import { useViewport } from '@/shared/testing/viewport';

describe('ERD 속성 패널', () => {
  useViewport({ width: 1280, height: 800 });

  async function openUser() {
    const doc = newErdDoc();
    const seeded = seedErd(doc);
    const screen = await renderErd(doc, seeded.tables.user);
    const panel = screen.getByRole('complementary', { name: '테이블 속성' });
    await expect.element(panel).toBeVisible();
    const user = () => selectErd(doc).tables[0]!;
    return { doc, screen, panel, user, ...seeded };
  }

  it('이름 · 주석 · 컬럼을 고치면 캔버스 카드도 같이 바뀐다', async () => {
    const { screen, panel, user } = await openUser();
    await panel.getByRole('textbox', { name: '테이블 이름' }).fill('member');
    await userEvent.keyboard('{Enter}');
    await expect
      .element(screen.getByRole('table', { name: 'member 테이블' }))
      .toBeVisible();
    await panel.getByRole('textbox', { name: '주석' }).first().fill('회원');
    expect(user().comment).toBe('회원');

    const email = panel.getByRole('listitem', { name: 'email' });
    await email.getByRole('textbox', { name: '타입' }).fill('varchar(255)');
    await email.getByRole('checkbox', { name: 'NULL' }).click();
    await email.getByRole('checkbox', { name: 'UNIQUE' }).click();
    await email.getByRole('textbox', { name: '기본값' }).fill("''");
    await userEvent.tab();
    expect(user().columns[1]).toMatchObject({
      dataType: 'varchar(255)',
      nullable: true,
      unique: true,
      defaultValue: "''",
    });
    await expect
      .element(screen.getByRole('row', { name: 'member.email' }))
      .toHaveTextContent('emailvarchar(255)?');
  });

  it('겹치는 컬럼 이름은 거부하고 까닭을 보인다. 타입을 비우면 text가 된다', async () => {
    const { panel, user } = await openUser();
    const email = panel.getByRole('listitem', { name: 'email' });
    await email.getByRole('textbox', { name: '컬럼 이름' }).fill('name');
    await userEvent.keyboard('{Enter}');
    await expect
      .element(panel.getByText('같은 이름의 컬럼이 있습니다'))
      .toBeVisible();
    expect(user().columns[1]?.name).toBe('email');
    const id = panel.getByRole('listitem', { name: 'id' });
    await id.getByRole('textbox', { name: '타입' }).fill('');
    await userEvent.keyboard('{Enter}');
    expect(user().columns[0]?.dataType).toBe('text');
  });

  it('메뉴로 컬럼 순서를 바꾸고 지운다. ⌘Z로 돌아온다', async () => {
    const { screen, panel, user } = await openUser();
    const names = () => user().columns.map(({ name }) => name);
    await panel.getByRole('button', { name: 'email 컬럼 메뉴' }).click();
    await screen.getByRole('menuitem', { name: '위로' }).click();
    expect(names()).toEqual(['email', 'id', 'name']);
    await panel.getByRole('button', { name: 'id 컬럼 메뉴' }).click();
    await screen.getByRole('menuitem', { name: '컬럼 삭제' }).click();
    expect(names()).toEqual(['email', 'name']);
    await expect.element(screen.getByText('테이블 3 · 관계 1')).toBeVisible();
  });

  it('고치지 않는 칸에는 팀원의 변경이 바로 보이고, 패널을 닫을 수 있다', async () => {
    const { doc, panel, tables } = await openUser();
    updateErdTable(doc, tables.user, { name: 'account' });
    await expect
      .element(panel.getByRole('textbox', { name: '테이블 이름' }))
      .toHaveValue('account');
    await panel.getByRole('button', { name: '패널 닫기' }).click();
    await expect.element(panel).not.toBeInTheDocument();
    await userEvent.keyboard(UNDO_KEYS);
  });

  it('이름을 Enter로 저장한 뒤 ⌘Z를 누르면 문서를 되돌린다', async () => {
    const { panel, user } = await openUser();
    await panel.getByRole('textbox', { name: '테이블 이름' }).fill('member');
    await userEvent.keyboard('{Enter}');
    expect(user().name).toBe('member');
    await userEvent.keyboard(UNDO_KEYS);
    expect(user().name).toBe('user');
  });

  it('주석은 저장할 수 있는 길이까지만 받는다', async () => {
    const { panel } = await openUser();
    await expect
      .element(panel.getByRole('textbox', { name: '주석' }).first())
      .toHaveAttribute('maxlength', String(FIXED_DOC_TEXT_MAX));
  });
});
