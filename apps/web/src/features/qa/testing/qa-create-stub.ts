import type { LinkTarget, Member, Project, QaCase } from '@polaris/schema';
import { fakeProjects } from '@/shared/testing/fake-projects';
import {
  HttpMethod,
  stubApi,
  type ApiCall,
  type ApiReply,
} from '@/shared/testing/stub-api';

export const WS = 'polaris';
export const KEY = 'ATLAS';
export const TEAM_NAME = 'Polaris 팀';
export const ASSIGNEE_ERROR = '담당자는 같은 팀 멤버여야 합니다.';
export const BRANCH_ID = '0193f6b0-0000-7000-8000-0000000000c1';
export const LOGIN_TARGET: LinkTarget = {
  documentId: '0193f6b0-0000-7000-8000-0000000000d1',
  itemKey: '0193f6b0-0000-7000-8000-0000000000d2',
  documentKind: 'prd',
  kind: 'requirement',
  label: '로그인',
  code: 'FR-01',
  deleted: false,
};
export const HANEUL: Member = {
  userId: '0193f6b0-0000-7000-8000-000000000001',
  name: '하늘',
  email: 'haneul@example.com',
  avatarUrl: null,
  role: 'member',
};
export const SEOYEON: Member = {
  userId: '0193f6b0-0000-7000-8000-000000000002',
  name: '서연',
  email: 'seoyeon@example.com',
  avatarUrl: null,
  role: 'admin',
};

const TEAM = {
  id: '0193a000-0000-7000-8000-0000000000aa',
  slug: WS,
  name: TEAM_NAME,
  role: 'owner' as const,
};
const PROJECT_PATH = `/workspaces/${WS}/projects/${KEY}`;
const LIST_PATH = `${PROJECT_PATH}/qa-cases`;
const TREE = {
  common: [],
  repositories: [],
  branches: [
    {
      id: BRANCH_ID,
      name: 'feat/login',
      slug: 'feat-login',
      status: 'active',
      repository: null,
      assignees: [{ userId: SEOYEON.userId, name: SEOYEON.name }],
      createdAt: '2026-12-10T00:00:00.000Z',
      docs: [],
    },
  ],
};

function atlasProject(): Project {
  const found = fakeProjects()
    .get(WS)
    ?.find((item) => item.key === KEY);
  if (!found) {
    throw new Error('ATLAS 프로젝트가 없다');
  }
  return found;
}

function createdCase(name: string, refs: string[] = []): QaCase {
  return {
    id: crypto.randomUUID(),
    seq: 1,
    key: 'QA-1',
    name,
    scale: 'full',
    status: 'preparing',
    dueOn: null,
    build: null,
    refs,
    targets: [],
    assignees: [{ userId: HANEUL.userId, name: HANEUL.name }],
    createdBy: { userId: HANEUL.userId, name: HANEUL.name },
    createdAt: '2026-12-21T00:00:00.000Z',
    updatedAt: '2026-12-21T00:00:00.000Z',
  };
}

export interface CreateStub {
  items?: QaCase[];
  createStatus?: number;
  createDetail?: string;
  delayCreate?: boolean;
}

function sourceReply(path: string): ApiReply | undefined {
  if (path === `${PROJECT_PATH}/dev-docs/tree`) {
    return { body: TREE };
  }
  if (path.startsWith(`${PROJECT_PATH}/link-targets`)) {
    return { body: { items: [LOGIN_TARGET] } };
  }
  if (path.startsWith(`${PROJECT_PATH}/issues?`)) {
    return { body: { items: [], nextCursor: null } };
  }
  if (path.includes('/issues/') && path.endsWith('/links')) {
    return { body: { items: [] } };
  }
  if (path.includes('/dev-docs/') && path.endsWith('/issues')) {
    return { body: { items: [] } };
  }
  if (path.endsWith('/tc-workbook')) {
    return {
      status: 404,
      body: { detail: 'TC 통합 문서를 찾을 수 없습니다.' },
    };
  }
  return undefined;
}

function getReply(path: string, project: Project, items: QaCase[]): ApiReply {
  if (path === PROJECT_PATH) {
    return { body: project };
  }
  if (path === `/workspaces/${WS}`) {
    return { body: TEAM };
  }
  if (path === `/workspaces/${WS}/members`) {
    return { body: { items: [HANEUL, SEOYEON] } };
  }
  if (path === LIST_PATH) {
    return {
      body: { items: items.map((item) => ({ ...item, openBugCount: 0 })) },
    };
  }
  return (
    sourceReply(path) ?? {
      status: 500,
      body: { detail: `없는 경로 ${path}` },
    }
  );
}

function postReply(
  stub: CreateStub,
  items: QaCase[],
  call: ApiCall,
  hold: (release: (reply: ApiReply) => void) => void,
): ApiReply | Promise<ApiReply> {
  if (stub.createStatus !== undefined) {
    return {
      status: stub.createStatus,
      body: {
        code: 'qa.assignee_not_member',
        detail: stub.createDetail ?? ASSIGNEE_ERROR,
      },
    };
  }
  const body = call.body as { name: string; refs?: string[] };
  const created = createdCase(body.name, body.refs ?? []);
  if (stub.delayCreate) {
    return new Promise((resolve) => {
      hold((reply) => {
        items.unshift(created);
        resolve(reply);
      });
    });
  }
  items.unshift(created);
  return { body: created };
}

/** 만들기 화면 테스트용 GET · POST 스텁 */
export function stubCreate(stub: CreateStub = {}) {
  const project = atlasProject();
  const items = [...(stub.items ?? [])];
  let release: ((reply: ApiReply) => void) | undefined;
  const calls = stubApi((call: ApiCall): ApiReply | Promise<ApiReply> => {
    if (call.method === HttpMethod.Get) {
      return getReply(call.path, project, items);
    }
    if (call.method === HttpMethod.Post && call.path === LIST_PATH) {
      return postReply(stub, items, call, (next) => {
        release = next;
      });
    }
    return { status: 500, body: { detail: `없는 경로 ${call.path}` } };
  });
  return {
    calls,
    finishCreate: () => {
      release?.({ body: createdCase('로그인 흐름') });
    },
  };
}
