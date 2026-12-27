import { HttpStatus } from '@nestjs/common';
import { ErrorCode } from '@polaris/schema';
import { AppError } from '@/common/errors/app-error.ts';
import { Prisma } from '@/infra/prisma/generated/client.ts';

type Args = Record<string, unknown>;

/** 테넌트 테이블 → 스칼라 칸. 새 테넌트 테이블은 여기에 추가한다 (ERD E-2) */
const TENANT_SCALARS: Readonly<Record<string, ReadonlySet<string>>> = {
  WorkspaceMember: new Set(
    Object.values(Prisma.WorkspaceMemberScalarFieldEnum),
  ),
  WorkspaceInvite: new Set(
    Object.values(Prisma.WorkspaceInviteScalarFieldEnum),
  ),
  Project: new Set(Object.values(Prisma.ProjectScalarFieldEnum)),
  Document: new Set(Object.values(Prisma.DocumentScalarFieldEnum)),
  DocumentContent: new Set(
    Object.values(Prisma.DocumentContentScalarFieldEnum),
  ),
  DocumentRender: new Set(Object.values(Prisma.DocumentRenderScalarFieldEnum)),
  AuditLog: new Set(Object.values(Prisma.AuditLogScalarFieldEnum)),
  Anchor: new Set(Object.values(Prisma.AnchorScalarFieldEnum)),
  AnchorAssignee: new Set(Object.values(Prisma.AnchorAssigneeScalarFieldEnum)),
  Link: new Set(Object.values(Prisma.LinkScalarFieldEnum)),
  Asset: new Set(Object.values(Prisma.AssetScalarFieldEnum)),
  DocumentAsset: new Set(Object.values(Prisma.DocumentAssetScalarFieldEnum)),
  TrashItem: new Set(Object.values(Prisma.TrashItemScalarFieldEnum)),
  DocumentChange: new Set(Object.values(Prisma.DocumentChangeScalarFieldEnum)),
  DocumentChangeActor: new Set(
    Object.values(Prisma.DocumentChangeActorScalarFieldEnum),
  ),
  DocumentChangeInverse: new Set(
    Object.values(Prisma.DocumentChangeInverseScalarFieldEnum),
  ),
  DocumentProposal: new Set(
    Object.values(Prisma.DocumentProposalScalarFieldEnum),
  ),
  DocumentVersion: new Set(
    Object.values(Prisma.DocumentVersionScalarFieldEnum),
  ),
  ProjectPlanningApprover: new Set(
    Object.values(Prisma.ProjectPlanningApproverScalarFieldEnum),
  ),
  VersionApproval: new Set(
    Object.values(Prisma.VersionApprovalScalarFieldEnum),
  ),
  ChangeNotice: new Set(Object.values(Prisma.ChangeNoticeScalarFieldEnum)),
  QaCase: new Set(Object.values(Prisma.QaCaseScalarFieldEnum)),
  QaCaseAssignee: new Set(Object.values(Prisma.QaCaseAssigneeScalarFieldEnum)),
  QaCaseTarget: new Set(Object.values(Prisma.QaCaseTargetScalarFieldEnum)),
  QaCaseActivity: new Set(Object.values(Prisma.QaCaseActivityScalarFieldEnum)),
  QaBugReport: new Set(Object.values(Prisma.QaBugReportScalarFieldEnum)),
  QaBugReportLink: new Set(
    Object.values(Prisma.QaBugReportLinkScalarFieldEnum),
  ),
  QaBugReportAttachment: new Set(
    Object.values(Prisma.QaBugReportAttachmentScalarFieldEnum),
  ),
  QaBugFix: new Set(Object.values(Prisma.QaBugFixScalarFieldEnum)),
  QaBugActivity: new Set(Object.values(Prisma.QaBugActivityScalarFieldEnum)),
  QaIncidentReport: new Set(
    Object.values(Prisma.QaIncidentReportScalarFieldEnum),
  ),
  QaTcWorkbook: new Set(Object.values(Prisma.QaTcWorkbookScalarFieldEnum)),
  QaTcLock: new Set(Object.values(Prisma.QaTcLockScalarFieldEnum)),
  QaTcRequest: new Set(Object.values(Prisma.QaTcRequestScalarFieldEnum)),
  QaTcChange: new Set(Object.values(Prisma.QaTcChangeScalarFieldEnum)),
  QaTcChangeItem: new Set(Object.values(Prisma.QaTcChangeItemScalarFieldEnum)),
  QaTcRejectedChange: new Set(
    Object.values(Prisma.QaTcRejectedChangeScalarFieldEnum),
  ),
  QaTcRejectedChangeItem: new Set(
    Object.values(Prisma.QaTcRejectedChangeItemScalarFieldEnum),
  ),
  InboxItem: new Set(Object.values(Prisma.InboxItemScalarFieldEnum)),
  CommentThread: new Set(Object.values(Prisma.CommentThreadScalarFieldEnum)),
  CommentMessage: new Set(Object.values(Prisma.CommentMessageScalarFieldEnum)),
  Mention: new Set(Object.values(Prisma.MentionScalarFieldEnum)),
  ProjectRepository: new Set(
    Object.values(Prisma.ProjectRepositoryScalarFieldEnum),
  ),
  DevBranch: new Set(Object.values(Prisma.DevBranchScalarFieldEnum)),
  DevBranchAssignee: new Set(
    Object.values(Prisma.DevBranchAssigneeScalarFieldEnum),
  ),
  DevDoc: new Set(Object.values(Prisma.DevDocScalarFieldEnum)),
  DevDocAssignee: new Set(Object.values(Prisma.DevDocAssigneeScalarFieldEnum)),
  DevDocLink: new Set(Object.values(Prisma.DevDocLinkScalarFieldEnum)),
  DevDocExternalLink: new Set(
    Object.values(Prisma.DevDocExternalLinkScalarFieldEnum),
  ),
  Issue: new Set(Object.values(Prisma.IssueScalarFieldEnum)),
  IssueAssignee: new Set(Object.values(Prisma.IssueAssigneeScalarFieldEnum)),
  Label: new Set(Object.values(Prisma.LabelScalarFieldEnum)),
  IssueLabel: new Set(Object.values(Prisma.IssueLabelScalarFieldEnum)),
  StatusUpdate: new Set(Object.values(Prisma.StatusUpdateScalarFieldEnum)),
  IssueClaim: new Set(Object.values(Prisma.IssueClaimScalarFieldEnum)),
  IssueBranch: new Set(Object.values(Prisma.IssueBranchScalarFieldEnum)),
  IssueLink: new Set(Object.values(Prisma.IssueLinkScalarFieldEnum)),
  AgentGrant: new Set(Object.values(Prisma.AgentGrantScalarFieldEnum)),
  OAuthAuthCode: new Set(Object.values(Prisma.OAuthAuthCodeScalarFieldEnum)),
  GitHubConnectRequest: new Set(
    Object.values(Prisma.GitHubConnectRequestScalarFieldEnum),
  ),
  GitHubDelivery: new Set(Object.values(Prisma.GitHubDeliveryScalarFieldEnum)),
  GitHubPullRequest: new Set(
    Object.values(Prisma.GitHubPullRequestScalarFieldEnum),
  ),
};

