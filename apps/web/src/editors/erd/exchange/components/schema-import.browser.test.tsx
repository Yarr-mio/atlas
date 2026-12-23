import {
  addErdColumn,
  addErdTable,
  selectCanvasNodes,
  selectErd,
  updateErdColumn,
} from '@polaris/doc-model';
import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import * as Y from 'yjs';
import {
  IssueLog,
  ReadTooLongError,
} from '@/editors/erd/exchange/lib/issue-log';
import { renderErd } from '@/editors/erd/testing/erd-editor-fixture';
import { idOf, newErdDoc, seedErd } from '@/editors/erd/testing/erd-seed';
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
    let finish: (bytes: ArrayBuffer) => void = () => undefined;
    const reading = new Promise<ArrayBuffer>((resolve) => {
      finish = resolve;
    });
    slow.arrayBuffer = () => reading;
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
    finish(new TextEncoder().encode(DBML).buffer);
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

  it('바뀔 것이 300개를 넘어도 지울 항목을 맨 앞에 모두 보인다', async () => {
    const { screen, pick } = await renderSeeded();
    const many = Array.from(
      { length: 60 },
      (_, index) =>
        `Table t${index} { ${['a', 'b', 'c', 'd', 'e'].map((name) => `${name} int`).join('\n')} }`,
    ).join('\n');
    await pick(file('many.dbml', many));
    const dialog = screen.getByRole('dialog');
    await expect.element(dialog.getByText('삭제 5')).toBeVisible();
    await expect
      .element(
        dialog.getByText(/파일에 없는 테이블 · 컬럼 · 관계선은 지웁니다/),
      )
      .toBeVisible();
    const rows = dialog
      .getByRole('list', { name: '바뀔 항목' })
      .getByRole('listitem');
    const texts = rows.elements().map((row) => row.textContent);
    expect(texts.slice(0, 6)).toEqual([
      '삭제테이블user',
      '삭제테이블posting',
      '삭제테이블saved_posting',
      '삭제관계선user.id → saved_posting.user_id',
      '삭제관계선posting.id → saved_posting.posting_id',
      '추가테이블t0',
    ]);
    expect(texts.at(-1)).toBe('그 밖에 60개를 더 추가하거나 바꿉니다');
  });

  it('미리보기를 연 뒤 팀원이 만들거나 고친 것은 알리고 두 화면에서 남긴다', async () => {
    const { doc, screen, pick, tables, columns } = await renderSeeded();
    const peer = newErdDoc();
    const send = () => {
      Y.applyUpdate(peer, Y.encodeStateAsUpdate(doc));
      Y.applyUpdate(doc, Y.encodeStateAsUpdate(peer));
    };
    send();
    await pick(file('atlas.dbml', DBML));
    const dialog = screen.getByRole('dialog');
    await expect.element(dialog.getByText('삭제 4')).toBeVisible();

    const mine = idOf(addErdTable(peer, { name: 'draft' }, { x: 0, y: 900 }));
    idOf(addErdColumn(peer, { parent: mine, name: 'id' }));
    idOf(addErdColumn(peer, { parent: tables.user, name: 'nick' }));
    idOf(updateErdColumn(peer, columns.postingId, { comment: '공고' }));
    idOf(updateErdColumn(peer, columns.name, { comment: '별명' }));
    send();
    await expect
      .element(dialog.getByText(/지우지 않습니다: user\.nick, posting, draft$/))
      .toBeVisible();
    await expect
      .element(dialog.getByText(/파일의 값으로 바꿉니다: user\.name$/))
      .toBeVisible();
    await expect.element(dialog.getByText('삭제 3')).toBeVisible();

    await dialog.getByRole('button', { name: '반영' }).click();
    send();
    for (const each of [doc, peer]) {
      const names = selectErd(each).tables.map(({ name }) => name);
      expect(names).toEqual(['user', 'posting', 'draft', 'team']);
    }
    expect(selectErd(peer).tables[0]?.columns.at(-1)?.name).toBe('nick');
  });

  it('UTF-8이 아닌 파일은 인코딩을 바꾸라고 알리고 열지 않는다', async () => {
    const { screen, pick } = await renderSeeded();
    const utf16 = Uint8Array.from(DBML, (char) => char.charCodeAt(0)).reduce<
      number[]
    >((bytes, byte) => [...bytes, byte, 0], []);
    const cp949 = [...new TextEncoder().encode('// '), 0xc8, 0xb8, 0xbf, 0xf8];
    for (const bytes of [[0xff, 0xfe, ...utf16], utf16, cp949]) {
      await pick(new File([new Uint8Array(bytes)], 'atlas.dbml'));
      await expect
        .element(screen.getByText(/인코딩을 UTF-8로 바꿔 저장한 뒤/))
        .toBeVisible();
      await expect.element(screen.getByRole('dialog')).not.toBeInTheDocument();
      await pick(file('atlas.dbml', DBML));
      await screen
        .getByRole('dialog')
        .getByRole('button', { name: '취소' })
        .click();
      await expect
        .element(screen.getByText(/인코딩을 UTF-8로/))
        .not.toBeInTheDocument();
    }
  });

  it('읽는 데 너무 오래 걸리면 그만두고 알린다', async () => {
    const { screen, pick } = await renderSeeded();
    const clock = vi
      .spyOn(IssueLog.prototype, 'tick')
      .mockImplementation(() => {
        throw new ReadTooLongError();
      });
    try {
      await pick(file('slow.dbml', DBML));
      await expect
        .element(screen.getByText(/너무 오래 걸려 그만두었습니다/))
        .toBeVisible();
      await expect.element(screen.getByRole('dialog')).not.toBeInTheDocument();
    } finally {
      clock.mockRestore();
    }
  });
});
