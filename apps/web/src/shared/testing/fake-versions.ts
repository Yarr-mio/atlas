import { compareVersions } from '@polaris/doc-model';
import {
  compareVersionLabels,
  CreateVersionTagInput,
  DOC_SCHEMA_VERSION,
  type DocumentContent,
  ErrorCode,
  isApproved,
  labelNotGreaterMessage,
  maxVersionLabel,
  RestoreVersionInput,
  RevokeVersionApprovalInput,
  UpdateVersionNoteInput,
  VERSION_NOW,
  VersionCompareQuery,
  type VersionItem,
  type VersionStatus,
} from '@polaris/schema';
import { HttpStatus } from '@/shared/api-client';
import {
  type ApiCall,
  type ApiReply,
  HttpMethod,
} from '@/shared/testing/stub-api';

const CREATED = 201;
const BAD_REQUEST = 400;
const CONFLICT = 409;
const FORBIDDEN = 403;
const STATUS_SUFFIX = '/version-status';
const VERSIONS_SUFFIX = '/versions';
const VERSION_PATH = /\/versions\/([^/]+)$/;
const RESTORE_PATH = /\/versions\/([^/]+)\/restore$/;
const APPROVE_PATH = /\/versions\/([^/]+)\/approve$/;
const REVOKE_PATH = /\/versions\/([^/]+)\/revoke-approval$/;
const COMPARE_PATH = /\/version-compare\?(.*)$/;

/** 버전 API를 메모리에서 흉내 내는 서버. 내용 저장 여부 · 변경 중은 테스트가 고친다 */
export interface FakeVersions {
  versions: VersionItem[];
  /** 현재 버전 뒤 내용이 바뀌었는지 */
  changing: boolean;
  /** 내용이 한 번이라도 저장됐는지 */
  saved: boolean;
  user: { id: string; name: string };
  /** 보는 사람이 기획 문서 승인자인지 */
  canApprove: boolean;
  /** 지금 저장된 PRD 내용. 태그를 달면 그 버전 복사본이 된다 */
  content: DocumentContent;
  snapshots: Map<string, DocumentContent>;
}

export const emptyContent = (): DocumentContent => ({
  meta: { schemaVersion: DOC_SCHEMA_VERSION },
  items: {},
  links: {},
});

export function fakeVersions(
  overrides: Partial<FakeVersions> = {},
): FakeVersions {
  return {
    versions: [],
    changing: false,
    saved: true,
    user: { id: crypto.randomUUID(), name: '민석' },
    canApprove: false,
    content: emptyContent(),
    snapshots: new Map(),
    ...overrides,
  };
}

function statusOf(server: FakeVersions): VersionStatus {
  const current = server.versions.find((version) => version.current);
  const labels = server.versions.map((version) => version.label);
  return {
    currentLabel: current?.label ?? null,
    changing: current !== undefined && server.changing,
    tagged: labels.length > 0,
    maxLabel: maxVersionLabel(labels),
    saved: server.saved,
    currentApproved: isApproved(current?.approval ?? null),
    draftChangeSummary: null,
    draftChangeReason: null,
  };
}

const problem = (status: number, code: string, detail: string): ApiReply => ({
  status,
  body: { code, detail },
});

function tag(server: FakeVersions, body: unknown): ApiReply {
  const input = CreateVersionTagInput.parse(body);
  const max = maxVersionLabel(server.versions.map(({ label }) => label));
  if (!server.saved) {
    return problem(CONFLICT, ErrorCode.VersionNothingSaved, '저장 없음');
  }
  if (max !== null && compareVersionLabels(input.label, max) <= 0) {
    return problem(
      CONFLICT,
      ErrorCode.VersionLabelNotGreater,
      labelNotGreaterMessage(max),
    );
  }
  if (max !== null && (!input.changeSummary || !input.changeReason)) {
    return problem(BAD_REQUEST, ErrorCode.VersionNoteRequired, '노트 필요');
  }
  for (const version of server.versions) {
    version.current = false;
  }
  const id = crypto.randomUUID();
  server.snapshots.set(id, structuredClone(server.content));
  server.versions.push({
    id,
    label: input.label,
    current: true,
    createdAt: new Date().toISOString(),
    createdBy: server.user,
    changeSummary: input.changeSummary || null,
    changeReason: input.changeReason || null,
    noteEditedBy: null,
    noteEditedAt: null,
    approval: null,
    notices: [],
  });
  server.changing = false;
  return { status: CREATED, body: statusOf(server) };
}

function editNote(
  server: FakeVersions,
  versionId: string,
  body: unknown,
): ApiReply {
  const input = UpdateVersionNoteInput.parse(body);
  const version = server.versions.find(({ id }) => id === versionId);
  if (!version) {
    return { status: HttpStatus.NotFound, body: {} };
  }
  version.changeSummary = input.changeSummary || null;
  version.changeReason = input.changeReason || null;
  version.noteEditedBy = server.user;
  version.noteEditedAt = new Date().toISOString();
  return { status: HttpStatus.NoContent };
}

