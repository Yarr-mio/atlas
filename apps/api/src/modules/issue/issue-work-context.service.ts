import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  ErrorCode,
  type IssueDetail,
  type IssueLink,
  IssueLinkTargetKind,
  parseIssueKey,
  type StatusUpdateItem,
} from '@polaris/schema';
import { AppError, notFoundError } from '@/common/errors/app-error.ts';
import { Database, type TenantClient } from '@/infra/prisma/index.ts';
import { IssueLinkService } from '@/modules/issue/issue-link.service.ts';
import { findIssueDetail } from '@/modules/issue/issue-read.ts';
import {
  collectBranchRefs,
  dedupePlanningItems,
  loadWorkContextBranchDocs,
  loadWorkContextPlanningItems,
  loadWorkContextUpdates,
  type MatchedIssueRef,
  type ProjectLite,
  type WorkContextBranchDoc,
  type WorkContextPlanningItem,
} from '@/modules/issue/issue-work-context-queries.ts';
import { WorkspaceAccess } from '@/modules/workspace/workspace-access.service.ts';

export type { WorkContextBranchDoc, WorkContextPlanningItem };

const ISSUE_KEY_IN_BRANCH = /[A-Z][A-Z0-9]{1,9}-[1-9][0-9]*/;
const INVALID_QUERY = 'branch 또는 issueKey 중 하나는 필요합니다.';
const INVALID_ISSUE_KEY = '이슈 키 형식이 올바르지 않습니다.';
const PROJECT_FORBIDDEN = '이 토큰은 해당 프로젝트에 접근할 수 없습니다.';
const PROJECT_NOT_FOUND = '프로젝트를 찾을 수 없습니다.';

export interface WorkContextInput {
  branch?: string;
  issueKey?: string;
  projectKey?: string;
  allowedProjectIds: ReadonlySet<string>;
}

export interface WorkContextResult {
  query: {
    branch: string | null;
    issueKey: string | null;
    projectKey: string | null;
  };
  projects: { id: string; key: string; name: string }[];
  issues: { issue: IssueDetail; links: IssueLink[] }[];
  lastHandoff: StatusUpdateItem | null;
  recentUpdates: StatusUpdateItem[];
  branchDocs: WorkContextBranchDoc[];
  linkedPlanningItems: WorkContextPlanningItem[];
}

function isAllowed(
  allowedProjectIds: ReadonlySet<string>,
  projectId: string,
): boolean {
  return allowedProjectIds.size === 0 || allowedProjectIds.has(projectId);
}

function assertQuery(input: WorkContextInput): void {
  if (!input.branch && !input.issueKey) {
    throw new AppError(
      ErrorCode.RequestInvalid,
      HttpStatus.BAD_REQUEST,
      INVALID_QUERY,
    );
  }
}

/** branch 또는 issueKey 기준 이슈 · 마지막 인계 · 브랜치 문서 · 연결 기획 항목 통합 조회(MCP W14-03) */
@Injectable()
export class IssueWorkContextService {
  private readonly db: Database;
  private readonly access: WorkspaceAccess;
  private readonly issueLinks: IssueLinkService;

  constructor(
    @Inject(Database) db: Database,
    @Inject(WorkspaceAccess) access: WorkspaceAccess,
    @Inject(IssueLinkService) issueLinks: IssueLinkService,
  ) {
    this.db = db;
    this.access = access;
    this.issueLinks = issueLinks;
  }

  async getWorkContext(
    userId: string,
    ws: string,
    input: WorkContextInput,
  ): Promise<WorkContextResult> {
    assertQuery(input);
    const actor = await this.access.actorFor(ws, userId);
    const tenant = this.db.tenant(actor.workspaceId);
    return input.issueKey
      ? this.byIssueKey(userId, ws, tenant, input)
      : this.byBranch(userId, ws, tenant, input);
  }

  private async byIssueKey(
    userId: string,
    ws: string,
    tenant: TenantClient,
    input: WorkContextInput,
  ): Promise<WorkContextResult> {
    const parsed = parseIssueKey(input.issueKey ?? '');
    if (!parsed) {
      throw new AppError(
        ErrorCode.RequestInvalid,
        HttpStatus.BAD_REQUEST,
        INVALID_ISSUE_KEY,
      );
    }
    const project = await this.resolveAllowedProject(
      tenant,
      parsed.projectKey,
      input.allowedProjectIds,
    );
    const detail = await findIssueDetail(tenant, project.id, parsed.number);
    const { items: links } = await this.issueLinks.list(userId, {
      ws,
      projectKey: project.key,
      number: parsed.number,
    });
    const branchIds = links
      .filter((link) => link.kind === IssueLinkTargetKind.Branch)
      .map((link) => link.id);
    const [updates, branchDocs, planning] = await Promise.all([
      loadWorkContextUpdates(tenant, [detail.id]),
      loadWorkContextBranchDocs(tenant, branchIds),
      loadWorkContextPlanningItems(tenant, [detail.id], []),
    ]);
    const extra = await loadWorkContextPlanningItems(
      tenant,
      [],
      branchDocs.map((doc) => doc.devDocId),
    );
    return {
      query: {
        branch: input.branch ?? null,
        issueKey: detail.key,
        projectKey: project.key,
      },
      projects: [project],
      issues: [{ issue: detail, links }],
      lastHandoff: updates.lastHandoff,
      recentUpdates: updates.recentUpdates,
      branchDocs,
      linkedPlanningItems: dedupePlanningItems([...planning, ...extra]),
    };
  }

