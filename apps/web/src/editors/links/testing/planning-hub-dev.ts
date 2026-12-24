import {
  devDocIdOf,
  devDocTarget,
  linkItems,
  selectLinks,
  selectScreenNodes,
  type TraceLinkInput,
  unlinkItems,
} from '@polaris/doc-model';
import {
  type ContractDoc,
  type DevDocStatus,
  type DevLinkDoc,
  type LinkTarget,
  type LinkTargetRef,
  PlanningKind,
} from '@polaris/schema';
import { type Locator, page } from 'vitest/browser';
import type * as Y from 'yjs';
import type { DevLinkAssignee } from '@/editors/links/dev/lib/dev-link-assignee';
import { DOC, FR_1, store } from '@/editors/links/testing/planning-hub';
import { HttpStatus } from '@/shared/api-client';
import {
  fakeBranch,
  fakeDoc,
  type FakeDevDocs,
  replyDevDocs,
} from '@/shared/testing/fake-dev-docs';
import {
  type ApiCall,
  type ApiReply,
  HttpMethod,
} from '@/shared/testing/stub-api';

const SERVER_ERROR = 500;
const DEV_LINKS = /\/dev-links\?documentId=(.+)$/;
const ASSIGNEE = /\/dev-links\/[^/]+\/items\/([^/]+)\/assignee$/;
const PLANNING_LINKS = /\/dev-docs\/([^/]+)\/planning-links$/;
const CONTRACTS = /\/link-targets\/contracts$/;
const MEMBERS = /^\/workspaces\/[^/]+\/members$/;

export const MEMBERS_FAKE = [
  { userId: '00000000-0000-4000-8000-0000000000e1', name: '민석' },
  { userId: '00000000-0000-4000-8000-0000000000e2', name: '지은' },
] as const;

/** 개발 연결을 답할 서버 상태. resetDevHub가 처음 값으로 */
export const devHub = {
  assignees: new Map<string, DevLinkAssignee>(),
  docs: { common: [], repositories: [], branches: [] } as FakeDevDocs,
  /** API 명세 · ERD와 그 엔드포인트 · 테이블(CD-8). 없는 프로젝트가 기본 */
  contracts: [] as ContractDoc[],
  /** 휴지통으로 간 개발 문서: id → 마지막 제목 */
  deleted: new Map<string, string>(),
  /** 담당 지정 · 기획 연결 쓰기를 거절할 problem. null이면 받아들인다 */
  rejection: null as ApiReply | null,
  /** 참이면 팀원 목록 · 기획 역연결 읽기를 실패시킨다 */
  readsFail: false,
  /** 참이면 엔드포인트 · 테이블 목록 읽기만 실패시킨다 */
  contractsFail: false,
};

export interface DevHubDocs {
  todo: string;
  inProgress: string;
  done: string;
  noStatus: string;
}

const TITLES: Record<keyof DevHubDocs, [string, DevDocStatus | null]> = {
  todo: ['저장 버튼 중복 입력 방지', 'todo'],
  inProgress: ['공고 저장 API 명세', 'in_progress'],
  done: ['저장 테이블 설계', 'done'],
  noStatus: ['저장 회의 메모', null],
};

/** 브랜치 폴더 하나에 상태가 서로 다른 문서 넷 */
export function resetDevHub(): DevHubDocs {
  const make = (key: keyof DevHubDocs) => {
    const [title, status] = TITLES[key];
    return { ...fakeDoc('plan', `2026-12-22-${key}`, { status }), title };
  };
  const docs = {
    todo: make('todo'),
    inProgress: make('inProgress'),
    done: make('done'),
    noStatus: make('noStatus'),
  };
  devHub.assignees = new Map();
  devHub.contracts = [];
  devHub.deleted = new Map();
  devHub.rejection = null;
  devHub.readsFail = false;
  devHub.contractsFail = false;
  assignHold = null;
  planningHold = null;
  devHub.docs = {
    common: [],
    repositories: [],
    branches: [fakeBranch('feat/save', { docs: Object.values(docs) })],
  };
  return {
    todo: docs.todo.id,
    inProgress: docs.inProgress.id,
    done: docs.done.id,
    noStatus: docs.noStatus.id,
  };
}

