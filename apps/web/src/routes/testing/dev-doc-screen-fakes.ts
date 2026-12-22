import type { TrashItem } from '@polaris/schema';
import { expect } from 'vitest';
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
import { OWNER_SHELL, renderAt } from '@/routes/testing/render-route';

export const DOCS_PATH = '/w/polaris/p/ATLAS/docs';
export const TRASH_PATH = '/workspaces/polaris/projects/ATLAS/trash';
export const MENU = '문서 메뉴';
const CREATED = 201;
const FILE_NAME = '2026-12-22-채팅-api-분석';

/** 문서 화면 가짜 API의 상태. 테스트마다 resetDevDocScreen으로 처음 값 */
export const fake = {
  docs: { repositories: [], common: [], branches: [] } as FakeDevDocs,
  /** 이름 바꾸기 응답의 linksRewritten 차례(앞에서부터 하나씩, 없으면 true) */
  linkResults: [] as boolean[],
  /** 문서 머리의 linksPending. 이름 바꾸기 응답이 바꾼다 */
  linksPending: false,
  /** 문서 머리 응답을 이 상태로(남이 휴지통으로 옮김 404 · 서버 오류 500). null이면 정상 */
  headStatus: null as number | null,
  /** 되살리기 응답 상태 */
  restoreStatus: HttpStatus.NoContent as number,
};

export function oneDoc(repositories: number): FakeDevDocs {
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
        docs: [fakeDoc('design', FILE_NAME)],
      }),
    ],
  };
}

export function resetDevDocScreen(): void {
  fake.docs = oneDoc(1);
  fake.linkResults = [];
  fake.linksPending = false;
  fake.headStatus = null;
  fake.restoreStatus = HttpStatus.NoContent;
}

const firstDoc = () => fake.docs.branches[0]?.docs[0];

function trashItem(targetId: string): TrashItem {
  const now = new Date().toISOString();
  return {
    id: '00000000-0000-4000-8000-0000000000d1',
    kind: 'dev_document',
    targetId,
    label: FILE_NAME,
    deletedByName: '민석',
    deletedAt: now,
    purgeAt: now,
  };
}

/** 이름 바꾸기(W13-fix1 응답 모양): 문서 머리 + linksRewritten */
function replyRename(call: ApiCall) {
  const doc = firstDoc();
  const renamesDoc =
    call.method === HttpMethod.Patch &&
    doc !== undefined &&
    call.path.endsWith(`/dev-docs/${doc.id}`);
  if (!renamesDoc) {
    return undefined;
  }
  const head = replyDevDocs(fake.docs, {
    ...call,
    method: HttpMethod.Get,
  })?.body;
  const linksRewritten = fake.linkResults.shift() ?? true;
  fake.linksPending = !linksRewritten;
  return {
    body: {
      ...(typeof head === 'object' ? head : {}),
      linksPending: fake.linksPending,
      linksRewritten,
    },
  };
}

/** 휴지통 옮기기 · 되살리기 */
function replyTrash(call: ApiCall) {
  if (call.path === TRASH_PATH && call.method === HttpMethod.Post) {
    return { status: CREATED, body: trashItem(firstDoc()?.id ?? '') };
  }
  const restores =
    call.path.startsWith(`${TRASH_PATH}/`) && call.path.endsWith('/restore');
  return restores ? { status: fake.restoreStatus, body: {} } : undefined;
}

/** 문서 머리를 headStatus · linksPending으로 답한다 */
function replyHead(call: ApiCall) {
  const doc = firstDoc();
  const readsHead =
    call.method === HttpMethod.Get &&
    doc !== undefined &&
    call.path.endsWith(`/dev-docs/${doc.id}`);
  if (!readsHead) {
    return undefined;
  }
  if (fake.headStatus !== null) {
    return {
      status: fake.headStatus,
      body: { code: 'request.not_found' },
    };
  }
  const reply = replyDevDocs(fake.docs, call);
  const head = reply?.body;
  return typeof head === 'object'
    ? { ...reply, body: { ...head, linksPending: fake.linksPending } }
    : reply;
}

/** 셸 · 문서 머리 · 이름 바꾸기 · 휴지통 · 개발 문서 · 프로젝트 가짜 API. 부른 요청 목록을 돌려준다 */
export function stubDevDocScreen() {
  const projects = readProjects(fakeProjects());
  return stubApi(
    (call) =>
      replyShell(OWNER_SHELL, call) ??
      replyHead(call) ??
      replyRename(call) ??
      replyTrash(call) ??
      replyDevDocs(fake.docs, call) ??
      projects(call),
  );
}

/** 상단 바 경로 칸(D2): 앞의 `/`를 뺀 글 */
export function topBarCrumbs(): string[] {
  const nav = document.querySelector('nav[aria-label="경로"]');
  return [...(nav?.querySelectorAll('li') ?? [])].map((item) =>
    (item.textContent ?? '').replace(/^\//, '').trim(),
  );
}

export async function openDevDoc(id = firstDoc()?.id ?? '') {
  const rendered = await renderAt(`${DOCS_PATH}/${id}`);
  await expect
    .element(rendered.screen.getByRole('heading', { level: 1 }))
    .toBeVisible();
  return rendered;
}
