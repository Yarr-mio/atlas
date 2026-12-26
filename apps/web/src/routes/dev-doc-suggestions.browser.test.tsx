import { afterEach, describe, expect, it, type Mock, vi } from 'vitest';
import { type Locator, userEvent } from 'vitest/browser';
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
import { fakeRepository } from '@/shared/testing/fake-dev-docs';
import type { ApiCall, ApiReply } from '@/shared/testing/stub-api';
import { useViewport } from '@/shared/testing/viewport';

/** 도착한 답이 화면에 그려지고도 남을 시간 */
const SETTLE_MS = 200;

const settle = () =>
  new Promise((resolve) => {
    setTimeout(resolve, SETTLE_MS);
  });

/** 테스트가 정한 때에 도착하는 답 */
function heldReply() {
  let send: (reply: ApiReply) => void = () => undefined;
  const promise = new Promise<ApiReply>((resolve) => {
    send = resolve;
  });
  return { promise, send };
}

/** 주소에 part가 든 제안 요청이 갈 때까지 기다린다 */
const untilAsked = (suggest: Mock<(call: ApiCall) => unknown>, part: string) =>
  vi.waitFor(() =>
    expect(suggest.mock.calls.some(([{ path }]) => path.includes(part))).toBe(
      true,
    ),
  );

const topOf = (locator: Locator) =>
  locator.element().getBoundingClientRect().top;

async function openList(combobox: Locator) {
  await combobox.click();
  await expect.element(combobox).toHaveAttribute('aria-expanded', 'true');
}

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

  it('목록이 열린 동안 제안이 도착해도 항목은 제자리에 있고, 닫으면 제안이 보인다', async () => {
    const reply = heldReply();
    const suggest = vi.fn(() => reply.promise);
    const { screen, dialog, section } = await openDialog({ suggest });
    const location = dialog.getByRole('combobox', { name: /위치/ });
    const option = screen.getByRole('option', { name: 'feat/other' });
    await vi.waitFor(() => expect(suggest).toHaveBeenCalled());
    await openList(location);
    const before = topOf(option);

    reply.send({ body: { items: [SEND, LIST, ROOM] } });
    await settle();
    expect(topOf(option)).toBe(before);
    await expect.element(section).not.toBeInTheDocument();

    await userEvent.keyboard('{Escape}');
    await expect.element(section).toBeVisible();

    await openList(location);
    await option.click();
    await expect.element(location).toHaveTextContent('feat/other');
  });

  it('목록이 열린 동안 도착한 제안은 고른 폴더로 따라가지 않는다', async () => {
    const reply = heldReply();
    let first = true;
    const suggest = vi.fn(() => {
      if (first) {
        first = false;
        return reply.promise;
      }
      return { body: { items: [ROOM] } };
    });
    const { screen, dialog, section, title, create, linked, location } =
      await openDialog({ suggest });
    await vi.waitFor(() => expect(suggest).toHaveBeenCalled());
    const place = dialog.getByRole('combobox', { name: /위치/ });
    await openList(place);
    reply.send({ body: { items: [SEND] } });
    await settle();
    await screen.getByRole('option', { name: 'feat/other' }).click();
    await expect.element(place).toHaveTextContent('feat/other');
    await expect
      .element(section.getByRole('checkbox', { name: /채팅방/ }))
      .toBeVisible();
    await expect
      .element(section.getByRole('checkbox', { name: /FR-04/ }))
      .not.toBeInTheDocument();
    await title.fill(NEW_TITLE);
    await create.click();
    await expect.poll(location).toMatch(DOC_PAGE);
    expect(linked()).toEqual([]);
  });

  it('보이던 제안이 목록이 열린 동안 없어져도 닫을 때까지 그대로 둔다', async () => {
    const reply = heldReply();
    const suggest = vi.fn(({ path }: ApiCall) =>
      path.includes('title=설계') ? reply.promise : { body: { items: [SEND] } },
    );
    const { screen, dialog, section, title } = await openDialog({ suggest });
    await expect.element(section).toBeVisible();
    await title.fill('설계');
    await untilAsked(suggest, 'title=설계');
    await openList(dialog.getByRole('combobox', { name: /위치/ }));
    const option = screen.getByRole('option', { name: 'feat/other' });
    const before = topOf(option);

    reply.send({ body: { items: [] } });
    await settle();
    expect(topOf(option)).toBe(before);
    await expect.element(section).toBeVisible();

    await userEvent.keyboard('{Escape}');
    await expect.element(section).not.toBeInTheDocument();
  });

  it('새 브랜치 폴더의 레포 목록도 열린 동안 제안이 도착해도 제자리에 있다', async () => {
    const reply = heldReply();
    const suggest = vi.fn(({ path }: ApiCall) =>
      path.includes('branchName=') ? reply.promise : { body: { items: [] } },
    );
    const { screen, dialog, section } = await openDialog({
      suggest,
      repositories: [
        fakeRepository('FE', 'org/mio-front'),
        fakeRepository('BE', 'org/mio-back'),
      ],
    });
    await openList(dialog.getByRole('combobox', { name: /위치/ }));
    await screen.getByRole('option', { name: /새 브랜치 폴더/ }).click();
    const repository = dialog.getByRole('combobox', { name: '레포' });
    await openList(repository);
    await screen.getByRole('option', { name: /^FE/ }).click();
    await dialog.getByRole('textbox', { name: /브랜치 이름/ }).fill('feat/new');
    await untilAsked(suggest, 'branchName=');
    await openList(repository);
    const option = screen.getByRole('option', { name: /^BE/ });
    const before = topOf(option);

    reply.send({ body: { items: [SEND, LIST, ROOM] } });
    await settle();
    expect(topOf(option)).toBe(before);

    await userEvent.keyboard('{Escape}');
    await expect.element(section).toBeVisible();
  });

  it('목록을 연 채 바로 만들면 도착했지만 보이지 않은 제안은 잇지 않는다', async () => {
    const reply = heldReply();
    const suggest = vi.fn((_: ApiCall) => reply.promise);
    const { dialog, title, create, linked, location } = await openDialog({
      suggest,
    });
    await title.fill(NEW_TITLE);
    await untilAsked(suggest, `title=${NEW_TITLE.split(' ')[0]}`);
    await openList(dialog.getByRole('combobox', { name: /위치/ }));
    reply.send({ body: { items: [SEND] } });
    await settle();
    await create.click();
    await expect.poll(location).toMatch(DOC_PAGE);
    expect(linked()).toEqual([]);
  });
});
