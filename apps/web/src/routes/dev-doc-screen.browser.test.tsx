import type { TrashItem } from '@polaris/schema';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HttpStatus } from '@/shared/api-client';
import {
  fakeBranch,
  fakeCommonDocs,
  fakeDoc,
  type FakeDevDocs,
  fakeRepository,
  replyDevDocs,
} from '@/shared/testing/fake-dev-docs';
import { fakeProjects, readProjects } from '@/shared/testing/fake-projects';
import { replyShell } from '@/shared/testing/fake-shell';
import { type ApiCall, HttpMethod, stubApi } from '@/shared/testing/stub-api';
import { useViewport } from '@/shared/testing/viewport';
import { OWNER_SHELL, renderAt } from '@/routes/testing/render-route';

/** 함께 보는 팀원 한 명(awareness `user`) */
const TEAMMATE = vi.hoisted(() => ({
  id: '00000000-0000-4000-8000-0000000000c1',
  name: '지은',
}));

/** 개발 문서 본문 연결을 흉내 낸다: 본문 한 줄과 함께 보는 팀원 한 명 */
vi.mock('@hocuspocus/provider', async (importOriginal) => {
  const original =
    await importOriginal<typeof import('@hocuspocus/provider')>();
  const model = await import('@polaris/doc-model');
  const { Awareness } = await import('y-protocols/awareness');
  const schema = await import('@polaris/schema');
  const TEAMMATE_CLIENT = 9_999;
  class FakeProvider {
    readonly awareness: InstanceType<typeof Awareness>;

    constructor(options: {
      document: import('yjs').Doc;
      onSynced: (data: { state: boolean }) => void;
      onStatus: (data: { status: string }) => void;
    }) {
      this.awareness = new Awareness(options.document);
      this.awareness.states.set(TEAMMATE_CLIENT, {
        user: { ...TEAMMATE, color: schema.PresenceColor.enum.green },
      });
      queueMicrotask(() => {
        model.markdownTextOf(options.document).insert(0, '## 결정\n본문');
        options.onStatus({ status: original.WebSocketStatus.Connected });
        options.onSynced({ state: true });
      });
    }

    destroy(): void {
      this.awareness.destroy();
    }
  }
  return { ...original, HocuspocusProvider: FakeProvider };
});

const DOCS_PATH = '/w/polaris/p/ATLAS/docs';
const TRASH_PATH = '/workspaces/polaris/projects/ATLAS/trash';
const MENU = '문서 메뉴';
const CREATED = 201;

let docs: FakeDevDocs;
/** 이름 바꾸기 응답의 linksRewritten 차례(앞에서부터 하나씩) */
let linkResults: boolean[];

function trashItem(targetId: string): TrashItem {
  const now = new Date().toISOString();
  return {
    id: '00000000-0000-4000-8000-0000000000d1',
    kind: 'dev_document',
    targetId,
    label: '2026-12-22-채팅-api-분석',
    deletedByName: '민석',
    deletedAt: now,
    purgeAt: now,
  };
}

/** 이름 바꾸기(W13-fix1 응답 모양): 문서 머리 + linksRewritten */
function replyRename(call: ApiCall) {
  const doc = docs.branches[0]?.docs[0];
  const renamesDoc =
    call.method === HttpMethod.Patch &&
    doc !== undefined &&
    call.path.endsWith(`/dev-docs/${doc.id}`);
  if (!renamesDoc) {
    return undefined;
  }
  const head = replyDevDocs(docs, { ...call, method: HttpMethod.Get })?.body;
  return {
    body: {
      ...(typeof head === 'object' ? head : {}),
      linksRewritten: linkResults.shift() ?? true,
    },
  };
}

/** 휴지통 옮기기 · 되살리기 */
function replyTrash(call: ApiCall) {
  if (call.path === TRASH_PATH && call.method === HttpMethod.Post) {
    return {
      status: CREATED,
      body: trashItem(docs.branches[0]?.docs[0]?.id ?? ''),
    };
  }
  return call.path.startsWith(`${TRASH_PATH}/`) &&
    call.path.endsWith('/restore')
    ? { status: HttpStatus.NoContent }
    : undefined;
}

function stubAll() {
  const projects = readProjects(fakeProjects());
  return stubApi(
    (call) =>
      replyShell(OWNER_SHELL, call) ??
      replyRename(call) ??
      replyTrash(call) ??
      replyDevDocs(docs, call) ??
      projects(call),
  );
}

function oneDoc(repositories: number): FakeDevDocs {
  const repos = [
    fakeRepository('BE', 'org/atlas-api'),
    fakeRepository('FE', 'org/atlas-web'),
  ].slice(0, repositories);
  return {
    repositories: repos,
    common: fakeCommonDocs(),
    branches: [
      fakeBranch('feat/21-chat-api', {
        repository: repos[0] ?? null,
        docs: [fakeDoc('design', '2026-12-22-채팅-api-분석')],
      }),
    ],
  };
}

