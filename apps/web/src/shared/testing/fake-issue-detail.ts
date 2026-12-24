import {
  type AddIssueLinkInput,
  ErrorCode,
  type IssueDetail,
  type IssueLink,
  IssueLinkTargetKind,
  type IssuePerson,
  type Label,
  type LinkTarget,
  type IssueStatusUpdateEntry,
  type IssueTimelineEntry,
  IssueTimelineEntryType,
  parseGitHubLink,
  PostStatusUpdateInput,
  StatusUpdateLinkKind,
  type UpdateIssueInput,
} from '@polaris/schema';
import { HttpStatus } from '@/shared/api-client';
import {
  type ApiCall,
  type ApiReply,
  HttpMethod,
} from '@/shared/testing/stub-api';

const DETAIL_PATH =
  /^\/workspaces\/[^/]+\/projects\/[^/]+\/issues\/(\d+)(?:\/(timeline|comments|links|updates)(?:\/([^/?]+))?)?(?:\?.*)?$/;
const CREATED = 201;
const CONFLICT = 409;
const Resource = {
  Timeline: 'timeline',
  Comments: 'comments',
  Links: 'links',
  Updates: 'updates',
} as const;

/** 이슈 상세 API(고치기 · 타임라인 · 댓글 · 연결)를 메모리에서 흉내 낸다 */
export interface FakeIssueDetail {
  me: IssuePerson;
  timeline: IssueTimelineEntry[];
  links: IssueLink[];
  /** 이을 수 있는 개발 문서 id → 제목. 없는 문서는 404로 잇기 실패 */
  docs: Record<string, string>;
  /** 이을 수 있는 기획 항목. 없는 항목은 404로 잇기 실패 */
  planning: LinkTarget[];
  /** 받은 PATCH 본문 */
  patches: UpdateIssueInput[];
  /** 받은 댓글 글 */
  comments: string[];
  /** 받은 진행 기록(W13-03) */
  updates: PostStatusUpdateInput[];
  /** 다음 PATCH들을 차례로 409로 막고 이 값을 이슈에 먼저 적용해 지금 값으로 준다(다른 사람이 먼저 바꿈) */
  conflicts: Partial<IssueDetail>[];
  /** 담당 id → 사람(PATCH assigneeIds를 담당으로 바꿀 때) */
  people: IssuePerson[];
  /** 프로젝트 라벨(PATCH labelIds를 라벨로 바꿀 때) */
  labels: Label[];
}

export function fakeIssueDetail(
  me: IssuePerson,
  labels: Label[],
): FakeIssueDetail {
  return {
    me,
    timeline: [],
    links: [],
    docs: {},
    planning: [],
    patches: [],
    comments: [],
    updates: [],
    conflicts: [],
    people: [me],
    labels,
  };
}

/** PATCH의 id 목록 칸을 상세의 담당 · 라벨로 바꾼다(version은 부르는 쪽이 올린다) */
function applyPatch(
  store: FakeIssueDetail,
  issue: IssueDetail,
  { version: _version, assigneeIds, labelIds, ...fields }: UpdateIssueInput,
) {
  Object.assign(issue, fields);
  if (assigneeIds) {
    issue.assignees = assigneeIds.map(
      (userId) =>
        store.people.find((person) => person.userId === userId) ?? {
          userId,
          name: userId,
        },
    );
  }
  if (labelIds) {
    issue.labels = store.labels.filter(({ id }) => labelIds.includes(id));
  }
}

const notFound: ApiReply = {
  status: HttpStatus.NotFound,
  body: { code: 'request.not_found' },
};

function conflict(current: IssueDetail): ApiReply {
  return {
    status: CONFLICT,
    body: {
      code: ErrorCode.IssueVersionConflict,
      detail: '다른 사람이 먼저 이슈를 바꿨습니다.',
      current,
    },
  };
}

/** PATCH: version이 맞으면 칸을 바꾸고 version을 올린다 */
function patchIssue(
  store: FakeIssueDetail,
  issue: IssueDetail,
  input: UpdateIssueInput,
): ApiReply {
  store.patches.push(input);
  const other = store.conflicts.shift();
  if (other) {
    Object.assign(issue, other, { version: issue.version + 1 });
    return conflict(issue);
  }
  if (input.version !== issue.version) {
    return conflict(issue);
  }
  applyPatch(store, issue, input);
  issue.version += 1;
  return { body: issue };
}

function replyComments(
  store: FakeIssueDetail,
  call: ApiCall,
  entryId: string | undefined,
): ApiReply {
  const body = (call.body as { body?: string } | undefined)?.body ?? '';
  if (call.method === HttpMethod.Post) {
    store.comments.push(body);
    const entry: IssueTimelineEntry = {
      type: IssueTimelineEntryType.Comment,
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      author: store.me,
      body,
      editedAt: null,
    };
    store.timeline.push(entry);
    return { status: CREATED, body: entry };
  }
  const found = store.timeline.find(({ id }) => id === entryId);
  if (!found) {
    return notFound;
  }
  if (call.method === HttpMethod.Delete) {
    store.timeline = store.timeline.filter((entry) => entry !== found);
    return { status: HttpStatus.NoContent };
  }
  Object.assign(found, { body, editedAt: new Date().toISOString() });
  return { body: found };
}

