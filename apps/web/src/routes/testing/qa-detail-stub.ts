import type { QaCase, QaCompletion } from '@polaris/schema';
import { MET, replyCompletion } from '@/routes/testing/qa-completion-stub';
import { fakeProjects, readProjects } from '@/shared/testing/fake-projects';
import { type FakeShell, stubShellApi } from '@/shared/testing/fake-shell';
import {
  type ApiCall,
  type ApiReply,
  HttpMethod,
} from '@/shared/testing/stub-api';

export const PROJECT_PATH = '/w/polaris/p/ATLAS';
export const TEAM_PATH = '/workspaces/polaris';
export const MEMBERS_PATH = '/workspaces/polaris/members';
export const LIST_PATH = '/workspaces/polaris/projects/ATLAS/qa-cases';
const DEFAULT_SEQ = 3;
const HANEUL_ID = '0193f6b0-0000-7000-8000-000000000001';
export const SHELL: FakeShell = {
  me: { id: HANEUL_ID, name: '하늘', email: 'haneul@example.com' },
  workspaces: [{ slug: 'polaris', name: 'Polaris 팀', role: 'owner' }],
};
export const TEAM = {
  id: '0193a000-0000-7000-8000-0000000000aa',
  slug: 'polaris',
  name: 'Polaris 팀',
  role: 'owner' as const,
};

export function qaCase(
  seq: number,
  name: string,
  extra: Partial<QaCase> = {},
): QaCase {
  return {
    id: '0193f6b0-0000-7000-8000-000000000010',
    seq,
    key: `QA-${seq}`,
    name,
    scale: 'full',
    status: 'first_test',
    dueOn: '2026-12-10',
    build: '1.4.0 (412)',
    refs: ['feat/login'],
    targets: [],
    assignees: [{ userId: HANEUL_ID, name: '하늘' }],
    createdBy: { userId: HANEUL_ID, name: '하늘' },
    createdAt: '2026-12-10T00:00:00.000Z',
    updatedAt: '2026-12-10T00:00:00.000Z',
    ...extra,
  };
}

export interface DetailStub {
  item?: QaCase;
  items?: QaCase[];
  detailStatus?: number;
  detailDetail?: string;
  delayDetail?: boolean;
  completion?: QaCompletion;
  /** 있으면 완료 요청, 확인, 되돌리기를 이 문구로 거절 */
  conflict?: string;
}

interface DetailState {
  item: QaCase;
  items: QaCase[];
  completion: QaCompletion;
  conflict?: string;
  stub: DetailStub;
}

function replyPatch(state: DetailState, call: ApiCall): ApiReply {
  const body = call.body as { status?: QaCase['status'] };
  state.item = { ...state.item, status: body.status ?? state.item.status };
  return { body: state.item };
}

function replyDetail(state: DetailState): ApiReply | Promise<ApiReply> {
  if (state.stub.delayDetail) {
    return new Promise(() => undefined);
  }
  if (state.stub.detailStatus !== undefined) {
    return {
      status: state.stub.detailStatus,
      body: { detail: state.stub.detailDetail ?? '상세 실패' },
    };
  }
  return { body: state.item };
}

function replyQa(
  state: DetailState,
  projects: (call: ApiCall) => ApiReply,
  call: ApiCall,
): ApiReply | Promise<ApiReply> {
  if (call.path === TEAM_PATH) {
    return { body: TEAM };
  }
  if (call.path === MEMBERS_PATH) {
    return { body: { items: [] } };
  }
  if (call.path === LIST_PATH) {
    return {
      body: {
        items: state.items.map((item) => ({ ...item, openBugCount: 0 })),
      },
    };
  }
  if (call.path.includes('/qa-bugs/by-seq/')) {
    return { status: 404, body: { detail: '버그 리포트를 찾을 수 없습니다.' } };
  }
  if (call.path.startsWith('/workspaces/polaris/projects/ATLAS/qa-bugs')) {
    return { body: { items: [] } };
  }
  if (call.path.endsWith('/tc-workbook')) {
    return {
      status: 404,
      body: { detail: 'TC 통합 문서를 찾을 수 없습니다.' },
    };
  }
  if (
    call.method === HttpMethod.Patch &&
    call.path.startsWith(`${LIST_PATH}/`)
  ) {
    return replyPatch(state, call);
  }
  if (call.path.startsWith(`${LIST_PATH}/by-seq/`)) {
    return replyDetail(state);
  }
  return projects(call);
}

/** 상세 화면이 읽는 팀, 목록, 상세, 상태 저장에 답함 */
export function stubQa(stub: DetailStub = {}) {
  const projects = readProjects(fakeProjects());
  const item = stub.item ?? qaCase(DEFAULT_SEQ, '공고 저장 · 회원가입 흐름');
  const state: DetailState = {
    item,
    items: stub.items ?? [item],
    completion: stub.completion ?? MET,
    ...(stub.conflict === undefined ? {} : { conflict: stub.conflict }),
    stub,
  };
  stubShellApi(
    SHELL,
    (call: ApiCall) =>
      replyCompletion(state, call) ?? replyQa(state, projects, call),
  );
}