/** 상단 바 경로 칸(D2): 앞의 `/`를 뺀 글 */
function topBarCrumbs(): string[] {
  const nav = document.querySelector('nav[aria-label="경로"]');
  return [...(nav?.querySelectorAll('li') ?? [])].map((item) =>
    (item.textContent ?? '').replace(/^\//, '').trim(),
  );
}

async function openDoc(id = docs.branches[0]?.docs[0]?.id ?? '') {
  const rendered = await renderAt(`${DOCS_PATH}/${id}`);
  await expect
    .element(rendered.screen.getByRole('heading', { level: 1 }))
    .toBeVisible();
  return rendered;
}

beforeEach(() => {
  linkResults = [];
});

describe('개발 문서 화면 머리 · 경로 · 접속자 (W13-fix2 D1 · D2 · D5)', () => {
  useViewport({ width: 1440, height: 900 });

  it('상단 바 경로: 레포 1개면 별칭 없이, 2개면 별칭부터, 공통 문서는 `공통 문서`', async () => {
    docs = oneDoc(1);
    stubAll();
    const first = await openDoc();
    await expect
      .poll(topBarCrumbs)
      .toEqual(['개발 문서', 'feat-21-chat-api', 'Design']);
    await first.screen.unmount();

    docs = oneDoc(2);
    stubAll();
    const second = await openDoc();
    await expect
      .poll(topBarCrumbs)
      .toEqual(['개발 문서', 'BE', 'feat-21-chat-api', 'Design']);
    await second.screen.unmount();

    await openDoc(docs.common[0]?.id);
    await expect.poll(topBarCrumbs).toEqual(['개발 문서', '공통 문서']);
  });

  it('제목 아래 사람용 · AI용 밑줄 탭, 상단 바에 함께 보는 팀원 아바타', async () => {
    docs = oneDoc(1);
    stubAll();
    const { screen } = await openDoc();
    await expect
      .element(screen.getByRole('tab', { name: '사람용' }))
      .toHaveAttribute('aria-selected', 'true');
    await expect
      .element(screen.getByRole('button', { name: '함께 보는 팀원 1' }))
      .toBeVisible();
  });

  it('고정 문서는 `⋯` 메뉴가 없다(이름 바꾸기 · 휴지통 · 내보내기 없음)', async () => {
    docs = oneDoc(1);
    stubAll();
    const { screen } = await openDoc(docs.common[0]?.id);
    await expect
      .element(screen.getByRole('button', { name: MENU }))
      .not.toBeInTheDocument();
  });
});

describe('`⋯` 메뉴 이름 바꾸기 · 휴지통 (W11 결정 3 · 4)', () => {
  useViewport({ width: 1440, height: 900 });

  it('이름 바꾸기: 새 이름으로 바꾸면 창이 닫힌다', async () => {
    docs = oneDoc(1);
    const calls = stubAll();
    const { screen } = await openDoc();
    await screen.getByRole('button', { name: MENU }).click();
    await screen.getByRole('menuitem', { name: '이름 바꾸기' }).click();
    const dialog = screen.getByRole('dialog', { name: '이름 바꾸기' });
    await dialog
      .getByRole('textbox', { name: '새 이름' })
      .fill('채팅 API 설계');
    await dialog.getByRole('button', { name: '바꾸기' }).click();
    await expect.element(dialog).not.toBeInTheDocument();
    expect(
      calls
        .filter(({ method }) => method === HttpMethod.Patch)
        .map(({ body }) => body),
    ).toEqual([{ title: '채팅 API 설계' }]);
  });

  it('링크 일부를 고치지 못하면 안내 · `다시 시도`로 같은 이름을 다시 보낸다', async () => {
    docs = oneDoc(1);
    linkResults = [false, true];
    const calls = stubAll();
    const { screen } = await openDoc();
    await screen.getByRole('button', { name: MENU }).click();
    await screen.getByRole('menuitem', { name: '이름 바꾸기' }).click();
    const dialog = screen.getByRole('dialog', { name: '이름 바꾸기' });
    await dialog.getByRole('textbox', { name: '새 이름' }).fill('새 이름');
    await dialog.getByRole('button', { name: '바꾸기' }).click();
    await expect
      .element(
        dialog.getByText('링크 일부를 고치지 못했습니다', { exact: false }),
      )
      .toBeVisible();

    await dialog.getByRole('button', { name: '다시 시도' }).click();
    await expect.element(dialog).not.toBeInTheDocument();
    expect(
      calls
        .filter(({ method }) => method === HttpMethod.Patch)
        .map(({ body }) => body),
    ).toEqual([{ title: '새 이름' }, { title: '새 이름' }]);
  });

  it('휴지통으로 옮기면 개발 문서 첫 화면으로 가고 `되돌리기` 토스트로 되살린다', async () => {
    docs = oneDoc(1);
    const calls = stubAll();
    const { screen, router } = await openDoc();
    const docId = docs.branches[0]?.docs[0]?.id;
    await screen.getByRole('button', { name: MENU }).click();
    await screen.getByRole('menuitem', { name: '휴지통으로 옮기기' }).click();
    const dialog = screen.getByRole('dialog', { name: '휴지통으로 옮길까요?' });
    await dialog.getByRole('button', { name: '휴지통으로 옮기기' }).click();

    await expect.poll(() => router.state.location.pathname).toBe(DOCS_PATH);
    expect(
      calls.find(
        ({ path, method }) => path === TRASH_PATH && method === HttpMethod.Post,
      )?.body,
    ).toEqual({ kind: 'dev_document', targetId: docId });
    await expect
      .element(screen.getByText('문서를 휴지통으로 옮겼습니다'))
      .toBeVisible();
    await screen.getByRole('button', { name: '되돌리기' }).click();
    await expect
      .poll(() => calls.some(({ path }) => path.endsWith('/restore')))
      .toBe(true);
  });
});
