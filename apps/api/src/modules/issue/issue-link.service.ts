import { Inject, Injectable } from '@nestjs/common';
import {
  type AddIssueLinkInput,
  DEV_DOC_DOCUMENT_TYPE,
  type DevDocParam,
  IssueLinkTargetKind,
  type IssueLinkTargetInput,
  type IssueLink,
  type IssueLinkList,
  type IssueLinkParam,
  type IssueParam,
  issueKey,
  type LinkedIssueList,
  parseGitHubLink,
  SseOp,
} from '@polaris/schema';
import { notFoundError } from '@/common/errors/app-error.ts';
import { isUniqueViolation, type TenantClient } from '@/infra/prisma/index.ts';
import { issueChanged, RealtimeBus } from '@/infra/realtime/index.ts';
import { PullRequestReader } from '@/modules/github/pull-request-reader.service.ts';
import { readPullRequests } from '@/modules/github/pull-request-view.ts';
import {
  BRANCH_LINK_SELECT,
  LINK_SELECT,
  toBranchLink,
  toIssueLink,
} from '@/modules/issue/issue-link-view.ts';
import { findIssueRow } from '@/modules/issue/issue-read.ts';
import { type IssueContext, IssueScope } from '@/modules/issue/issue-scope.ts';

const TARGET_NOT_FOUND = '연결할 대상을 찾을 수 없습니다.';
const LINK_NOT_FOUND = '연결을 찾을 수 없습니다.';
const DEV_DOC_NOT_FOUND = '개발 문서를 찾을 수 없습니다.';

interface LinkScope extends IssueContext {
  issue: { id: string; number: number };
}

/** issue_link에 넣을 대상 칸(정확히 하나) */
type LinkData =
  | { devDocId: string }
  | { anchorId: string }
  | { externalKind: 'github_pr' | 'github_issue'; url: string };

/** 연결 대상이 이 프로젝트의 살아 있는 것인지 보고 저장 칸으로 바꾼다 */
async function linkData(
  tenant: TenantClient,
  projectId: string,
  input: Exclude<
    IssueLinkTargetInput,
    { kind: typeof IssueLinkTargetKind.Branch }
  >,
): Promise<LinkData> {
  if (input.kind === IssueLinkTargetKind.GitHub) {
    const parsed = parseGitHubLink(input.url);
    if (!parsed) {
      throw notFoundError(TARGET_NOT_FOUND);
    }
    return { externalKind: parsed.kind, url: parsed.url };
  }
  const found =
    input.kind === IssueLinkTargetKind.DevDoc
      ? await tenant.devDoc.findFirst({
          where: { id: input.devDocId, projectId, deletedAt: null },
          select: { id: true },
        })
      : await tenant.anchor.findFirst({
          where: {
            ...input.anchor,
            deleted: false,
            document: { projectId, type: { not: DEV_DOC_DOCUMENT_TYPE } },
          },
          select: { id: true },
        });
  if (!found) {
    throw notFoundError(TARGET_NOT_FOUND);
  }
  return input.kind === IssueLinkTargetKind.DevDoc
    ? { devDocId: found.id }
    : { anchorId: found.id };
}

/**
 * 이슈 연결(I-9): 개발 문서 · 기획 항목 · GitHub PR/이슈는 issue_link, 브랜치 폴더는 issue_branch.
 * 같은 대상을 다시 이으면 있는 연결을 돌려준다(유일 제약). 개발 문서 쪽 `이슈` 줄은 이 저장을 역조회한다
 */
@Injectable()
export class IssueLinkService {
  private readonly scope: IssueScope;
  private readonly events: RealtimeBus;
  private readonly pullRequests: PullRequestReader;

  constructor(
    @Inject(IssueScope) scope: IssueScope,
    @Inject(RealtimeBus) events: RealtimeBus,
    @Inject(PullRequestReader) pullRequests: PullRequestReader,
  ) {
    this.scope = scope;
    this.events = events;
    this.pullRequests = pullRequests;
  }

  async list(userId: string, params: IssueParam): Promise<IssueLinkList> {
    return { items: await this.items(await this.resolve(userId, params)) };
  }

