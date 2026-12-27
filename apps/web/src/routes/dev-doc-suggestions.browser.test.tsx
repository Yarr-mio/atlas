import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  DOC_PAGE,
  LIST,
  NEW_TITLE,
  openDialog,
  refOf,
  ROOM,
  SEND,
  SERVER_ERROR,
} from '@/routes/testing/new-doc-dialog';
import type { ApiReply } from '@/shared/testing/stub-api';
import { useViewport } from '@/shared/testing/viewport';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('새 문서 창의 기획 연결 제안(D03 · D-17)', () => {
  useViewport({ width: 1280, height: 800 });

  it('근거 태그를 모두 보이고, 브랜치 이슈 후보만 미리 체크한다', async () => {
    const { section } = await openDialog();
    const box = (name: RegExp) => section.getByRole('checkbox', { name });
    await expect
      .element(
        box(
          /^FR-04 · 채팅 메시지 보내기\s*브랜치 이슈 ATLAS-21\s*같은 폴더 문서 2개가 연결$/,
        ),
      )
      .toBeChecked();
    await expect
      .element(box(/^FR-05 · 채팅 목록\s*같은 폴더 문서 1개가 연결$/))
      .not.toBeChecked();
    await expect.element(box(/^화면 · 채팅방\s*제목 일치$/)).not.toBeChecked();
  });

  it('체크한 항목만 만든 문서에 잇고 그 문서로 간다', async () => {
    const { section, title, create, linked, location } = await openDialog();
    await section.getByRole('checkbox', { name: /FR-04/ }).click();
    await section.getByRole('checkbox', { name: /FR-05/ }).click();
    await section.getByRole('checkbox', { name: /채팅방/ }).click();
    await title.fill(NEW_TITLE);
    await create.click();
    await expect.poll(location).toMatch(DOC_PAGE);
    expect(linked()).toEqual([refOf(LIST), refOf(ROOM)]);
  });

  it('후보가 없으면 절을 숨기고 문서만 만든다', async () => {
    const suggest = vi.fn(() => ({ body: { items: [] } }));
    const { section, title, create, linked, location } = await openDialog({
      suggest,
    });
    await title.fill('설계');
    await vi.waitFor(() => expect(suggest).toHaveBeenCalled());
    await expect.element(section).not.toBeInTheDocument();
    await create.click();
    await expect.poll(location).toMatch(DOC_PAGE);
    expect(linked()).toEqual([]);
  });

  it('제안을 못 불러와도 문서는 만들어진다', async () => {
    const suggest = vi.fn(() => ({ status: SERVER_ERROR }));
    const { section, title, create, location } = await openDialog({ suggest });
    await vi.waitFor(() => expect(suggest).toHaveBeenCalled());
    await title.fill('설계');
    await expect.element(section).not.toBeInTheDocument();
    await create.click();
    await expect.poll(location).toMatch(DOC_PAGE);
  });

  it('폴더를 바꾸면 앞 폴더의 후보는 새 답을 기다리지 않고 사라진다', async () => {
    let first = true;
    const { screen, dialog, section } = await openDialog({
      suggest: () => {
        if (first) {
          first = false;
          return { body: { items: [SEND] } };
        }
        return new Promise<ApiReply>(() => undefined);
      },
    });
    await expect.element(section).toBeVisible();
    await dialog.getByRole('combobox', { name: /위치/ }).click();
    await screen.getByRole('option', { name: 'feat/other' }).click();
    await expect.element(section).not.toBeInTheDocument();
  });

  it('공통 문서에는 제안이 없다', async () => {
    const { screen, dialog, section } = await openDialog();
    await expect.element(section).toBeVisible();
    await dialog.getByRole('combobox', { name: /위치/ }).click();
    await screen.getByRole('option', { name: '공통 문서' }).click();
    await expect.element(section).not.toBeInTheDocument();
  });

  it('직접 체크한 후보는 제목을 고쳐도 체크된 채 남아 이어지고, 다른 폴더에는 따라가지 않는다', async () => {
    const {
      screen,
      dialog,
      section,
      title,
      create,
      linked,
      location: pathname,
    } = await openDialog({
      suggest: ({ path }) => {
        const matches = path.includes('title=채팅');
        return { body: { items: matches ? [SEND, LIST, ROOM] : [SEND] } };
      },
    });
    const room = section.getByRole('checkbox', { name: /채팅방/ });
    await title.fill('채팅 설계');
    await room.click();
    await title.fill('대화 설계');
    await expect
      .element(section.getByRole('checkbox', { name: /FR-05/ }))
      .not.toBeInTheDocument();
    await expect.element(room).toBeChecked();
    await expect
      .element(section.getByText('제목 일치'))
      .not.toBeInTheDocument();

    const location = dialog.getByRole('combobox', { name: /위치/ });
    await location.click();
    await screen.getByRole('option', { name: 'feat/other' }).click();
    await expect
      .element(section.getByRole('checkbox', { name: /FR-04/ }))
      .toBeChecked();
    await expect.element(room).not.toBeInTheDocument();
    await location.click();
    await screen.getByRole('option', { name: 'feat/ATLAS-21-chat' }).click();
    await expect.element(room).toBeChecked();

    await create.click();
    await expect.poll(pathname).toMatch(DOC_PAGE);
    expect(linked()).toEqual([refOf(SEND), refOf(ROOM)]);
  });

  it('새 브랜치 폴더에서 직접 켜고 끈 것은 이름을 고쳐도 남고, 앞 이름의 근거는 뺀다', async () => {
    const { screen, dialog, section, title, create, linked, location } =
      await openDialog({
        suggest: ({ path }) => ({
          body: { items: path.includes('ATLAS-21') ? [SEND, ROOM] : [ROOM] },
        }),
      });
    await title.fill('채팅 설계');
    await expect.element(section).toBeVisible();
    await dialog.getByRole('combobox', { name: /위치/ }).click();
    await screen.getByRole('option', { name: /새 브랜치 폴더/ }).click();
    const branch = dialog.getByRole('textbox', { name: /브랜치 이름/ });
    const send = section.getByRole('checkbox', { name: /FR-04/ });
    const room = section.getByRole('checkbox', { name: /채팅방/ });
    await branch.fill('feat/ATLAS-21-cha');
    await expect.element(send).toBeChecked();
    await send.click();
    await room.click();

    await branch.fill('feat/ATLAS-21-chatting');
    await expect.element(section.getByText(/브랜치 이슈/)).toBeVisible();
    await expect.element(send).not.toBeChecked();
    await expect.element(room).toBeChecked();

    await branch.fill('feat/chatting');
    await expect
      .element(section.getByText(/브랜치 이슈/))
      .not.toBeInTheDocument();
    await expect.element(send).not.toBeChecked();
    await expect.element(room).toBeChecked();

    await create.click();
    await expect.poll(location).toMatch(DOC_PAGE);
    expect(linked()).toEqual([refOf(ROOM)]);
  });
});
