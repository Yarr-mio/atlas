import { afterEach, describe, expect, it, type Mock, vi } from 'vitest';
import { type Locator, userEvent } from 'vitest/browser';
import {
  DOC_PAGE,
  LIST,
  NEW_TITLE,
  openDialog,
  ROOM,
  SEND,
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

describe('새 문서 창의 목록이 열린 동안 도착한 기획 연결 제안(D03 · D-17)', () => {
  useViewport({ width: 1280, height: 800 });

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

  it('목록을 연 채 브랜치 이름을 바꿨다 되돌리면 붙들던 후보가 아니라 최신 제안이 보인다', async () => {
    const reply = heldReply();
    const suggest = vi.fn(({ path }: ApiCall) =>
      path.includes('branchName=feat/first')
        ? reply.promise
        : { body: { items: [] } },
    );
    const { screen, dialog, section } = await openDialog({ suggest });
    const place = dialog.getByRole('combobox', { name: /위치/ });
    await openList(place);
    await screen.getByRole('option', { name: /새 브랜치 폴더/ }).click();
    const branch = dialog.getByRole('textbox', { name: /브랜치 이름/ });
    await branch.fill('feat/first');
    await untilAsked(suggest, 'branchName=feat/first');
    await openList(place);
    await branch.fill('feat/second');
    await untilAsked(suggest, 'branchName=feat/second');
    await branch.fill('feat/first');
    reply.send({ body: { items: [SEND] } });
    await expect.element(section).toBeVisible();
    await expect.element(place).toHaveAttribute('aria-expanded', 'true');
  });
});