/** 진행 기록: 타임라인에 붙이고 막힘 · 인계 담당만 이슈에 반영한다(점유 · 상태는 흉내 내지 않는다) */
function postUpdate(
  store: FakeIssueDetail,
  issue: IssueDetail,
  call: ApiCall,
): ApiReply {
  const raw = call.body as PostStatusUpdateInput;
  store.updates.push(raw);
  const input = PostStatusUpdateInput.parse(raw);
  const entry: IssueStatusUpdateEntry = {
    type: IssueTimelineEntryType.StatusUpdate,
    id: crypto.randomUUID(),
    kind: input.kind,
    summary: input.summary === '' ? (input.next ?? '') : input.summary,
    next: input.next ?? null,
    blockers: input.blockers ?? null,
    branch: input.branch ?? null,
    commitSha: input.commitSha ?? null,
    links: input.links.map((devDocId) => ({
      kind: StatusUpdateLinkKind.DevDoc,
      devDocId,
      title: store.docs[devDocId] ?? null,
    })),
    statusFrom: null,
    statusTo: null,
    actor: store.me,
    viaGrantId: null,
    createdAt: new Date().toISOString(),
  };
  store.timeline.push(entry);
  if (input.assigneeIds) {
    applyPatch(store, issue, {
      version: issue.version,
      assigneeIds: input.assigneeIds,
    });
    issue.version += 1;
  }
  return {
    status: CREATED,
    body: { update: entry, issue, otherClaim: null },
  };
}

function githubLink({
  kind,
  url,
  owner,
  name,
  number,
}: NonNullable<ReturnType<typeof parseGitHubLink>>): IssueLink {
  return {
    kind,
    id: crypto.randomUUID(),
    deleted: false,
    url,
    title: `${owner}/${name}#${number}`,
    number,
    pullRequest: null,
  };
}

/** 연결: GitHub URL · docs의 개발 문서 · planning의 기획 항목만 잇고(나머지 종류는 테스트가 store.links에 넣는다) 떼기는 id로 */
function replyLinks(
  store: FakeIssueDetail,
  call: ApiCall,
  linkId: string | undefined,
): ApiReply {
  if (call.method === HttpMethod.Delete) {
    store.links = store.links.filter(({ id }) => id !== linkId);
    return { status: HttpStatus.NoContent };
  }
  if (call.method !== HttpMethod.Post) {
    return { body: { items: store.links } };
  }
  const { target } = call.body as AddIssueLinkInput;
  const title =
    target.kind === IssueLinkTargetKind.DevDoc
      ? store.docs[target.devDocId]
      : undefined;
  if (target.kind === IssueLinkTargetKind.DevDoc && title !== undefined) {
    const doc: IssueLink = {
      kind: IssueLinkTargetKind.DevDoc,
      id: crypto.randomUUID(),
      deleted: false,
      devDocId: target.devDocId,
      title,
    };
    store.links.push(doc);
    return { status: CREATED, body: doc };
  }
  const item =
    target.kind === IssueLinkTargetKind.Planning
      ? store.planning.find(({ itemKey }) => itemKey === target.anchor.itemKey)
      : undefined;
  if (item) {
    const planning: IssueLink = {
      kind: IssueLinkTargetKind.Planning,
      id: crypto.randomUUID(),
      deleted: false,
      target: item,
    };
    store.links.push(planning);
    return { status: CREATED, body: planning };
  }
  const parsed =
    target.kind === IssueLinkTargetKind.GitHub
      ? parseGitHubLink(target.url)
      : null;
  if (!parsed) {
    return notFound;
  }
  const link = githubLink(parsed);
  store.links.push(link);
  return { status: CREATED, body: link };
}

/** 이슈 하나의 PATCH · 타임라인 · 댓글 · 연결에 답한다. 그 밖은 undefined */
export function replyIssueDetail(
  issues: readonly IssueDetail[],
  store: FakeIssueDetail,
  call: ApiCall,
): ApiReply | undefined {
  const [, number, resource, id] = DETAIL_PATH.exec(call.path) ?? [];
  const issue = issues.find((item) => item.number === Number(number));
  if (
    number === undefined ||
    (resource === undefined && call.method !== HttpMethod.Patch)
  ) {
    return undefined;
  }
  if (!issue) {
    return notFound;
  }
  if (resource === undefined) {
    return patchIssue(store, issue, call.body as UpdateIssueInput);
  }
  if (resource === Resource.Timeline) {
    return { body: { items: store.timeline } };
  }
  if (resource === Resource.Updates) {
    return postUpdate(store, issue, call);
  }
  return resource === Resource.Comments
    ? replyComments(store, call, id)
    : replyLinks(store, call, id);
}
