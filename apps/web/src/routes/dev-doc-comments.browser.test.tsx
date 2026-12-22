import { EditorView } from '@codemirror/view';
import {
  CommentTargetType,
  type InboxItem,
  mentionToken,
} from '@polaris/schema';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { type Locator, userEvent } from 'vitest/browser';
import { HttpStatus } from '@/shared/api-client';
import {
  type FakeComments,
  fakeComments,
  replyComments,
} from '@/shared/testing/fake-comments';
import {
  fakeBranch,
  fakeCommonDocs,
  fakeDoc,
  type FakeDevDocs,
  replyDevDocs,
} from '@/shared/testing/fake-dev-docs';
import { fakeProjects, readProjects } from '@/shared/testing/fake-projects';
import { replyShell } from '@/shared/testing/fake-shell';
import { EDITOR_UNDO_KEYS } from '@/shared/testing/keys';
import { type ApiCall, stubApi } from '@/shared/testing/stub-api';
import { useViewport } from '@/shared/testing/viewport';
import { OWNER_SHELL, renderAt } from '@/routes/testing/render-route';

/** 개발 문서 본문(Markdown Y.Text) 연결을 흉내 낸다: 받자마자 본문을 넣고 동기화를 알린다 */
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
        model
          .markdownTextOf(options.document)
          .insert(0, '## 현재 상태\nE-3 근거를 표에 추가\n## 결정\n두 본문');
        options.onStatus({ status: original.WebSocketStatus.Connected });
        options.onSynced({ state: true });
      });
    }

    destroy(): void {}
  }
  return { ...original, HocuspocusProvider: FakeProvider };
});

const DOCS_PATH = '/w/polaris/p/ATLAS/docs';
const TITLE = '2026-11-23-erd-design';
const TARGET = 'E-3 근거';
const BODY = '사람용 본문';
const RANGE = '.cm-comment-range';
const CARD = `댓글: ${TITLE} · 현재 상태`;
const INBOX = '/workspaces/polaris/inbox';
/** 입력과 지움이 ⌘Z 한 번에 묶이지 않게 기다린다(Yjs는 500ms 안 변경을 묶는다) */
const UNDO_CAPTURE_MS = 600;
const MINSEOK = {
  id: '00000000-0000-4000-8000-0000000000a1',
  name: '민석',
  email: 'minseok@example.com',
};
const HANEUL = {
  id: '00000000-0000-4000-8000-0000000000a2',
  name: '하늘',
  email: 'sky@example.com',
};

let store: FakeComments;
let docs: FakeDevDocs;
const inbox = { threadId: '', resolved: false };

function mentionItem(): InboxItem {
  return {
    id: '00000000-0000-4000-8000-0000000000b1',
    kind: 'mention',
    actor: { id: MINSEOK.id, name: MINSEOK.name },
    target: {
      type: 'comment',
      projectKey: 'ATLAS',
      documentId: store.threads[0]?.documentId ?? '',
      documentKind: 'dev_doc',
      devDocId: docs.branches[0]?.docs[0]?.id ?? '',
      threadId: inbox.threadId,
      targetLabel: `${TITLE} · 현재 상태`,
      excerpt: '@하늘 표 확인',
      deleted: false,
    },
    createdAt: new Date().toISOString(),
    resolvedAt: null,
  };
}

function replyInbox(call: ApiCall) {
  const open = inbox.threadId !== '' && !inbox.resolved;
  if (call.path === `${INBOX}/count`) {
    return { body: { open: open ? 1 : 0 } };
  }
  if (call.path.startsWith(`${INBOX}?`)) {
    return { body: { items: open ? [mentionItem()] : [], nextCursor: null } };
  }
  if (call.path.endsWith('/resolve') && call.path.startsWith(INBOX)) {
    inbox.resolved = true;
    return { status: HttpStatus.NoContent };
  }
  return undefined;
}

beforeEach(() => {
  store = fakeComments(MINSEOK, [MINSEOK, HANEUL]);
  docs = {
    repositories: [],
    common: [],
    branches: [
      fakeBranch('feat/21-chat-api', { docs: [fakeDoc('design', TITLE)] }),
    ],
  };
  inbox.threadId = '';
  inbox.resolved = false;
  const projects = readProjects(fakeProjects());
  stubApi(
    (call) =>
      replyShell(OWNER_SHELL, call) ??
      replyComments(store, call) ??
      replyInbox(call) ??
      replyDevDocs(docs, call) ??
      projects(call),
  );
});

