import { beforeEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import {
  type FakeComments,
  fakeComments,
  replyComments,
} from '@/shared/testing/fake-comments';
import { fakeProjects, readProjects } from '@/shared/testing/fake-projects';
import { stubShellApi } from '@/shared/testing/fake-shell';
import { EDITOR_UNDO_KEYS } from '@/shared/testing/keys';
import { useViewport } from '@/shared/testing/viewport';
import { OWNER_SHELL, renderAt } from '@/routes/testing/render-route';

/** 서버 없이 PRD 문서 연결을 흉내 낸다: 받자마자 PRD 첫 내용을 넣고 동기화를 알린다 */
vi.mock('@hocuspocus/provider', async (importOriginal) => {
  const original =
    await importOriginal<typeof import('@hocuspocus/provider')>();
  const model = await import('@polaris/doc-model');
  class FakeProvider {
    readonly awareness = null;

    constructor(options: {
      document: import('yjs').Doc;
      onSynced: (data: { state: boolean }) => void;
      onStatus: (data: { status: string }) => void;
    }) {
      queueMicrotask(() => {
        model.ensureSchemaVersion(options.document);
        model.seedPrd(options.document, {
          product: '알림톡',
          author: '민석',
          writtenOn: '2026-12-15',
        });
        options.onStatus({ status: original.WebSocketStatus.Connected });
        options.onSynced({ state: true });
      });
    }

    destroy(): void {}
  }
  return { ...original, HocuspocusProvider: FakeProvider };
});

const PRD = '/w/polaris/p/ATLAS/planning/prd';
const OVERVIEW = '1. 개요 본문';
const SECOND = '둘째 문단';
/** 입력과 블록 바꾸기가 ⌘Z 한 번에 묶이지 않게 기다린다(Yjs는 500ms 안 변경을 묶는다) */
const UNDO_CAPTURE_MS = 600;
const AUTHOR = {
  id: '00000000-0000-4000-8000-0000000000a1',
  name: '민석',
  email: 'minseok@example.com',
};
const DESKTOP = { width: 1280, height: 800 };

let store: FakeComments;

beforeEach(() => {
  store = fakeComments(AUTHOR, [AUTHOR]);
  const projects = readProjects(fakeProjects());
  stubShellApi(
    OWNER_SHELL,
    (call) => replyComments(store, call) ?? projects(call),
  );
});

/** 1절 본문에 문단 둘을 쓰고 둘째 문단에 댓글을 단 뒤 창을 닫는다 */
async function commentOnSecond() {
  const { screen } = await renderAt(PRD);
  const body = screen.getByRole('textbox', { name: OVERVIEW });
  await body.click();
  await userEvent.keyboard(`첫 문단{Enter}${SECOND}`);
  await userEvent.hover(body.getByText(SECOND));
  await screen.getByRole('button', { name: '댓글 달기' }).click();
  const panel = screen.getByRole('dialog', { name: '블록 댓글' });
  await panel.getByRole('textbox', { name: '댓글 입력' }).fill('둘째 확인');
  await panel.getByRole('button', { name: '보내기' }).click();
  await expect.poll(() => store.threads[0]?.targetLabel).toBe('1. 개요');
  await panel.getByRole('button', { name: '닫기' }).click();
  const count = screen.getByRole('button', { name: '댓글 1개' });
  await expect.element(count).toBeVisible();
  await new Promise((resolve) => setTimeout(resolve, UNDO_CAPTURE_MS));
  return { screen, body, count };
}

describe('지운 블록의 댓글 (CM-7, W10 결정 3)', () => {
  useViewport(DESKTOP);

  it('블록을 지우면 그 대화가 여백 개수에서 사라지고 다음 블록에 붙지 않는다. ⌘Z로 되살리면 다시 보인다', async () => {
    const { screen, body, count } = await commentOnSecond();
    await userEvent.hover(body.getByText(SECOND));
    await screen.getByRole('button', { name: '블록 손잡이' }).click();
    await screen
      .getByRole('menu', { name: '블록 편집' })
      .getByRole('menuitem', { name: '삭제' })
      .click();
    await expect.element(body.getByText(SECOND)).not.toBeInTheDocument();
    await expect.element(count).not.toBeInTheDocument();
    expect(store.threads).toHaveLength(1);

    await userEvent.keyboard(EDITOR_UNDO_KEYS);
    await expect.element(body.getByText(SECOND)).toBeVisible();
    await expect.element(count).toBeVisible();
    await count.click();
    await expect
      .element(
        screen
          .getByRole('dialog', { name: '블록 댓글' })
          .getByText('둘째 확인'),
      )
      .toBeVisible();
  });

  it.each([
    { shortcut: '## ', selector: 'h4' },
    { shortcut: '- ', selector: 'ul' },
  ])(
    '`$shortcut`로 종류만 바꾸면 대화가 그 블록에 남는다',
    async ({ shortcut, selector }) => {
      const { body, count } = await commentOnSecond();
      await body.getByText(SECOND).click();
      const text = body.getByText(SECOND).element().firstChild;
      getSelection()?.collapse(text, 0);
      await expect
        .poll(() => getSelection()?.anchorOffset === 0 && document.hasFocus())
        .toBe(true);
      await userEvent.keyboard(shortcut);
      await expect
        .poll(() => body.element().querySelector(selector)?.textContent)
        .toBe(SECOND);
      await expect.element(count).toBeVisible();
      const block = body.element().querySelector(selector);
      const top = (element: Element) => element.getBoundingClientRect().top;
      expect(block && Math.abs(top(count.element()) - top(block))).toBeLessThan(
        count.element().getBoundingClientRect().height,
      );
    },
  );
});