const READ_OPERATIONS = new Set([
  'findUnique',
  'findUniqueOrThrow',
  'findFirst',
  'findFirstOrThrow',
  'findMany',
  'count',
  'aggregate',
  'groupBy',
  'delete',
  'deleteMany',
]);
const CREATE_OPERATIONS = new Set([
  'create',
  'createMany',
  'createManyAndReturn',
]);
const UPDATE_OPERATIONS = new Set([
  'update',
  'updateMany',
  'updateManyAndReturn',
]);
const UPSERT = 'upsert';

function asArgs(value: unknown): Args {
  return typeof value === 'object' && value !== null ? (value as Args) : {};
}

function assertSameWorkspace(value: unknown, workspaceId: string): void {
  if (value !== undefined && value !== workspaceId) {
    throw new AppError(
      ErrorCode.TenantWorkspaceMismatch,
      HttpStatus.FORBIDDEN,
      '다른 워크스페이스의 데이터는 다룰 수 없습니다.',
    );
  }
}

/** 관계 입력(connect 등)은 actor의 워크스페이스를 보장하지 못해 막는다 (E-2, W01-07) */
function assertUnchecked(
  model: string,
  data: Args,
  scalars: ReadonlySet<string>,
): void {
  const relationKey = Object.keys(data).find((key) => !scalars.has(key));
  if (relationKey !== undefined) {
    throw new Error(
      `${model} 쓰기는 unchecked 입력(스칼라 ID)만 쓴다(ERD E-2). 관계 입력 '${relationKey}'를 스칼라 ID로 바꿔라.`,
    );
  }
}

