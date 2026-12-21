import { type InboxItem, mentionToken } from '@polaris/schema';
import { HttpStatus } from '@/shared/api-client';
import type { ApiCall, ApiReply } from '@/shared/testing/stub-api';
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
const PRD_ROUTE = {
  to: '/w/$ws/p/$projectKey/planning/$kind',
  params: { ws: 'polaris', projectKey: 'ATLAS', kind: 'prd' },
} as const;
const OVERVIEW = '1. 개요 본문';
const INSET = 4;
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
/** 받은함: 이 대화를 가리키는 멘션 항목 하나(해결되면 비운다) */
const inbox = { threadId: '', resolved: false };
const INBOX = '/workspaces/polaris/inbox';

function replyInbox(call: ApiCall): ApiReply | undefined {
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

function mentionItem(): InboxItem {
  return {
    id: '00000000-0000-4000-8000-0000000000b1',
    kind: 'mention',
    actor: { id: MINSEOK.id, name: MINSEOK.name },
    target: {
      type: 'comment',
      projectKey: 'ATLAS',
      documentId: store.threads[0]?.documentId ?? '',
      documentKind: 'prd',
      threadId: inbox.threadId,
      targetLabel: null,
      excerpt: '@하늘 확인',
    },
    createdAt: new Date().toISOString(),
    resolvedAt: null,
  };
}

/** 문서 영역 옆에 창이 들어가는 데스크톱 화면(C16 1280×800) */
const DESKTOP = { width: 1280, height: 800 };

beforeEach(() => {
  store = fakeComments(MINSEOK, [MINSEOK, HANEUL]);
  const projects = readProjects(fakeProjects());
  inbox.threadId = '';
  inbox.resolved = false;
  stubShellApi(
    OWNER_SHELL,
    (call) => replyComments(store, call) ?? replyInbox(call) ?? projects(call),
  );
});

async function openPrd(path = PRD) {
  const rendered = await renderAt(path);
  const body = rendered.screen.getByRole('textbox', { name: OVERVIEW });
  await expect.element(body).toBeVisible();
  return { ...rendered, body };
}

type Screen = Awaited<ReturnType<typeof openPrd>>['screen'];

/** 개요 본문 블록에 댓글을 단다: 아이콘 → 창 → 입력 → 보내기 */
async function commentOnOverview(screen: Screen, text: string) {
  await userEvent.hover(screen.getByRole('textbox', { name: OVERVIEW }));
  await screen.getByRole('button', { name: '댓글 달기' }).click();
  const panel = screen.getByRole('dialog', { name: '블록 댓글' });
  await panel.getByRole('textbox', { name: '댓글 입력' }).fill(text);
  await panel.getByRole('button', { name: '보내기' }).click();
  return panel;
}

describe('PRD 블록 댓글 (CM-1 · CM-3 · CM-4)', () => {
  useViewport(DESKTOP);

  it('@멘션 후보를 Enter로 고르면 멘션 표기로 보내고 블록 여백에 미해결 개수 버튼이 생긴다', async () => {
    const { screen } = await openPrd();
    await userEvent.hover(screen.getByRole('textbox', { name: OVERVIEW }));
    await screen.getByRole('button', { name: '댓글 달기' }).click();
    const panel = screen.getByRole('dialog', { name: '블록 댓글' });
    const input = panel.getByRole('textbox', { name: '댓글 입력' });
    await input.click();
    await userEvent.keyboard('@하');
    const list = screen.getByRole('listbox', { name: '멘션할 팀원' });
    await expect
      .element(list.getByRole('option', { name: /하늘/ }))
      .toBeVisible();
    await expect
      .element(list.getByRole('option', { name: /민석/ }))
      .not.toBeInTheDocument();
    await userEvent.keyboard('{Enter}확인 부탁');
    await expect.element(input).toHaveValue('@하늘 확인 부탁');
    await panel.getByRole('button', { name: '보내기' }).click();

    await expect
      .poll(() => store.threads[0]?.messages[0]?.body)
      .toBe(`${mentionToken('하늘', HANEUL.id)} 확인 부탁`);
    await expect
      .element(screen.getByRole('button', { name: '댓글 1개' }))
      .toBeVisible();
    await expect.element(panel.getByText('@하늘')).toBeVisible();
  });

  it('해결하면 개수 버튼이 사라지고 `해결된 댓글 1개 보기`에 나온다. 다시 열면 돌아온다(AC-PE-24)', async () => {
    const { screen } = await openPrd();
    const panel = await commentOnOverview(screen, '범위 확인');
    const count = screen.getByRole('button', { name: '댓글 1개' });
    await expect.element(count).toBeVisible();

    await panel.getByRole('button', { name: '해결' }).click();
    await expect.element(count).not.toBeInTheDocument();
    await expect
      .element(panel.getByRole('heading', { name: '1. 개요 블록 댓글 · 0' }))
      .toBeVisible();
    await panel.getByRole('button', { name: '해결된 댓글 1개 보기' }).click();
    await expect.element(panel.getByText('범위 확인')).toBeVisible();

    await panel.getByRole('button', { name: '다시 열기' }).click();
    await expect.element(count).toBeVisible();
    await expect
      .element(panel.getByRole('heading', { name: '1. 개요 블록 댓글 · 1' }))
      .toBeVisible();
  });

  it('창을 열면 문서 영역만 가림막이 덮고, 가림막을 누르면 닫힌다(CM-4a)', async () => {
    const { screen } = await openPrd();
    await commentOnOverview(screen, '가림막');
    const dim = screen.getByTestId('comment-focus-dim');
    await expect.element(dim).toBeVisible();
    /** 그 요소 왼쪽 위 안쪽(창과 겹치지 않는 자리)을 누르면 맨 위에 있는 요소 */
    const topAt = (element: Element) => {
      const box = element.getBoundingClientRect();
      return document.elementFromPoint(box.left + INSET, box.top + INSET);
    };
    const covered = (element: Element) => topAt(element) === dim.element();
    const header = screen.getByRole('heading', { level: 1, name: 'PRD' });
    const sidebar = screen.getByRole('navigation', { name: '영역 목록' });
    const topBar = screen.getByRole('button', { name: '나에게 온 요청' });
    const otherSection = screen.getByRole('heading', { name: '2. 문제 정의' });
    otherSection.element().scrollIntoView({ block: 'center' });
    expect(covered(otherSection.element())).toBe(true);
    for (const visible of [header, sidebar, topBar]) {
      expect(covered(visible.element())).toBe(false);
    }
    const panel = screen.getByRole('dialog', { name: '블록 댓글' });
    panel.element().scrollIntoView({ block: 'center' });
    expect(panel.element().contains(topAt(panel.element()))).toBe(true);

    dim.element().dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await expect.element(dim).not.toBeInTheDocument();
    await expect
      .element(screen.getByRole('dialog', { name: '블록 댓글' }))
      .not.toBeInTheDocument();
  });
});

describe('지운 블록의 댓글 (CM-7, W10 결정 3)', () => {
  useViewport(DESKTOP);

  it('블록을 지우면 그 대화가 여백 개수에서 사라지고 다음 블록에 붙지 않는다. ⌘Z로 되살리면 다시 보인다', async () => {
    const { screen, body } = await openPrd();
    await body.click();
    await userEvent.keyboard('첫 문단{Enter}둘째 문단');
    await userEvent.hover(body.getByText('둘째 문단'));
    await screen.getByRole('button', { name: '댓글 달기' }).click();
    const panel = screen.getByRole('dialog', { name: '블록 댓글' });
    await panel.getByRole('textbox', { name: '댓글 입력' }).fill('둘째 확인');
    await panel.getByRole('button', { name: '보내기' }).click();
    await expect.poll(() => store.threads[0]?.targetLabel).toBe('1. 개요');
    await panel.getByRole('button', { name: '닫기' }).click();
    const count = screen.getByRole('button', { name: '댓글 1개' });
    await expect.element(count).toBeVisible();

    await new Promise((resolve) => setTimeout(resolve, UNDO_CAPTURE_MS));
    await userEvent.hover(body.getByText('둘째 문단'));
    await screen.getByRole('button', { name: '블록 손잡이' }).click();
    await screen
      .getByRole('menu', { name: '블록 편집' })
      .getByRole('menuitem', { name: '삭제' })
      .click();
    await expect.element(body.getByText('둘째 문단')).not.toBeInTheDocument();
    await expect.element(count).not.toBeInTheDocument();
    expect(store.threads).toHaveLength(1);

    await userEvent.keyboard(EDITOR_UNDO_KEYS);
    await expect.element(body.getByText('둘째 문단')).toBeVisible();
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
});

describe('요구사항 행 댓글 (CM-1 표 행)', () => {
  useViewport(DESKTOP);

  it('행의 댓글 아이콘으로 그 행에 대화를 달고, 행에 미해결 개수 버튼이 남는다', async () => {
    const { screen } = await openPrd();
    await screen.getByRole('button', { name: '요구사항 추가' }).click();
    const row = screen.getByRole('row').filter({ hasText: 'FR-01' });
    await row.getByRole('button', { name: '댓글 달기' }).click();
    const panel = screen.getByRole('dialog', { name: '블록 댓글' });
    await panel.getByRole('textbox', { name: '댓글 입력' }).fill('FR-01 범위');
    await panel.getByRole('button', { name: '보내기' }).click();

    await expect.poll(() => store.threads[0]?.target.type).toBe('row');
    expect(store.threads[0]?.targetLabel).toBe('FR-01');
    await expect
      .element(row.getByRole('button', { name: '댓글 1개' }))
      .toBeVisible();
    await expect.element(screen.getByTestId('comment-focus-dim')).toBeVisible();
    await panel.getByRole('button', { name: '닫기' }).click();
    await expect.element(panel).not.toBeInTheDocument();
  });
});

describe('댓글 링크 (CM-6)', () => {
  useViewport(DESKTOP);

  it('?thread=로 열면 그 대화의 창이 뜨고 주소에서 빠진다. 없는 대화면 안내', async () => {
    const { screen, router } = await openPrd();
    const panel = await commentOnOverview(screen, '링크 대화');
    await panel.getByRole('button', { name: '닫기' }).click();
    await expect.element(panel).not.toBeInTheDocument();
    const threadId = store.threads[0]?.id ?? '';

    await router.navigate({ ...PRD_ROUTE, search: { thread: threadId } });
    await expect
      .element(
        screen
          .getByRole('dialog', { name: '블록 댓글' })
          .getByText('링크 대화'),
      )
      .toBeVisible();
    expect(router.state.location.search).toEqual({});

    await screen.getByRole('button', { name: '닫기' }).click();
    await router.navigate({
      ...PRD_ROUTE,
      search: { thread: crypto.randomUUID() },
    });
    await expect
      .element(screen.getByText('링크의 댓글을 찾을 수 없습니다'))
      .toBeVisible();
  });
});

describe('받은함 멘션 → 댓글 창 (AC-PE-23 · 알림 노트 2절)', () => {
  useViewport(DESKTOP);

  it('멘션 항목을 누르면 해결되고 그 블록의 댓글 창이 열린다', async () => {
    const { screen } = await openPrd();
    const panel = await commentOnOverview(screen, '멘션 대화');
    await panel.getByRole('button', { name: '닫기' }).click();
    inbox.threadId = store.threads[0]?.id ?? '';
    await screen.getByRole('button', { name: '나에게 온 요청' }).click();

    const popover = screen.getByRole('dialog', { name: '나에게 온 요청' });
    await popover.getByRole('button', { name: /PRD 댓글/ }).click();
    await expect
      .element(
        screen
          .getByRole('dialog', { name: '블록 댓글' })
          .getByText('멘션 대화'),
      )
      .toBeVisible();
    await expect.poll(() => inbox.resolved).toBe(true);
  });
});