/** 고른 버전을 현재로 옮기고 변경 중을 푼다. 태그는 지우지 않는다(CD-16) */
function restore(
  server: FakeVersions,
  versionId: string,
  body: unknown,
): ApiReply {
  RestoreVersionInput.parse(body);
  const target = server.versions.find(({ id }) => id === versionId);
  if (!target) {
    return { status: HttpStatus.NotFound, body: {} };
  }
  for (const version of server.versions) {
    version.current = version === target;
  }
  server.changing = false;
  return { body: statusOf(server) };
}

/** 승인자가 아니면 403, 없는 버전이면 404. 아니면 그 버전 */
function approvalTarget(
  server: FakeVersions,
  versionId: string,
): VersionItem | ApiReply {
  if (!server.canApprove) {
    return problem(FORBIDDEN, ErrorCode.AuthForbidden, '승인자 아님');
  }
  const version = server.versions.find(({ id }) => id === versionId);
  return version ?? { status: HttpStatus.NotFound, body: {} };
}

function approve(version: VersionItem, user: FakeVersions['user']): ApiReply {
  version.approval = {
    approvedBy: user,
    approvedAt: new Date().toISOString(),
    revokedBy: null,
    revokedAt: null,
    revokeReason: null,
  };
  return { status: HttpStatus.NoContent };
}

function revoke(
  version: VersionItem,
  user: FakeVersions['user'],
  body: unknown,
): ApiReply {
  const { reason } = RevokeVersionApprovalInput.parse(body);
  if (!version.approval) {
    return problem(CONFLICT, ErrorCode.VersionNotApproved, '승인 없음');
  }
  version.approval = {
    ...version.approval,
    revokedBy: user,
    revokedAt: new Date().toISOString(),
    revokeReason: reason,
  };
  return { status: HttpStatus.NoContent };
}

/** 승인(CD-32) · 이유 있는 승인 취소(CD-33) 호출이면 답하고, 아니면 undefined */
function replyApproval(
  server: FakeVersions,
  call: ApiCall,
): ApiReply | undefined {
  const approveId = APPROVE_PATH.exec(call.path)?.[1];
  const revokeId = REVOKE_PATH.exec(call.path)?.[1];
  const versionId = approveId ?? revokeId;
  if (versionId === undefined) {
    return undefined;
  }
  const target = approvalTarget(server, versionId);
  if (!('label' in target)) {
    return target;
  }
  return approveId === undefined
    ? revoke(target, server.user, call.body ?? {})
    : approve(target, server.user);
}

function sideContent(
  server: FakeVersions,
  side: string,
): DocumentContent | undefined {
  return side === VERSION_NOW ? server.content : server.snapshots.get(side);
}

function endOf(server: FakeVersions, side: string) {
  const version = server.versions.find(({ id }) => id === side);
  return { versionId: version?.id ?? null, label: version?.label ?? null };
}

/** 비교(C15-2): 서버처럼 doc-model compareVersions로 두 상태를 견준다 */
function compare(server: FakeVersions, search: string): ApiReply {
  const query = VersionCompareQuery.parse(
    Object.fromEntries(new URLSearchParams(search)),
  );
  const before = sideContent(server, query.from);
  const after = sideContent(server, query.to);
  if (!before || !after) {
    return { status: HttpStatus.NotFound, body: {} };
  }
  return {
    body: {
      documentType: 'prd',
      from: endOf(server, query.from),
      to: endOf(server, query.to),
      changes: compareVersions(before, after, 'prd'),
    },
  };
}

/** 버전 호출이면 답하고, 아니면 undefined */
export function replyVersions(
  server: FakeVersions,
  call: ApiCall,
): ApiReply | undefined {
  const search = COMPARE_PATH.exec(call.path)?.[1];
  if (search !== undefined) {
    return compare(server, search);
  }
  if (call.path.endsWith(STATUS_SUFFIX)) {
    return { body: statusOf(server) };
  }
  if (call.path.endsWith(VERSIONS_SUFFIX)) {
    if (call.method === HttpMethod.Post) {
      return tag(server, call.body);
    }
    const items = [...server.versions].sort((a, b) =>
      compareVersionLabels(b.label, a.label),
    );
    return { body: { items, canApprove: server.canApprove } };
  }
  const approval = replyApproval(server, call);
  if (approval) {
    return approval;
  }
  return replyVersionRow(server, call);
}

/** 버전 한 행의 호출(복원 · 노트 수정)이면 답하고, 아니면 undefined */
function replyVersionRow(
  server: FakeVersions,
  call: ApiCall,
): ApiReply | undefined {
  const restoredId = RESTORE_PATH.exec(call.path)?.[1];
  if (restoredId !== undefined && call.method === HttpMethod.Post) {
    return restore(server, restoredId, call.body);
  }
  const versionId = VERSION_PATH.exec(call.path)?.[1];
  if (versionId !== undefined && call.method === HttpMethod.Patch) {
    return editNote(server, versionId, call.body);
  }
  return undefined;
}
