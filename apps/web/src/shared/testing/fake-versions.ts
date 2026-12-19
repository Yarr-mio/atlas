import {
  compareVersionLabels,
  CreateVersionTagInput,
  ErrorCode,
  labelNotGreaterMessage,
  maxVersionLabel,
  RestoreVersionInput,
  UpdateVersionNoteInput,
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
const STATUS_SUFFIX = '/version-status';
const VERSIONS_SUFFIX = '/versions';
const VERSION_PATH = /\/versions\/([^/]+)$/;
const RESTORE_PATH = /\/versions\/([^/]+)\/restore$/;

/** 버전 API를 메모리에서 흉내 내는 서버. 내용 저장 여부 · 변경 중은 테스트가 고친다 */
export interface FakeVersions {
  versions: VersionItem[];
  /** 현재 버전 뒤 내용이 바뀌었는지 */
  changing: boolean;
  /** 내용이 한 번이라도 저장됐는지 */
  saved: boolean;
  user: { id: string; name: string };
}

export function fakeVersions(
  overrides: Partial<FakeVersions> = {},
): FakeVersions {
  return {
    versions: [],
    changing: false,
    saved: true,
    user: { id: crypto.randomUUID(), name: '민석' },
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
  server.versions.push({
    id: crypto.randomUUID(),
    label: input.label,
    current: true,
    createdAt: new Date().toISOString(),
    createdBy: server.user,
    changeSummary: input.changeSummary || null,
    changeReason: input.changeReason || null,
    noteEditedBy: null,
    noteEditedAt: null,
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

/** 버전 호출이면 답하고, 아니면 undefined */
export function replyVersions(
  server: FakeVersions,
  call: ApiCall,
): ApiReply | undefined {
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
    return { body: { items } };
  }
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
