import type { LinkTarget } from '@polaris/schema';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import {
  CONFLICT,
  DOC_PAGE,
  LIST,
  NEW_DOC_PATH,
  NEW_TITLE,
  NO_CONTENT,
  openDialog,
  OTHER_DOC,
  refOf,
  REJECTED,
  SEND,
  SERVER_ERROR,
} from '@/routes/testing/new-doc-dialog';
import type { ApiReply } from '@/shared/testing/stub-api';
import { useViewport } from '@/shared/testing/viewport';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('새 문서 만들기와 잇기(D03 · D-17)', () => {
  useViewport({ width: 1280, height: 800 });

  it('연결이 실패하면 알리고, 다시 시도하면 못 이은 것만 잇는다(문서는 하나)', async () => {
    let broken = true;
    const { dialog, section, title, create, linked, createdDocs, location } =
      await openDialog({
        link: ({ body }) =>
          broken && (body as LinkTarget).itemKey === LIST.target.itemKey
            ? {
                status: CONFLICT,
                body: { code: 'dev_link.save_rejected', detail: REJECTED },
              }
            : { status: NO_CONTENT },
      });
    await section.getByRole('checkbox', { name: /FR-05/ }).click();
    await title.fill(NEW_TITLE);
    await create.click();
    await expect
      .element(dialog.getByRole('alert'))
      .toHaveTextContent(
        `문서는 만들었지만 기획 항목 1개를 연결하지 못했습니다.${REJECTED}`,
      );
    await expect
      .element(dialog.getByRole('list', { name: '연결하지 못한 기획 항목' }))
      .toHaveTextContent('FR-05 · 채팅 목록');
    expect(location()).toBe(NEW_DOC_PATH);

    broken = false;
    await dialog.getByRole('button', { name: '다시 시도' }).click();
    await expect.poll(location).toMatch(DOC_PAGE);
    expect(linked()).toEqual([refOf(SEND), refOf(LIST), refOf(LIST)]);
    expect(createdDocs()).toBe(1);
  });

  it('잇는 도중에 창을 닫고 다른 문서로 가도, 고른 항목은 모두 만든 문서에 이어지고 화면은 그대로다', async () => {
    const held: ((reply: ApiReply) => void)[] = [];
    const opened = await openDialog({
      link: () => new Promise<ApiReply>((resolve) => held.push(resolve)),
    });
    const { screen, dialog, section, title, create, location } = opened;
    await section.getByRole('checkbox', { name: /FR-05/ }).click();
    await title.fill(NEW_TITLE);
    await create.click();
    await expect.poll(() => held.length).toBe(1);
    await dialog.getByRole('button', { name: '취소' }).click();
    await screen.getByRole('link', { name: OTHER_DOC }).click();
    await expect.poll(location).toMatch(DOC_PAGE);
    const elsewhere = location();

    held[0]?.({ status: NO_CONTENT });
    await expect.poll(() => held.length).toBe(2);
    held[1]?.({ status: NO_CONTENT });
    await expect
      .element(screen.getByRole('heading', { name: OTHER_DOC, level: 1 }))
      .toBeVisible();
    expect(opened.linked()).toEqual([refOf(SEND), refOf(LIST)]);
    expect(opened.linkedDocs()).toEqual([opened.createdId()]);
    expect(elsewhere).not.toContain(opened.createdId());
    expect(location()).toBe(elsewhere);
  });

  it('연결이 실패한 뒤 문서 열기를 누르면 만든 문서로 간다', async () => {
    const { dialog, title, create, section, location } = await openDialog({
      link: () => ({ status: SERVER_ERROR }),
    });
    await expect.element(section).toBeVisible();
    await title.fill('설계');
    await create.click();
    await dialog.getByRole('button', { name: '문서 열기' }).click();
    await expect.poll(location).toMatch(DOC_PAGE);
  });

  it('만들기를 두 번 눌러도 문서는 하나다', async () => {
    const clicked = await openDialog();
    await expect.element(clicked.section).toBeVisible();
    await clicked.title.fill(NEW_TITLE);
    await userEvent.dblClick(clicked.create);
    await expect.poll(clicked.location).toMatch(DOC_PAGE);
    expect(clicked.createdDocs()).toBe(1);
    expect(clicked.linked()).toEqual([refOf(SEND)]);
  });

  it('밀린 제출이 잇달아 와도 문서는 하나다', async () => {
    const { title, create, createdDocs, location } = await openDialog();
    await title.fill(NEW_TITLE);
    await expect.element(create).toBeEnabled();
    const form = title.element().closest('form');
    for (let n = 0; n < 3; n += 1) {
      form?.requestSubmit();
    }
    await expect.poll(location).toMatch(DOC_PAGE);
    expect(createdDocs()).toBe(1);
  });

  it('문서 만들기가 실패하면 이유를 보이고 다시 누를 수 있다', async () => {
    let broken = true;
    const { dialog, section, title, create, createdDocs, location } =
      await openDialog({
        createDoc: () =>
          broken
            ? { status: SERVER_ERROR, body: { detail: REJECTED } }
            : undefined,
      });
    await expect.element(section).toBeVisible();
    await title.fill(NEW_TITLE);
    await userEvent.dblClick(create);
    await expect.element(dialog.getByRole('alert')).toHaveTextContent(REJECTED);
    expect(createdDocs()).toBe(1);

    broken = false;
    await create.click();
    await expect.poll(location).toMatch(DOC_PAGE);
    expect(createdDocs()).toBe(2);
  });

  it('다시 시도를 두 번 눌러도 한 번만 잇고, 또 실패하면 다시 누를 수 있다', async () => {
    let broken = true;
    const { dialog, section, title, create, linked, location } =
      await openDialog({
        link: () => ({ status: broken ? SERVER_ERROR : NO_CONTENT }),
      });
    await expect.element(section).toBeVisible();
    await title.fill(NEW_TITLE);
    await create.click();
    const retry = dialog.getByRole('button', { name: '다시 시도' });
    await expect.element(retry).toBeVisible();
    const button = retry.element() as HTMLButtonElement;
    button.click();
    button.click();
    await expect.poll(() => linked().length).toBe(2);
    await expect.element(retry).toBeEnabled();
    expect(linked()).toHaveLength(2);

    broken = false;
    await retry.click();
    await expect.poll(location).toMatch(DOC_PAGE);
    expect(linked()).toHaveLength(3);
  });
});