function scopeWhere(where: unknown, workspaceId: string): Args {
  const scoped = asArgs(where);
  assertSameWorkspace(scoped['workspaceId'], workspaceId);
  return { ...scoped, workspaceId };
}

function scopeCreateData(
  model: string,
  data: unknown,
  workspaceId: string,
  scalars: ReadonlySet<string>,
): Args {
  const scoped = asArgs(data);
  assertSameWorkspace(scoped['workspaceId'], workspaceId);
  assertUnchecked(model, scoped, scalars);
  return { ...scoped, workspaceId };
}

function scopeUpdateData(
  model: string,
  data: unknown,
  workspaceId: string,
  scalars: ReadonlySet<string>,
): Args {
  const scoped = asArgs(data);
  assertSameWorkspace(scoped['workspaceId'], workspaceId);
  assertUnchecked(model, scoped, scalars);
  return scoped;
}

function scopeCreate(
  model: string,
  args: Args,
  workspaceId: string,
  scalars: ReadonlySet<string>,
): Args {
  const { data } = args;
  const scoped = Array.isArray(data)
    ? data.map((item) => scopeCreateData(model, item, workspaceId, scalars))
    : scopeCreateData(model, data, workspaceId, scalars);
  return { ...args, data: scoped };
}

function scopeUpsert(
  model: string,
  args: Args,
  workspaceId: string,
  scalars: ReadonlySet<string>,
): Args {
  return {
    ...args,
    where: scopeWhere(args['where'], workspaceId),
    create: scopeCreateData(model, args['create'], workspaceId, scalars),
    update: scopeUpdateData(model, args['update'], workspaceId, scalars),
  };
}

/**
 * 테넌트 테이블 질의 인자에 actor의 workspaceId를 강제한다.
 * 조회 · 수정 · 삭제는 where에, 생성은 data에 넣고, 다른 workspaceId · 관계 입력 · 모르는 연산은 거부한다.
 * 전역 테이블(user · session 등)은 그대로 둔다.
 */
export function scopeArgs<T>(
  model: string,
  operation: string,
  args: T,
  workspaceId: string,
): T {
  const scalars = TENANT_SCALARS[model];
  if (scalars === undefined) {
    return args;
  }
  const input = asArgs(args);
  if (READ_OPERATIONS.has(operation)) {
    return { ...input, where: scopeWhere(input['where'], workspaceId) } as T;
  }
  if (CREATE_OPERATIONS.has(operation)) {
    return scopeCreate(model, input, workspaceId, scalars) as T;
  }
  if (UPDATE_OPERATIONS.has(operation)) {
    const data = scopeUpdateData(model, input['data'], workspaceId, scalars);
    return {
      ...input,
      where: scopeWhere(input['where'], workspaceId),
      data,
    } as T;
  }
  if (operation === UPSERT) {
    return scopeUpsert(model, input, workspaceId, scalars) as T;
  }
  throw new Error(
    `${model}.${operation}는 테넌트 범위 클라이언트에서 지원하지 않는 연산이다.`,
  );
}
