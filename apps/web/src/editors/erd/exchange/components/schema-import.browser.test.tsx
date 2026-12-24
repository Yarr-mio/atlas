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
  DBML,
  file,
  renderSeeded,
} from '@/editors/erd/testing/erd-import-fixture';
import { idOf, newErdDoc } from '@/editors/erd/testing/erd-seed';
import { loadWebFont } from '@/shared/fonts';
import { catchDownloadNames } from '@/shared/testing/catch-downloads';
import { REDO_KEYS, UNDO_KEYS } from '@/shared/testing/keys';
import { useViewport } from '@/shared/testing/viewport';
import { shortenExportLimit, stickFonts } from '@/shared/testing/stuck-fonts';
import {
  FILE_EXPORT_TEST_MS,
  FILE_EXPORT_WAIT_MS,
} from '@/shared/testing/wait-timeout';

vi.setConfig({ testTimeout: FILE_EXPORT_TEST_MS });

const JUA_FILES = '*jua*.woff*';

/** 바뀐 노드의 크기를 캔버스가 다시 잴 때까지(그린 다음 프레임) */
async function nextFrames() {
  for (let frame = 0; frame < 2; frame += 1) {
    await new Promise(requestAnimationFrame);
  }
}

describe('ERD 가져오기 · 내보내기', () => {
  useViewport({ width: 1280, height: 800 });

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

  it('지우는 항목이 든 가져오기를 ⌘Z · ⌘⇧Z로 여러 번 오간다', async () => {
    const { doc, screen, pick } = await renderSeeded();
    const before = selectErd(doc);
    // 남는 테이블의 컬럼 수가 바뀌어 ⌘Z마다 노드 크기를 다시 잰다
    await pick(file('schema.prisma', 'model user {\n  id String @id\n}\n'));
    await screen
      .getByRole('dialog')
      .getByRole('button', { name: '반영' })
      .click();
    const imported = screen.getByText('테이블 1 · 관계 0');
    await expect.element(imported).toBeVisible();
    const after = selectErd(doc);
    const node = () => screen.getByRole('table', { name: 'user 테이블' });
    const heightOf = () => node().element().getBoundingClientRect().height;
    const small = heightOf();

    for (let round = 0; round < 2; round += 1) {
      await userEvent.keyboard(UNDO_KEYS);
      await expect.element(screen.getByText('테이블 3 · 관계 2')).toBeVisible();
      await expect.poll(heightOf).toBeGreaterThan(small);
      expect(selectErd(doc)).toEqual(before);
      await nextFrames();
      await userEvent.keyboard(REDO_KEYS);
      await expect.element(imported).toBeVisible();
      expect(selectErd(doc)).toEqual(after);
      await nextFrames();
    }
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
      await vi.waitFor(() => expect(names).toEqual(['ERD.dbml', 'ERD.png']), {
        timeout: FILE_EXPORT_WAIT_MS,
      });
      const image = await createImageBitmap(blobs.at(-1)!);
      expect(image.width).toBeGreaterThan(1000);
    } finally {
      url.mockRestore();
      click.mockRestore();
    }
  });

  it('글꼴 요청이 응답하지 않으면 캔버스 · 단추를 되돌리고 알린 뒤, 다시 누르면 내보낸다', async () => {
    await loadWebFont('jua');
    const fonts = await stickFonts(JUA_FILES);
    const restoreLimit = shortenExportLimit();
    const names = catchDownloadNames();
    try {
      const { screen } = await renderSeeded();
      const exportPng = async () => {
        await screen.getByRole('button', { name: '내보내기' }).click();
        const item = screen.getByRole('menuitem', { name: 'PNG' });
        await expect.element(item).toBeEnabled();
        await item.click();
      };
      const canvas = document.querySelector<HTMLElement>('.react-flow')!;
      const style = canvas.style.cssText;
      await exportPng();
      await expect
        .element(screen.getByRole('alert'))
        .toHaveTextContent('PNG로 내보내지 못했습니다. 다시 시도해 주세요.');
      expect(canvas.style.cssText).toBe(style);
      expect(names).toEqual([]);

      fonts.recover();
      restoreLimit();
      await exportPng();
      await vi.waitFor(() => expect(names).toEqual(['ERD.png']), {
        timeout: FILE_EXPORT_WAIT_MS,
      });
      expect(canvas.style.cssText).toBe(style);
      expect(screen.getByRole('alert').query()).toBeNull();
    } finally {
      restoreLimit();
      await fonts.stop();
      vi.restoreAllMocks();
    }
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
});