async function openDoc() {
  const { screen } = await renderAt(
    `${DOCS_PATH}/${docs.branches[0]?.docs[0]?.id ?? ''}`,
  );
  const body = screen.getByRole('textbox', { name: BODY });
  await expect.element(body.getByText(TARGET, { exact: false })).toBeVisible();
  return { screen, body };
}

/** 본문에서 TARGET 글을 고른다(편집기 선택을 바로 바꾼다: DOM 선택은 늦게 읽혀 부하가 크면 어긋난다) */
async function selectTarget(body: Locator) {
  await expect.element(body.getByText(TARGET, { exact: false })).toBeVisible();
  const view = EditorView.findFromDOM(body.element() as HTMLElement);
  const from = view?.state.doc.toString().indexOf(TARGET) ?? -1;
  expect(from).toBeGreaterThanOrEqual(0);
  view?.focus();
  view?.dispatch({ selection: { anchor: from, head: from + TARGET.length } });
}

/** 고른 글에 댓글을 단다: `댓글` 탭 → 입력 → 보내기 */
type Screen = Awaited<ReturnType<typeof openDoc>>['screen'];

async function commentOnTarget(
  screen: Screen,
  body: Locator,
  text: string,
): Promise<Locator> {
  await screen.getByRole('tab', { name: '댓글' }).click();
  const panel = screen.getByRole('region', { name: '댓글' });
  await selectTarget(body);
  await expect.element(panel.getByText('고른 글에 댓글')).toBeVisible();
  await panel.getByRole('textbox', { name: '댓글 입력' }).fill(text);
  await panel.getByRole('button', { name: '보내기' }).click();
  await expect.poll(() => store.threads.length).toBe(1);
  return panel;
}

const highlighted = () => document.querySelector(RANGE)?.textContent ?? null;

