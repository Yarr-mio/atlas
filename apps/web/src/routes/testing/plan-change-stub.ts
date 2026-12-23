import {
  type InboxItem,
  type InboxTarget,
  PlanningKind,
  type VersionNotice,
} from '@polaris/schema';
import { OWNER_SHELL } from '@/routes/testing/render-route';
import { HttpStatus } from '@/shared/api-client';
import { fakeProjects, readProjects } from '@/shared/testing/fake-projects';
import { stubShellApi } from '@/shared/testing/fake-shell';
import {
  type FakeVersions,
  fakeVersions,
  replyVersions,
} from '@/shared/testing/fake-versions';
import {
  type ApiCall,
  type ApiReply,
  HttpMethod,
} from '@/shared/testing/stub-api';

type PlanChangeInboxTarget = Extract<InboxTarget, { type: 'plan_change' }>;

const DOC = '00000000-0000-4000-8000-000000000001';
const INBOX = '/workspaces/polaris/inbox';
const RESPONSE_PATH = /\/inbox\/([^/]+)\/response$/;
const RESOLVE_PATH = /\/inbox\/([^/]+)\/resolve$/;
const NOTICES_PATH = /\/versions\/([^/]+)\/notices$/;
const VERSIONS_SUFFIX = '/versions';
const SERVER_ERROR = 500;
const LABELS = ['1.0.0', '1.0.2', '1.0.3'];
/** 모든 버전 · 알림이 쓰는 변경 노트 */
export const NOTES = {
  changeSummary: '저장 버튼 이동',
  changeReason: '못 찾은 사례',
};

export const at = () => new Date().toISOString();

/** 기획 변경 알림이 있는 팀을 메모리에서 흉내 내는 서버: PRD v1.0.0 · v1.0.2 · v1.0.3과 내 받은함 */
export interface FakePlanChanges {
  versions: FakeVersions;
  items: InboxItem[];
  /** 가장 새 버전(v1.0.3)의 태그 알림 응답 */
  responses: VersionNotice[];
  /** null이 아니면 응답 요청을 이 문구로 실패시킨다 */
  failure: string | null;
  /** 참이면 받은함 목록 읽기를 실패시킨다 */
  listFails: boolean;
  /** 응답 요청은 이것이 풀린 뒤에 답한다(느린 응답 흉내) */
  held: Promise<void> | null;
}

export function fakePlanChanges(): FakePlanChanges {
  const versions = fakeVersions();
  for (const label of LABELS) {
    replyVersions(versions, {
      method: HttpMethod.Post,
      path: `/documents/${DOC}/versions`,
      body: { label, ...NOTES },
    });
  }
  return {
    versions,
    items: [],
    responses: [],
    failure: null,
    listFails: false,
    held: null,
  };
}

export const versionIdOf = (server: FakePlanChanges, label: string) =>
  server.versions.versions.find((version) => version.label === label)?.id ?? '';

/** 받은함 항목 하나. 기본은 v1.0.2 → v1.0.3 태그 알림(미확인) */
export function planChange(
  server: FakePlanChanges,
  overrides: Partial<PlanChangeInboxTarget> = {},
  kind: InboxItem['kind'] = 'plan_change',
): InboxItem {
  return {
    id: crypto.randomUUID(),
    kind,
    actor: { id: crypto.randomUUID(), name: '민석' },
    target: {
      type: 'plan_change',
      projectKey: 'ATLAS',
      documentId: DOC,
      documentKind: PlanningKind.enum.prd,
      event: 'tag',
      fromLabel: '1.0.2',
      label: '1.0.3',
      versionId: versionIdOf(server, '1.0.3'),
      ...NOTES,
      restoreReason: null,
      approved: false,
      items: [
        {
          itemKey: crypto.randomUUID(),
          code: 'FR-01',
          label: '공고 저장',
          kind: 'requirement',
          contracts: [],
        },
      ],
      response: {
        acknowledgedAt: null,
        appliedAt: null,
        scheduleImpactNote: null,
      },
      ...overrides,
    },
    createdAt: at(),
    resolvedAt: null,
  };
}

async function respond(
  server: FakePlanChanges,
  itemId: string,
  body: unknown,
): Promise<ApiReply> {
  await server.held;
  const { items, failure } = server;
  if (failure !== null) {
    return { status: SERVER_ERROR, body: { detail: failure } };
  }
  const item = items.find(({ id }) => id === itemId);
  const input = body as { applied?: boolean; scheduleImpactNote?: string };
  if (item && 'response' in item.target) {
    const { response } = item.target;
    response.acknowledgedAt ??= at();
    response.appliedAt = input.applied ? at() : response.appliedAt;
    response.scheduleImpactNote =
      input.scheduleImpactNote ?? response.scheduleImpactNote;
    item.resolvedAt ??= at();
  }
  return { status: HttpStatus.NoContent };
}

function replyInbox(
  server: FakePlanChanges,
  call: ApiCall,
): ApiReply | Promise<ApiReply> | undefined {
  const { items } = server;
  const open = items.filter(({ resolvedAt }) => resolvedAt === null);
  if (call.path === `${INBOX}/count`) {
    return { body: { open: open.length } };
  }
  if (call.path.startsWith(`${INBOX}?`)) {
    if (server.listFails) {
      return { status: SERVER_ERROR };
    }
    const listed = call.path.includes('tab=resolved')
      ? items.filter((item) => !open.includes(item))
      : open;
    return { body: { items: structuredClone(listed), nextCursor: null } };
  }
  const answered = RESPONSE_PATH.exec(call.path)?.[1];
  if (answered !== undefined) {
    return respond(server, answered, call.body);
  }
  const openedId = RESOLVE_PATH.exec(call.path)?.[1];
  const opened = items.find(({ id }) => id === openedId);
  if (!opened) {
    return undefined;
  }
  opened.resolvedAt = at();
  return { status: HttpStatus.NoContent };
}

/** 버전 목록에는 가장 새 버전에만 태그 알림 수를 붙인다 */
function replyDocument(
  { versions, responses }: FakePlanChanges,
  call: ApiCall,
): ApiReply | undefined {
  if (NOTICES_PATH.test(call.path)) {
    return { body: { items: responses } };
  }
  const reply = replyVersions(versions, call);
  if (!call.path.endsWith(VERSIONS_SUFFIX) || responses.length === 0) {
    return reply;
  }
  const list = reply?.body as { items: object[] };
  const [latest, ...older] = list.items;
  const total = responses.length;
  const acknowledged = responses.filter(
    ({ acknowledgedAt }) => acknowledgedAt !== null,
  ).length;
  return {
    body: {
      ...list,
      items: [
        { ...latest, notices: [{ event: 'tag', acknowledged, total }] },
        ...older,
      ],
    },
  };
}

export function stubPlanChanges(server: FakePlanChanges) {
  const projects = readProjects(fakeProjects());
  return stubShellApi(
    OWNER_SHELL,
    (call) =>
      replyInbox(server, call) ?? replyDocument(server, call) ?? projects(call),
  );
}

/** 보낸 응답 본문들 */
export const answersIn = (calls: readonly ApiCall[]) =>
  calls.filter(({ path }) => RESPONSE_PATH.test(path)).map(({ body }) => body);

/** 열어서 해결한 호출들 */
export const resolvesIn = (calls: readonly ApiCall[]) =>
  calls.filter(({ path }) => RESOLVE_PATH.test(path));
