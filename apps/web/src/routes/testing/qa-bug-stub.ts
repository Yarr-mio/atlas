import type { QaBugDetail } from '@polaris/schema';
import { fakeProjects, readProjects } from '@/shared/testing/fake-projects';
import { stubShellApi } from '@/shared/testing/fake-shell';
import {
  type ApiCall,
  type ApiReply,
  HttpMethod,
} from '@/shared/testing/stub-api';
import {
  MEMBERS_PATH,
  SHELL,
  TEAM,
  TEAM_PATH,
} from '@/routes/testing/qa-detail-stub';

const BUG_ID = '0193f6b0-0000-7000-8000-0000000000b1';
const PROJECT = '/workspaces/polaris/projects/ATLAS';
export const DOC_ID = '0193f6b0-0000-7000-8000-0000000000d1';
export const BUG_PATH = `${PROJECT}/qa-bugs/${BUG_ID}`;
export const BUG_AT = '2026-12-10T00:00:00.000Z';
export const ME = {
  userId: '0193f6b0-0000-7000-8000-000000000001',
  name: '하늘',
};
export const DEV = {
  userId: '0193f6b0-0000-7000-8000-000000000002',
  name: '민석 오빠',
};
export const JIEUN = {
  userId: '0193f6b0-0000-7000-8000-000000000003',
  name: '지은',
};

const EMPTY_TEXT = Object.fromEntries(
  [
    'deviceInfo',
    'repro',
    'reproSteps',
    'expectedResult',
    'actualResult',
    'currentUi',
    'expectedAfter',
    'wantedChange',
    'requestReason',
    'keepImpact',
    'symptom',
    'impactScope',
    'followUp',
    'urgentAction',
    'rootAction',
  ].map((key) => [key, null]),
);

/** 버그 상세 한 건 */
export function bugDetail(extra: Partial<QaBugDetail> = {}): QaBugDetail {
  return {
    ...(EMPTY_TEXT as Pick<QaBugDetail, 'reproSteps'>),
    id: BUG_ID,
    seq: 12,
    key: 'BUG-12',
    kind: 'bug',
    title: '동의 풀림',
    featureArea: '홈',
    severity: 'major',
    environment: 'stg',
    ownerPart: 'frontend',
    status: 'needs_repro',
    reopened: false,
    urgent: false,
    qaCaseId: null,
    qaCaseKey: null,
    links: [],
    attachments: [],
    createdBy: ME,
    assignee: DEV,
    assignedBy: JIEUN,
    fixRound: 0,
    fixes: [],
    activities: [],
    createdAt: BUG_AT,
    updatedAt: BUG_AT,
    ...extra,
  } as QaBugDetail;
}

function member(person: typeof ME) {
  return {
    ...person,
    email: `${person.userId.slice(-1)}@example.com`,
    avatarUrl: null,
    role: 'member' as const,
  };
}

const TREE = {
  common: [
    {
      id: DOC_ID,
      kind: 'markdown',
      title: '배포 체크리스트',
      fileName: 'deploy.md',
      assigneeIds: [],
      status: null,
    },
  ],
  repositories: [],
  branches: [],
};

export const BUG_SEQ_PATH = `${PROJECT}/qa-bugs/by-seq/12`;

/** 상세 화면 서버, 쓰기마다 next가 바뀐 리포트를 돌려줌, onRead가 답을 주면 리포트 조회를 그 답으로 대체 */
export function stubBugDetail(
  first: QaBugDetail,
  next: (item: QaBugDetail, call: ApiCall) => QaBugDetail | ApiReply,
  onRead: (call: ApiCall) => ApiReply | Promise<ApiReply> | undefined = () =>
    undefined,
): ApiCall[] {
  const projects = readProjects(fakeProjects());
  let item = first;
  return stubShellApi(SHELL, (call: ApiCall): ApiReply | Promise<ApiReply> => {
    const read = call.method === HttpMethod.Get;
    if (
      call.path.startsWith(`${BUG_PATH}/`) ||
      (call.path === BUG_PATH && !read)
    ) {
      const result = next(item, call);
      if ('seq' in result) {
        item = result;
        return { body: item };
      }
      return result;
    }
    const replaced =
      call.path === BUG_SEQ_PATH || call.path === BUG_PATH
        ? onRead(call)
        : undefined;
    if (replaced) {
      return replaced;
    }
    const fixed: Record<string, unknown> = {
      [TEAM_PATH]: TEAM,
      [MEMBERS_PATH]: { items: [ME, DEV, JIEUN].map(member) },
      [BUG_SEQ_PATH]: item,
      [BUG_PATH]: item,
      [`${PROJECT}/qa-bugs/assignee-options`]: { items: [] },
      [`${PROJECT}/dev-docs/tree`]: TREE,
    };
    return call.path in fixed ? { body: fixed[call.path] } : projects(call);
  });
}