describe('개발 문서 댓글 (W11-07 I01)', () => {
  useViewport({ width: 1440, height: 900 });

  it('글을 골라 댓글을 달면 본문이 강조되고 패널에 카드, 답글 · 해결', async () => {
    const { screen, body } = await openDoc();
    const panel = await commentOnTarget(screen, body, '표 확인');
    expect(store.threads[0]).toMatchObject({
      target: { type: 'text' },
      targetLabel: `${TITLE} · 현재 상태`,
    });
    await expect.poll(highlighted).toBe(TARGET);
    const card = panel.getByRole('article', { name: CARD });
    await expect.element(card.getByText('표 확인')).toBeVisible();

    await card.getByRole('button', { name: '답글' }).click();
    await expect.element(panel.getByText(/^답글:/)).toBeVisible();
    await panel.getByRole('textbox', { name: '댓글 입력' }).fill('반영할게요');
    await panel.getByRole('button', { name: '보내기' }).click();
    await expect.poll(() => store.threads[0]?.messages.length).toBe(2);

    await card.getByRole('button', { name: '해결' }).click();
    await expect.element(card).not.toBeInTheDocument();
    await expect.poll(highlighted).toBeNull();
    await expect
      .element(panel.getByRole('button', { name: '해결된 댓글 1개 보기' }))
      .toBeVisible();
  });

  it('댓글 단 글을 지우면 카드 · 강조가 숨고 ⌘Z로 되살리면 다시 보이며, 되살린 글 위치를 다시 저장한다', async () => {
    const { screen, body } = await openDoc();
    const panel = await commentOnTarget(screen, body, '지울 글');
    const created = store.threads[0]?.target;
    const card = panel.getByRole('article', { name: CARD });
    await expect.element(card).toBeVisible();
    await new Promise((resolve) => setTimeout(resolve, UNDO_CAPTURE_MS));

    await selectTarget(body);
    await userEvent.keyboard('{Backspace}');
    await expect.element(card).not.toBeInTheDocument();
    await expect.poll(highlighted).toBeNull();
    expect(store.threads).toHaveLength(1);

    await userEvent.keyboard(EDITOR_UNDO_KEYS);
    await expect.element(card).toBeVisible();
    await expect.poll(highlighted).toBe(TARGET);
    await expect
      .poll(() => {
        const target = store.threads[0]?.target;
        return (
          target?.type === CommentTargetType.Text &&
          created?.type === CommentTargetType.Text &&
          target.position !== created.position
        );
      })
      .toBe(true);
    await expect.element(card).toBeVisible();
  });

  it('@멘션으로 보낸 대화는 받은함 멘션 항목을 누르면 그 문서의 댓글 탭에서 열린다', async () => {
    const { screen, body } = await openDoc();
    await screen.getByRole('tab', { name: '댓글' }).click();
    const panel = screen.getByRole('region', { name: '댓글' });
    await selectTarget(body);
    await expect.element(panel.getByText('고른 글에 댓글')).toBeVisible();
    await panel.getByRole('textbox', { name: '댓글 입력' }).click();
    await userEvent.keyboard('@하');
    await screen.getByRole('option', { name: /하늘/ }).click();
    await userEvent.keyboard('표 확인');
    await panel.getByRole('button', { name: '보내기' }).click();
    await expect
      .poll(() => store.threads[0]?.messages[0]?.body)
      .toBe(`${mentionToken('하늘', HANEUL.id)} 표 확인`);

    await screen.getByRole('tab', { name: '속성' }).click();
    inbox.threadId = store.threads[0]?.id ?? '';
    await screen.getByRole('button', { name: '나에게 온 요청' }).click();
    const popover = screen.getByRole('dialog', { name: '나에게 온 요청' });
    await popover.getByRole('button', { name: /개발 문서 댓글/ }).click();
    const card = screen
      .getByRole('region', { name: '댓글' })
      .getByRole('article', { name: CARD });
    await expect.element(card).toHaveAttribute('aria-current', 'true');
    await expect.poll(() => inbox.resolved).toBe(true);
  });

  it('고정 문서는 본문 자리만 바뀌고 오른쪽 패널에 `댓글` 탭이 없다(댓글은 W11-2)', async () => {
    docs.common = fakeCommonDocs();
    const { screen } = await renderAt(
      `${DOCS_PATH}/${docs.common[0]?.id ?? ''}`,
    );
    await expect
      .element(screen.getByRole('tabpanel', { name: '속성' }))
      .toBeVisible();
    await expect
      .element(screen.getByRole('tab', { name: '속성' }))
      .toBeVisible();
    await expect
      .element(screen.getByRole('tab', { name: '댓글' }))
      .not.toBeInTheDocument();
  });

  it('패널 탭은 속성 · 백링크 · 댓글 · 이력이고, PR 절은 속성 탭, 백링크는 백링크 탭에 있다(D4)', async () => {
    const { screen } = await openDoc();
    const tabs = screen
      .getByRole('tablist', { name: '문서 패널' })
      .getByRole('tab');
    expect(tabs.elements().map((tab) => tab.textContent)).toEqual([
      '속성',
      '백링크',
      '댓글',
      '이력',
    ]);
    const properties = screen.getByRole('tabpanel', { name: '속성' });
    await expect
      .element(properties.getByRole('heading', { name: 'PR · 이슈' }))
      .toBeVisible();
    await expect
      .element(properties.getByRole('heading', { name: '백링크' }))
      .not.toBeInTheDocument();
    await screen.getByRole('tab', { name: '백링크' }).click();
    await expect
      .element(
        screen
          .getByRole('tabpanel', { name: '백링크' })
          .getByRole('heading', { name: '백링크' }),
      )
      .toBeVisible();
  });

  it('댓글을 쓰다 다른 탭을 골랐다 돌아와도 입력이 남는다(W11 결정 8)', async () => {
    const { screen, body } = await openDoc();
    await screen.getByRole('tab', { name: '댓글' }).click();
    const panel = screen.getByRole('region', { name: '댓글' });
    await selectTarget(body);
    const input = panel.getByRole('textbox', { name: '댓글 입력' });
    await input.fill('쓰던 댓글');

    await screen.getByRole('tab', { name: '속성' }).click();
    await expect
      .element(screen.getByRole('tabpanel', { name: '속성' }))
      .toBeVisible();
    await screen.getByRole('tab', { name: '댓글' }).click();
    await expect.element(input).toHaveValue('쓰던 댓글');
  });
});
