import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  ErrorCode,
  issueKey,
  parseIssueKey,
  type StatusUpdateItem,
} from '@polaris/schema';
import { AppError, notFoundError } from '@/common/errors/app-error.ts';
import { Database, type TenantClient } from '@/infra/prisma/index.ts';
import { issueNotFound } from '@/modules/issue/issue-errors.ts';
import {
  loadWorkContextIssues,
  type WorkContextIssue,
} from '@/modules/issue/issue-work-context-issues.ts';
import {
  dedupePlanningItems,
  loadDocPlanningItems,
  loadWorkContextBranchDocs,
  loadWorkContextUpdates,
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
  issues: WorkContextIssue[];
  lastHandoff: StatusUpdateItem | null;
  recentUpdates: StatusUpdateItem[];
  branchDocs: WorkContextBranchDoc[];
  linkedPlanningItems: WorkContextPlanningItem[];
}

interface LoadTarget {
  projects: ProjectLite[];
  issueIds: readonly string[];
  branchIds: readonly string[];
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

  constructor(
    @Inject(Database) db: Database,
    @Inject(WorkspaceAccess) access: WorkspaceAccess,
  ) {
    this.db = db;
    this.access = access;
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
      ? this.byIssueKey(tenant, input)
      : this.byBranch(tenant, input);
  }

  private async byIssueKey(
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
    const row = await tenant.issue.findFirst({
      where: { projectId: project.id, number: parsed.number, deletedAt: null },
      select: { id: true, branches: { select: { devBranchId: true } } },
    });
    if (!row) {
      throw issueNotFound();
    }
    const context = await this.load(tenant, {
      projects: [project],
      issueIds: [row.id],
      branchIds: row.branches.map(({ devBranchId }) => devBranchId),
    });
    // 찾은 뒤 읽기 전에 지워졌다
    if (context.issues.length === 0) {
      throw issueNotFound();
    }
    return {
      query: {
        branch: input.branch ?? null,
        issueKey: issueKey(project.key, parsed.number),
        projectKey: project.key,
      },
      ...context,
    };
  }

  private async byBranch(
    tenant: TenantClient,
    input: WorkContextInput,
  ): Promise<WorkContextResult> {
    const branchName = input.branch ?? '';
    const projects = await this.resolveScopeProjects(tenant, input);
    const inScope = { in: projects.map(({ id }) => id) };
    const branches = await tenant.devBranch.findMany({
      where: {
        projectId: inScope,
        OR: [{ name: branchName }, { slug: branchName }],
      },
      select: {
        id: true,
        issues: {
          where: { issue: { deletedAt: null, projectId: inScope } },
          select: { issueId: true },
        },
      },
    });
    const linkedIds = [
      ...new Set(
        branches.flatMap(({ issues }) => issues.map(({ issueId }) => issueId)),
      ),
    ];
    return {
      query: {
        branch: branchName,
        issueKey: null,
        projectKey: input.projectKey ?? null,
      },
      ...(await this.load(tenant, {
        projects,
        issueIds:
          linkedIds.length > 0
            ? linkedIds
            : await this.issueIdsFromName(tenant, branchName, projects),
        branchIds: branches.map(({ id }) => id),
      })),
    };
  }

  /** 이슈 · 기록 · 브랜치 문서 · 기획 항목. 권한은 projects를 정할 때 이미 확인했다 */
  private async load(
    tenant: TenantClient,
    { projects, issueIds, branchIds }: LoadTarget,
  ): Promise<Omit<WorkContextResult, 'query'>> {
    const [{ issues, planningItems, updates }, branchDocs] = await Promise.all([
      this.loadIssues(tenant, projects, issueIds),
      loadWorkContextBranchDocs(tenant, projects, branchIds),
    ]);
    const docItems = await loadDocPlanningItems(
      tenant,
      branchDocs.map(({ devDocId }) => devDocId),
    );
    return {
      projects,
      issues,
      lastHandoff: updates.lastHandoff,
      recentUpdates: updates.recentUpdates,
      branchDocs,
      linkedPlanningItems: dedupePlanningItems([...planningItems, ...docItems]),
    };
  }

  /** 기록은 실제로 읽힌 이슈의 것만 읽는다. 그 사이 지워진 이슈의 기록이 남지 않게 한다 */
  private async loadIssues(
    tenant: TenantClient,
    projects: readonly ProjectLite[],
    issueIds: readonly string[],
  ) {
    const loaded = await loadWorkContextIssues(tenant, projects, issueIds);
    const updates = await loadWorkContextUpdates(
      tenant,
      loaded.issues.map(({ issue }) => issue.id),
    );
    return { ...loaded, updates };
  }

  /** 이어진 이슈가 없으면 브랜치 이름 속 이슈 키로 찾는다 */
  private async issueIdsFromName(
    tenant: TenantClient,
    branchName: string,
    projects: readonly ProjectLite[],
  ): Promise<string[]> {
    const match = ISSUE_KEY_IN_BRANCH.exec(branchName.toUpperCase());
    const parsed = match ? parseIssueKey(match[0]) : null;
    const project =
      parsed && projects.find(({ key }) => key === parsed.projectKey);
    if (!project) {
      return [];
    }
    const row = await tenant.issue.findFirst({
      where: { projectId: project.id, number: parsed.number, deletedAt: null },
      select: { id: true },
    });
    return row ? [row.id] : [];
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