  private async byBranch(
    userId: string,
    ws: string,
    tenant: TenantClient,
    input: WorkContextInput,
  ): Promise<WorkContextResult> {
    const branchName = input.branch ?? '';
    const scopeProjects = await this.resolveScopeProjects(tenant, input);
    const branches = await tenant.devBranch.findMany({
      where: {
        projectId: { in: scopeProjects.map((project) => project.id) },
        OR: [{ name: branchName }, { slug: branchName }],
      },
      select: {
        id: true,
        issues: {
          where: { issue: { deletedAt: null } },
          select: {
            issue: { select: { id: true, number: true, projectId: true } },
          },
        },
      },
    });
    const byId = new Map(scopeProjects.map((p) => [p.id, p]));
    const branchRefs = collectBranchRefs(branches, byId);
    const refs =
      branchRefs.length > 0
        ? branchRefs
        : await this.fallbackIssueFromBranch(tenant, branchName, byId);
    const [issues, branchDocs] = await Promise.all([
      this.loadIssuesWithLinks(userId, ws, tenant, refs),
      loadWorkContextBranchDocs(
        tenant,
        branches.map((b) => b.id),
      ),
    ]);
    const issueIds = refs.map((ref) => ref.id);
    const [updates, linkedPlanningItems] = await Promise.all([
      loadWorkContextUpdates(tenant, issueIds),
      loadWorkContextPlanningItems(
        tenant,
        issueIds,
        branchDocs.map((doc) => doc.devDocId),
      ),
    ]);
    return {
      query: {
        branch: branchName,
        issueKey: null,
        projectKey: input.projectKey ?? null,
      },
      projects: scopeProjects,
      issues,
      lastHandoff: updates.lastHandoff,
      recentUpdates: updates.recentUpdates,
      branchDocs,
      linkedPlanningItems,
    };
  }

  private async fallbackIssueFromBranch(
    tenant: TenantClient,
    branchName: string,
    byProjectId: ReadonlyMap<string, ProjectLite>,
  ): Promise<MatchedIssueRef[]> {
    const match = ISSUE_KEY_IN_BRANCH.exec(branchName.toUpperCase());
    const parsed = match ? parseIssueKey(match[0]) : null;
    const project = parsed
      ? [...byProjectId.values()].find((item) => item.key === parsed.projectKey)
      : undefined;
    if (!parsed || !project) {
      return [];
    }
    const row = await tenant.issue.findFirst({
      where: { projectId: project.id, number: parsed.number, deletedAt: null },
      select: { id: true, number: true },
    });
    return row ? [{ id: row.id, number: row.number, project }] : [];
  }

  private loadIssuesWithLinks(
    userId: string,
    ws: string,
    tenant: TenantClient,
    refs: readonly MatchedIssueRef[],
  ): Promise<{ issue: IssueDetail; links: IssueLink[] }[]> {
    return Promise.all(
      refs.map(async (ref) => {
        const [issue, { items: links }] = await Promise.all([
          findIssueDetail(tenant, ref.project.id, ref.number),
          this.issueLinks.list(userId, {
            ws,
            projectKey: ref.project.key,
            number: ref.number,
          }),
        ]);
        return { issue, links };
      }),
    );
  }

  private async resolveAllowedProject(
    tenant: TenantClient,
    projectKey: string,
    allowedProjectIds: ReadonlySet<string>,
  ): Promise<ProjectLite> {
    const project = await tenant.project.findFirst({
      where: { key: projectKey, deletedAt: null },
      select: { id: true, key: true, name: true },
    });
    if (!project) {
      throw notFoundError(PROJECT_NOT_FOUND);
    }
    if (!isAllowed(allowedProjectIds, project.id)) {
      throw new AppError(
        ErrorCode.AuthForbidden,
        HttpStatus.FORBIDDEN,
        PROJECT_FORBIDDEN,
      );
    }
    return project;
  }

  private async resolveScopeProjects(
    tenant: TenantClient,
    input: WorkContextInput,
  ): Promise<ProjectLite[]> {
    if (input.projectKey) {
      return [
        await this.resolveAllowedProject(
          tenant,
          input.projectKey,
          input.allowedProjectIds,
        ),
      ];
    }
    const rows = await tenant.project.findMany({
      where: { deletedAt: null },
      orderBy: { createdAt: 'asc' },
      select: { id: true, key: true, name: true },
    });
    return rows.filter((row) => isAllowed(input.allowedProjectIds, row.id));
  }
}