/**
 * 그 개발 문서를 휴지통으로 옮긴다: 트리에서 빠지고 투영본은 deleted로 답한다.
 * 영구 삭제 뒤 버전 복원으로 돌아온 연결처럼 이름이 없으면 lastTitle을 ''로
 */
export function trashDevDoc(devDocId: string, lastTitle?: string): void {
  for (const branch of devHub.docs.branches) {
    const doc = branch.docs.find(({ id }) => id === devDocId);
    if (doc) {
      devHub.deleted.set(devDocId, lastTitle ?? doc.title);
      branch.docs = branch.docs.filter((item) => item !== doc);
    }
  }
}

export const devLink = (source: string, devDocId: string): TraceLinkInput => ({
  source,
  ...devDocTarget(devDocId),
});

function devLinkDoc(devDocId: string): DevLinkDoc[] {
  const live = devHub.docs.branches
    .flatMap(({ docs }) => docs)
    .find(({ id }) => id === devDocId);
  if (live) {
    const { title, fileName, status } = live;
    return [{ devDocId, title, fileName, status, deleted: false }];
  }
  const title = devHub.deleted.get(devDocId);
  return title === undefined
    ? []
    : [{ devDocId, title, fileName: title, status: null, deleted: true }];
}

const devLinksIn = (doc: Y.Doc) =>
  selectLinks(doc).filter((link) => devDocIdOf(link) !== null);

function replyList(documentId: string): ApiReply {
  const kind = PlanningKind.options.find((item) => DOC[item] === documentId);
  const links = kind ? devLinksIn(store(kind)) : [];
  const keys = new Set([
    ...links.map(({ source }) => source),
    ...devHub.assignees.keys(),
  ]);
  return {
    body: {
      items: [...keys].map((itemKey) => ({
        itemKey,
        assignee: devHub.assignees.get(itemKey) ?? null,
        devDocs: links
          .filter(({ source }) => source === itemKey)
          .flatMap(({ targetItem }) => devLinkDoc(targetItem)),
      })),
    },
  };
}

/** 붙잡아 둔 쓰기: 풀릴 때까지 답하지 않고, 온 순서대로 rejections로 하나씩 거절한다 */
export interface Hold {
  readonly released: Promise<void>;
  readonly rejections: ApiReply[];
}
let assignHold: Hold | null = null;
let planningHold: Hold | null = null;

export function newHold(rejections: readonly ApiReply[]) {
  let release = () => undefined as void;
  const released = new Promise<void>((resolve) => {
    release = resolve;
  });
  return {
    hold: { released, rejections: [...rejections] },
    release: () => release(),
  };
}

/** 지금부터 담당 저장에 답하지 않는다(느린 응답 흉내). 돌려준 함수를 부르면 답한다 */
export function holdAssigns(rejections: readonly ApiReply[] = []): () => void {
  const { hold, release } = newHold(rejections);
  assignHold = hold;
  return release;
}

/** 지금부터 개발 문서 쪽 기획 연결 · 해제에 답하지 않는다. 돌려준 함수를 부르면 답한다 */
export function holdPlanningLinks(
  rejections: readonly ApiReply[] = [],
): () => void {
  const { hold, release } = newHold(rejections);
  planningHold = hold;
  return release;
}

/** 붙잡힌 동안 기다린 뒤, 거절할 차례면 그 problem */
async function rejectionOf(hold: Hold | null): Promise<ApiReply | null> {
  const rejection = hold?.rejections.shift() ?? devHub.rejection;
  await hold?.released;
  return rejection;
}

