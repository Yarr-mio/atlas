import { selectCanvasNodes, selectErd } from '@polaris/doc-model';
import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { renderErd } from '@/editors/erd/testing/erd-editor-fixture';
import { newErdDoc, seedErd } from '@/editors/erd/testing/erd-seed';
import { UNDO_KEYS } from '@/shared/testing/keys';
import { useViewport } from '@/shared/testing/viewport';

const DBML = `Table user {
  id uuid [pk]
  email varchar(255) [not null]
  name text [not null]
}
Table team {
  id uuid [pk]
}
Ref: team.id < user.id
`;
const file = (name: string, text: string) => new File([text], name);

describe('ERD 가져오기 · 내보내기', () => {
  useViewport({ width: 1280, height: 800 });

  async function renderSeeded() {
    const doc = newErdDoc();
    const seeded = seedErd(doc);
    const screen = await renderErd(doc);
    await expect.element(screen.getByText('테이블 3 · 관계 2')).toBeVisible();
    const pick = (picked: File) =>
      userEvent.upload(screen.getByLabelText('DBML · Prisma 파일'), picked);
    return { doc, screen, pick, ...seeded };
  }

  it('미리보기에서 바뀔 항목을 보고 반영한다. id를 지키고 ⌘Z 한 번에 돌아온다', async () => {
    const { doc, screen, pick, tables, columns } = await renderSeeded();
    const before = selectErd(doc);
    await pick(file('atlas.dbml', DBML));
    const dialog = screen.getByRole('dialog', {
      name: 'DBML · Prisma 가져오기',
    });
    await expect.element(dialog.getByText('추가 3')).toBeVisible();
    await expect.element(dialog.getByText('변경 1')).toBeVisible();
    await expect.element(dialog.getByText('삭제 4')).toBeVisible();
    await expect.element(dialog.getByText('user.email')).toBeVisible();
    expect(selectErd(doc)).toEqual(before);

    await dialog.getByRole('button', { name: '반영' }).click();
    await expect.element(screen.getByText('테이블 2 · 관계 1')).toBeVisible();
    const [user, team] = selectErd(doc).tables;
    expect(user).toMatchObject({ id: tables.user, name: 'user' });
    expect(user?.columns[1]).toMatchObject({
      id: columns.email,
      dataType: 'varchar(255)',
    });
    const place = selectCanvasNodes(doc).find(({ id }) => id === team?.id);
    expect(place?.y).toBeGreaterThan(290);
    await expect
      .element(screen.getByText('team', { exact: true }))
      .toBeVisible();

    await userEvent.keyboard(UNDO_KEYS);
    await expect.element(screen.getByText('테이블 3 · 관계 2')).toBeVisible();
    expect(selectErd(doc)).toEqual(before);
  });

  it('못 읽은 줄을 번호와 함께 알리고, 파일에 없는 것을 지우지 않는다', async () => {
    const { doc, screen, pick } = await renderSeeded();
    await pick(
      file('schema.prisma', 'model Team {\n  id Int @id\n  oops\n}\n'),
    );
    const dialog = screen.getByRole('dialog');
    const unread = dialog.getByRole('region', { name: '읽지 못한 곳' });
    await expect.element(unread.getByText('3번째 줄')).toBeVisible();
    await expect
      .element(unread.getByText('읽지 못했습니다: oops'))
      .toBeVisible();
    await expect.element(dialog.getByText('삭제 0')).toBeVisible();
    await dialog.getByRole('button', { name: '반영' }).click();
    await expect.element(screen.getByText('테이블 4 · 관계 2')).toBeVisible();
    expect(selectErd(doc).tables.at(-1)?.name).toBe('team');
  });

  it('읽은 테이블이 없으면 반영할 수 없다. 다른 종류의 파일은 막는다', async () => {
    const { screen, pick } = await renderSeeded();
    await pick(file('empty.dbml', '// 비었음'));
    const dialog = screen.getByRole('dialog');
    await expect.element(dialog.getByRole('alert')).toBeVisible();
    await expect
      .element(dialog.getByRole('button', { name: '반영' }))
      .toBeDisabled();
    await dialog.getByRole('button', { name: '취소' }).click();
    await pick(file('dump.sql', 'create table a();'));
    await expect.element(screen.getByText(/파일을 골라 주세요/)).toBeVisible();
  });

  it('DBML · PNG 파일로 내보낸다', async () => {
    const { screen } = await renderSeeded();
    const blobs: Blob[] = [];
    const url = vi.spyOn(URL, 'createObjectURL').mockImplementation((blob) => {
      blobs.push(blob as Blob);
      return 'blob:test';
    });
    const names: string[] = [];
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(function (this: HTMLAnchorElement) {
        names.push(this.download);
      });
    try {
      const menu = screen.getByRole('button', { name: '내보내기' });
      await menu.click();
      await screen.getByRole('menuitem', { name: 'DBML' }).click();
      expect(await blobs[0]!.text()).toContain(
        'Ref: user.id < saved_posting.user_id',
      );
      await menu.click();
      await screen.getByRole('menuitem', { name: 'PNG' }).click();
      await vi.waitFor(() => expect(names).toEqual(['ERD.dbml', 'ERD.png']));
      const image = await createImageBitmap(blobs.at(-1)!);
      expect(image.width).toBeGreaterThan(1000);
    } finally {
      url.mockRestore();
      click.mockRestore();
    }
  });

  it('먼저 고른 파일이 늦게 읽혀도 나중에 고른 파일의 미리보기를 덮지 않는다', async () => {
    const { screen } = await renderSeeded();
    const slow = file('slow.dbml', DBML);
    let finish: (text: string) => void = () => undefined;
    const reading = new Promise<string>((resolve) => {
      finish = resolve;
    });
    slow.text = () => reading;
    const input = screen.getByLabelText('DBML · Prisma 파일').element();
    const choose = (picked: File) => {
      Object.defineProperty(input, 'files', {
        configurable: true,
        value: Object.assign([picked], { item: () => picked }),
      });
      input.dispatchEvent(new Event('change', { bubbles: true }));
    };
    choose(slow);
    choose(file('fast.dbml', DBML));
    await expect.element(screen.getByText(/^fast\.dbml/)).toBeVisible();
    finish(DBML);
    await reading;
    // 늦게 온 파일이 덮는다면 그려질 시간
    await new Promise((resolve) => setTimeout(resolve, 100));
    await expect.element(screen.getByText(/^fast\.dbml/)).toBeVisible();
    await screen.getByRole('button', { name: '취소' }).click();
    await expect.element(screen.getByRole('dialog')).not.toBeInTheDocument();
  });

  it('가져온 직후 테이블을 추가해도 ⌘Z는 하나씩 되돌린다', async () => {
    const { doc, screen, pick } = await renderSeeded();
    await pick(file('atlas.dbml', DBML));
    // 두 변경이 되돌리기를 묶는 시간(500ms) 안에 이어지게 바로 누른다
    const press = (name: string) =>
      (screen.getByRole('button', { name }).element() as HTMLElement).click();
    await expect
      .element(screen.getByRole('button', { name: '반영' }))
      .toBeVisible();
    press('반영');
    press('테이블 추가');
    await expect.element(screen.getByText('테이블 3 · 관계 1')).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await userEvent.keyboard(UNDO_KEYS);
    expect(selectErd(doc).tables.map(({ name }) => name)).toEqual([
      'user',
      'team',
    ]);
  });
});
