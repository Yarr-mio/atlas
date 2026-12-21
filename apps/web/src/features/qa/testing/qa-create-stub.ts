import type { Member, Project, QaCase } from '@polaris/schema';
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
export const HANEUL: Member = {
  userId: '0193f6b0-0000-7000-8000-000000000001',
  name: '하늘',
  email: 'haneul@example.com',
  avatarUrl: null,
  role: 'member',
};

const TEAM = {
  id: '0193a000-0000-7000-8000-0000000000aa',
  slug: WS,
  name: TEAM_NAME,
  role: 'owner' as const,
};
const LIST_PATH = `/workspaces/${WS}/projects/${KEY}/qa-cases`;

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

function getReply(path: string, project: Project, items: QaCase[]): ApiReply {
  if (path === `/workspaces/${WS}/projects/${KEY}`) {
    return { body: project };
  }
  if (path === `/workspaces/${WS}`) {
    return { body: TEAM };
  }
  if (path === `/workspaces/${WS}/members`) {
    return { body: { items: [HANEUL] } };
  }
  if (path === LIST_PATH) {
    return { body: { items } };
  }
  return { status: 500, body: { detail: `없는 경로 ${path}` } };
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