async function replyAssign(itemKey: string, body: unknown): Promise<ApiReply> {
  const rejection = await rejectionOf(assignHold);
  if (rejection) {
    return rejection;
  }
  const { userId } = body as { userId: string | null };
  const member = MEMBERS_FAKE.find((item) => item.userId === userId);
  if (member) {
    devHub.assignees.set(itemKey, { id: member.userId, name: member.name });
  } else {
    devHub.assignees.delete(itemKey);
  }
  return { status: HttpStatus.NoContent };
}

/** 이 개발 문서를 가리키는 FR-01 · 화면 */
function planningLinksOf(devDocId: string): LinkTarget[] {
  const pointing = (kind: PlanningKind) =>
    devLinksIn(store(kind))
      .filter(({ targetItem }) => targetItem === devDocId)
      .map(({ source }) => source);
  return [
    ...pointing('prd')
      .filter((source) => source === FR_1)
      .map((itemKey) => ({
        documentId: DOC.prd,
        itemKey,
        documentKind: 'prd' as const,
        kind: 'requirement' as const,
        code: 'FR-01',
        label: '공고 저장',
        deleted: false,
      })),
    ...pointing('screens').flatMap((itemKey) =>
      selectScreenNodes(store('screens'))
        .filter(({ id }) => id === itemKey)
        .map(({ name, screenId }) => ({
          documentId: DOC.screens,
          itemKey,
          documentKind: 'screens' as const,
          kind: 'screen' as const,
          code: screenId || null,
          label: name,
          deleted: false,
        })),
    ),
  ];
}

/** 서버처럼 기획 문서 Y.Doc에 넣고 뺀다 */
async function replyPlanningLinks(
  devDocId: string,
  call: ApiCall,
): Promise<ApiReply> {
  if (call.method === HttpMethod.Get) {
    return devHub.readsFail
      ? { status: SERVER_ERROR }
      : { body: { items: planningLinksOf(devDocId) } };
  }
  const rejection = await rejectionOf(planningHold);
  if (rejection) {
    return rejection;
  }
  const { documentId, itemKey } = call.body as LinkTargetRef;
  const kind = PlanningKind.options.find((item) => DOC[item] === documentId);
  if (kind) {
    const write = call.method === HttpMethod.Post ? linkItems : unlinkItems;
    write(store(kind), devLink(itemKey, devDocId));
  }
  return { status: HttpStatus.NoContent };
}

function replyMembers(): ApiReply {
  if (devHub.readsFail) {
    return { status: SERVER_ERROR };
  }
  return {
    body: {
      items: MEMBERS_FAKE.map(({ userId, name }, index) => ({
        userId,
        name,
        email: `member${index}@example.com`,
        avatarUrl: null,
        role: index === 0 ? 'owner' : 'member',
      })),
    },
  };
}

/** 개발 담당 · 개발 문서 · 엔드포인트 · 테이블 · 팀원 · 기획 역연결 호출에 답한다(W12-01 계약). 다른 호출은 undefined */
export function replyDevHub(
  call: ApiCall,
): ApiReply | Promise<ApiReply> | undefined {
  const documentId = DEV_LINKS.exec(call.path)?.[1];
  if (documentId !== undefined) {
    return replyList(documentId);
  }
  if (CONTRACTS.test(call.path)) {
    return devHub.contractsFail
      ? { status: SERVER_ERROR }
      : { body: { docs: devHub.contracts } };
  }
  const itemKey = ASSIGNEE.exec(call.path)?.[1];
  if (itemKey !== undefined) {
    return replyAssign(itemKey, call.body);
  }
  const devDocId = PLANNING_LINKS.exec(call.path)?.[1];
  if (devDocId !== undefined) {
    return replyPlanningLinks(devDocId, call);
  }
  return MEMBERS.test(call.path)
    ? replyMembers()
    : replyDevDocs(devHub.docs, call);
}

/** 그 줄의 `변경`으로 담당을 고른다(name이 '담당 해제'면 푼다) */
export async function assignTo(
  scope: Locator,
  label: string,
  name: string,
): Promise<void> {
  await scope.getByRole('button', { name: `${label} 변경` }).click();
  await page.getByRole('option', { name: new RegExp(name) }).click();
}
