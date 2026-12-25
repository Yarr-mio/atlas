import { defaultQaTcContent } from '@polaris/doc-model';
import type { Member, QaCase, QaCaseListItem } from '@polaris/schema';
import { fakeProjects } from '@/shared/testing/fake-projects';
import {
  HttpMethod,
  stubApi,
  type ApiCall,
  type ApiReply,
} from '@/shared/testing/stub-api';

export const QA_LIST_WS = 'polaris';
export const QA_LIST_KEY = 'ATLAS';
export const QA_LIST_TEAM_NAME = 'Polaris 팀';

const TEAM = {
  id: '0193a000-0000-7000-8000-0000000000aa',
  slug: QA_LIST_WS,
  name: QA_LIST_TEAM_NAME,
  role: 'owner' as const,
};

export const QA_LIST_HANEUL: Member = {
  userId: '0193f6b0-0000-7000-8000-000000000001',
  name: '하늘',
  email: 'haneul@example.com',
  avatarUrl: null,
  role: 'member',
};

export const QA_LIST_SEOYEON: Member = {
  userId: '0193f6b0-0000-7000-8000-000000000002',
  name: '서연',
  email: 'seoyeon@example.com',
  avatarUrl: null,
  role: 'member',
};

export function qaListCase(
  seq: number,
  name: string,
  status: QaCase['status'],
  assignee: Member,
): QaCaseListItem {
  return {
    id: crypto.randomUUID(),
    seq,
    key: `QA-${seq}`,
    name,
    scale: 'full',
    status,
    dueOn: '2026-12-10',
    build: null,
    refs: [],
    targets: [],
    assignees: [{ userId: assignee.userId, name: assignee.name }],
    createdBy: { userId: assignee.userId, name: assignee.name },
    createdAt: '2026-12-10T00:00:00.000Z',
    updatedAt: '2026-12-10T00:00:00.000Z',
    openBugCount: 0,
  };
}

export interface QaListStub {
  items?: QaCaseListItem[];
  listStatus?: number;
  listDetail?: string;
  delayList?: boolean;
  workbook?: boolean;
}

function listReply(stub: QaListStub): ApiReply | Promise<ApiReply> {
  if (stub.delayList) {
    return new Promise(() => undefined);
  }
  if (stub.listStatus !== undefined) {
    return {
      status: stub.listStatus,
      body: { detail: stub.listDetail ?? '목록 실패' },
    };
  }
  return { body: { items: stub.items ?? [] } };
}

function patchCase(
  items: QaCase[],
  path: string,
  listPath: string,
  call: ApiCall,
): ApiReply | undefined {
  if (call.method !== HttpMethod.Patch || !path.startsWith(`${listPath}/`)) {
    return undefined;
  }
  const id = path.slice(listPath.length + 1);
  const body = call.body as { status?: QaCase['status'] };
  const found = items.find((item) => item.id === id);
  if (found && body.status !== undefined) {
    found.status = body.status;
  }
  return { body: found ?? { detail: '없는 QA 건' } };
}

function workbookReply(
  stub: QaListStub,
  items: readonly QaCase[],
  path: string,
): ApiReply | undefined {
  if (!path.endsWith('/tc-workbook')) {
    return undefined;
  }
  if (!stub.workbook) {
    return {
      status: 404,
      body: { detail: 'TC 통합 문서를 찾을 수 없습니다.' },
    };
  }
  const item = items.find((row) => path.includes(row.id));
  if (!item) {
    return {
      status: 404,
      body: { detail: 'TC 통합 문서를 찾을 수 없습니다.' },
    };
  }
  return {
    body: {
      qaCaseId: item.id,
      version: 1,
      content: defaultQaTcContent(),
      collabName: `qa-tc:${item.id}`,
      createdBy: null,
      createdAt: '2026-12-10T00:00:00.000Z',
      updatedBy: item.createdBy,
      updatedAt: '2026-12-10T00:00:00.000Z',
      updatedActorKind: 'user',
      updatedViaGrantId: null,
    },
  };
}

/** 목록 화면이 읽는 프로젝트, 팀, QA 건, TC 수에 답함 */
export function stubQaList(stub: QaListStub = {}) {
  const project = fakeProjects()
    .get(QA_LIST_WS)
    ?.find((item) => item.key === QA_LIST_KEY);
  if (!project) {
    throw new Error('ATLAS 프로젝트가 없다');
  }
  const listPath = `/workspaces/${QA_LIST_WS}/projects/${QA_LIST_KEY}/qa-cases`;
  const items = stub.items ?? [];
  stubApi((call: ApiCall): ApiReply | Promise<ApiReply> => {
    const patched = patchCase(items, call.path, listPath, call);
    if (patched) {
      return patched;
    }
    if (call.method !== HttpMethod.Get) {
      return { status: 500, body: { detail: '예상하지 않은 요청' } };
    }
    if (call.path === `/workspaces/${QA_LIST_WS}/projects/${QA_LIST_KEY}`) {
      return { body: project };
    }
    if (call.path === `/workspaces/${QA_LIST_WS}`) {
      return { body: TEAM };
    }
    if (call.path === `/workspaces/${QA_LIST_WS}/members`) {
      return { body: { items: [QA_LIST_HANEUL, QA_LIST_SEOYEON] } };
    }
    if (call.path === listPath) {
      return listReply({ ...stub, items });
    }
    return (
      workbookReply(stub, items, call.path) ?? {
        status: 500,
        body: { detail: `없는 경로 ${call.path}` },
      }
    );
  });
}