  async add(
    userId: string,
    params: IssueParam,
    { target: input }: AddIssueLinkInput,
  ): Promise<IssueLink> {
    const scope = await this.resolve(userId, params, 'issue.edit');
    const { tenant, project, actor, issue } = scope;
    let linkId: string;
    if (input.kind === IssueLinkTargetKind.Branch) {
      const branch = await tenant.devBranch.findFirst({
        where: { id: input.devBranchId, projectId: project.id },
        select: { id: true },
      });
      if (!branch) {
        throw notFoundError(TARGET_NOT_FOUND);
      }
      await tenant.issueBranch.createMany({
        data: [
          {
            workspaceId: actor.workspaceId,
            issueId: issue.id,
            devBranchId: branch.id,
          },
        ],
        skipDuplicates: true,
      });
      linkId = branch.id;
    } else {
      const data = await linkData(tenant, project.id, input);
      linkId = await this.insert(scope, data);
      if ('url' in data) {
        this.pullRequests.fillLater(
          {
            workspaceId: actor.workspaceId,
            projectId: project.id,
            urls: [data.url],
          },
          () => this.publish(scope),
        );
      }
    }
    this.publish(scope);
    const added = (await this.items(scope)).find(({ id }) => id === linkId);
    if (!added) {
      throw notFoundError(LINK_NOT_FOUND);
    }
    return added;
  }

  /** 연결 하나 떼기. 브랜치 폴더는 폴더 id로 뗀다 */
  async remove(
    userId: string,
    { linkId, ...params }: IssueLinkParam,
  ): Promise<void> {
    const scope = await this.resolve(userId, params, 'issue.edit');
    const { tenant, issue } = scope;
    const [links, branches] = await tenant.$transaction([
      tenant.issueLink.deleteMany({ where: { id: linkId, issueId: issue.id } }),
      tenant.issueBranch.deleteMany({
        where: { devBranchId: linkId, issueId: issue.id },
      }),
    ]);
    if (links.count + branches.count === 0) {
      throw notFoundError(LINK_NOT_FOUND);
    }
    this.publish(scope);
  }

  /** 개발 문서 속성 `이슈` 줄(I-9): 이 문서를 이었거나 이 문서의 브랜치 폴더를 이은 살아 있는 이슈 */
  async linkedIssues(
    userId: string,
    { devDocId, ...params }: DevDocParam,
  ): Promise<LinkedIssueList> {
    const { tenant, project } = await this.scope.resolve(userId, params);
    const doc = await tenant.devDoc.findFirst({
      where: { id: devDocId, projectId: project.id, deletedAt: null },
      select: { id: true, branchId: true },
    });
    if (!doc) {
      throw notFoundError(DEV_DOC_NOT_FOUND);
    }
    const rows = await tenant.issue.findMany({
      where: {
        projectId: project.id,
        deletedAt: null,
        OR: [
          { links: { some: { devDocId: doc.id } } },
          ...(doc.branchId === null
            ? []
            : [{ branches: { some: { devBranchId: doc.branchId } } }]),
        ],
      },
      orderBy: { number: 'asc' },
      select: { number: true, title: true, status: true },
    });
    return {
      items: rows.map((row) => ({
        ...row,
        key: issueKey(project.key, row.number),
      })),
    };
  }

  private async resolve(
    userId: string,
    params: IssueParam,
    action?: 'issue.edit',
  ): Promise<LinkScope> {
    const context = await this.scope.resolve(userId, params, action);
    const issue = await findIssueRow(
      context.tenant,
      context.project.id,
      params.number,
    );
    return { ...context, issue: { id: issue.id, number: params.number } };
  }

  /** issue_link에 넣는다. 이미 있으면(유일 제약) 있는 연결 id */
  private async insert(
    { tenant, actor, issue }: LinkScope,
    data: LinkData,
  ): Promise<string> {
    try {
      const created = await tenant.issueLink.create({
        data: {
          workspaceId: actor.workspaceId,
          issueId: issue.id,
          createdBy: actor.userId,
          ...data,
        },
        select: { id: true },
      });
      return created.id;
    } catch (error) {
      if (!isUniqueViolation(error)) {
        throw error;
      }
      const existing = await tenant.issueLink.findFirstOrThrow({
        where: { issueId: issue.id, ...data },
        select: { id: true },
      });
      return existing.id;
    }
  }

  /** 연결 전부: 브랜치 폴더 → 개발 문서 · 기획 · GitHub(만든 순서) */
  private async items({ tenant, project, issue }: LinkScope) {
    const [branches, links] = await Promise.all([
      tenant.issueBranch.findMany({
        where: { issueId: issue.id },
        select: BRANCH_LINK_SELECT,
        orderBy: { devBranch: { name: 'asc' } },
      }),
      tenant.issueLink.findMany({
        where: { issueId: issue.id },
        select: LINK_SELECT,
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      }),
    ]);
    const pullRequests = await readPullRequests(
      tenant,
      project.id,
      links.flatMap(({ url }) => url ?? []),
    );
    const ref = { projectKey: project.key, number: issue.number };
    return [
      ...branches.map((row) => toBranchLink(row, ref)),
      ...links.flatMap((row) => toIssueLink(row, pullRequests) ?? []),
    ];
  }

  private publish({ actor, project, issue }: LinkScope): void {
    this.events.publish(
      actor.workspaceId,
      issueChanged(project.id, issue.id, SseOp.enum.updated),
    );
  }
}
