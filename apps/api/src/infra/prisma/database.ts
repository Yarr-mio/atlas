import { Inject, Injectable } from '@nestjs/common';
import {
  type AnchorSearchInput,
  type AnchorSearchRow,
  searchAnchors,
} from '@/infra/prisma/anchor-search.ts';
import {
  type DevDocSearchInput,
  type DevDocSearchRow,
  searchDevDocs,
} from '@/infra/prisma/dev-doc-search.ts';
import { deleteExpiredOAuthGrants } from '@/infra/prisma/expired-grants.ts';
import type { PrismaClient } from '@/infra/prisma/generated/client.ts';
import { WorkspaceRole } from '@/infra/prisma/generated/enums.ts';
import { PrismaService } from '@/infra/prisma/prisma.service.ts';
import {
  scopeToWorkspace,
  type TenantClient,
} from '@/infra/prisma/tenant-client.ts';

/** 워크스페이스 밖 전역 테이블 */
export type GlobalClient = Pick<
  PrismaClient,
  | 'user'
  | 'authIdentity'
  | 'session'
  | 'emailLoginCode'
  | 'workspace'
  | 'oAuthClient'
  | '$transaction'
>;

const WORKSPACE_FIELDS = { id: true, slug: true, name: true } as const;

/** 팀 행의 보여 주는 칸 */
export interface WorkspaceRow {
  id: string;
  slug: string;
  name: string;
}

/** 한 사람의 한 팀 멤버십 */
export interface MembershipRow {
  workspace: WorkspaceRow;
  role: WorkspaceRole;
}

/**
 * 모듈 서비스가 쓰는 유일한 DB 입구 (ERD E-2, R-8).
 * 테넌트 범위 밖에서 팀 테이블을 건너는 읽기 · 쓰기는 아래 이름 있는 함수로만 한다(허용 목록, docs/permissions.md)
 */
@Injectable()
export class Database {
  private readonly prisma: PrismaService;

  constructor(@Inject(PrismaService) prisma: PrismaService) {
    this.prisma = prisma;
  }

  get global(): GlobalClient {
    return this.prisma;
  }

  /** workspaceId는 요청 URL · 세션으로 확정한 actor의 워크스페이스만 넘긴다 */
  tenant(workspaceId: string): TenantClient {
    return scopeToWorkspace(this.prisma, workspaceId);
  }

  /** 팀 주소 + 사용자 → 멤버십. actor를 정하기 전이라 팀 범위가 없다 */
  async membership(
    slug: string,
    userId: string,
  ): Promise<MembershipRow | null> {
    const workspace = await this.prisma.workspace.findUnique({
      where: { slug },
      select: {
        ...WORKSPACE_FIELDS,
        members: { where: { userId }, select: { role: true } },
      },
    });
    const member = workspace?.members[0];
    if (!workspace || !member) {
      return null;
    }
    const { id, name } = workspace;
    return { workspace: { id, slug: workspace.slug, name }, role: member.role };
  }

  /** 내 팀 목록. 여러 팀을 건너므로 팀 범위가 없다 */
  async memberships(userId: string): Promise<MembershipRow[]> {
    return this.prisma.workspaceMember.findMany({
      where: { userId },
      orderBy: { createdAt: 'asc' },
      select: { role: true, workspace: { select: WORKSPACE_FIELDS } },
    });
  }

  /** 새 팀과 만든 사람의 owner 멤버십을 한 쓰기로 만든다. 팀 id가 아직 없어 팀 범위를 쓸 수 없다 */
  async createWorkspaceWithOwner(
    team: { slug: string; name: string },
    userId: string,
  ): Promise<WorkspaceRow> {
    return this.prisma.workspace.create({
      data: {
        ...team,
        members: { create: { userId, role: WorkspaceRole.owner } },
      },
      select: WORKSPACE_FIELDS,
    });
  }

  /** 초대 토큰 해시 → 팀 id. 토큰만으로는 팀을 모른다(초대 행은 그 뒤 팀 범위로 읽는다) */
  async inviteWorkspace(tokenHash: string): Promise<string | null> {
    const row = await this.prisma.workspaceInvite.findFirst({
      where: { tokenHash },
      select: { workspaceId: true },
    });
    return row?.workspaceId ?? null;
  }

  /** 에이전트 토큰 해시 → 팀 id. 토큰만으로는 팀을 모른다(부여 행은 그 뒤 팀 범위로 읽는다) */
  async agentGrantWorkspace(tokenHash: string): Promise<string | null> {
    const row = await this.prisma.agentGrant.findUnique({
      where: { tokenHash },
      select: { workspaceId: true },
    });
    return row?.workspaceId ?? null;
  }

  /** 에이전트 리프레시 토큰 해시 → 팀 id. 토큰만으로는 팀을 모른다 */
  async agentGrantWorkspaceByRefresh(
    refreshHash: string,
  ): Promise<string | null> {
    const row = await this.prisma.agentGrant.findUnique({
      where: { refreshHash },
      select: { workspaceId: true },
    });
    return row?.workspaceId ?? null;
  }

  /** OAuth 인가 코드 해시 → 팀 id. 코드만으로는 팀을 모른다 */
  async oauthAuthCodeWorkspace(codeHash: string): Promise<string | null> {
    const row = await this.prisma.oAuthAuthCode.findUnique({
      where: { codeHash },
      select: { workspaceId: true },
    });
    return row?.workspaceId ?? null;
  }

  /** before 이전에 만료된 인가 코드를 모든 팀에서 지운다(테넌트 범위 밖 쓰기, OAuth 정리 전용) */
  async deleteExpiredOAuthCodes(before: Date): Promise<number> {
    const { count } = await this.prisma.oAuthAuthCode.deleteMany({
      where: { expiresAt: { lt: before } },
    });
    return count;
  }

  /** before 이전에 만료된 OAuth 토큰을 모든 팀에서 지운다(테넌트 범위 밖 쓰기, OAuth 정리 전용). 한 일이 남은 토큰은 둔다 */
  async deleteExpiredOAuthGrants(before: Date): Promise<number> {
    return deleteExpiredOAuthGrants(this.prisma, before);
  }

  /** 내 에이전트 자격 목록(여러 팀을 건너므로 팀 범위 밖 조회) */
  async myAgentGrants(userId: string) {
    return this.prisma.agentGrant.findMany({
      where: { userId, revokedAt: null },
      orderBy: { createdAt: 'desc' },
      include: { workspace: { select: WORKSPACE_FIELDS } },
    });
  }

  /** 개인 설정에서 폐기하기 전에 자격 id + 소유자 → 소속 팀 id를 찾는다 */
  async myAgentGrantWorkspace(
    userId: string,
    grantId: string,
  ): Promise<string | null> {
    const row = await this.prisma.agentGrant.findFirst({
      where: { id: grantId, userId, revokedAt: null },
      select: { workspaceId: true },
    });
    return row?.workspaceId ?? null;
  }

  /** 문서 id → 워크스페이스 id. 문서 연결 인증이 actor를 정하기 전에만 쓴다(테넌트 범위 밖 조회) */
  async documentWorkspace(documentId: string): Promise<string | null> {
    const row = await this.prisma.document.findUnique({
      where: { id: documentId },
      select: { workspaceId: true },
    });
    return row?.workspaceId ?? null;
  }

  /** QA 건 id → 워크스페이스 id. TC 협업 연결 인증이 actor를 정하기 전에만 쓴다 */
  async qaCaseWorkspace(qaCaseId: string): Promise<string | null> {
    const row = await this.prisma.qaCase.findUnique({
      where: { id: qaCaseId },
      select: { workspaceId: true },
    });
    return row?.workspaceId ?? null;
  }

  /** 장애 리포트 id로 워크스페이스 id 조회, 협업 연결 인증이 actor를 정하기 전에만 사용 */
  async qaIncidentWorkspace(incidentId: string): Promise<string | null> {
    const row = await this.prisma.qaIncidentReport.findUnique({
      where: { id: incidentId },
      select: { workspaceId: true },
    });
    return row?.workspaceId ?? null;
  }

  /** before 이전에 휴지통에 들어간 항목의 팀. 30일 정리가 팀마다 테넌트 클라이언트로 지우기 전에만 쓴다(테넌트 범위 밖 조회) */
  async workspacesWithTrashBefore(before: Date): Promise<string[]> {
    const rows = await this.prisma.trashItem.findMany({
      where: { deletedAt: { lt: before } },
      distinct: ['workspaceId'],
      select: { workspaceId: true },
    });
    return rows.map((row) => row.workspaceId);
  }

  /** before 이전에 해결된 받은함 행이 있는 팀. 90일 정리가 팀마다 테넌트 클라이언트로 지우기 전에만 쓴다(테넌트 범위 밖 조회) */
  async workspacesWithInboxResolvedBefore(before: Date): Promise<string[]> {
    const rows = await this.prisma.inboxItem.findMany({
      where: { resolvedAt: { lt: before } },
      distinct: ['workspaceId'],
      select: { workspaceId: true },
    });
    return rows.map((row) => row.workspaceId);
  }

  /** 메일을 보내야 하는데 아직 안 보낸 받은함 행(시도 수 maxAttempts 미만)이 있는 팀. 예약 발송이 팀마다 테넌트 클라이언트로 보내기 전에만 쓴다(테넌트 범위 밖 조회) */
  async workspacesWithPendingInboxMail(maxAttempts: number): Promise<string[]> {
    const rows = await this.prisma.inboxItem.findMany({
      where: {
        emailRequired: true,
        emailSentAt: null,
        emailAttempts: { lt: maxAttempts },
      },
      distinct: ['workspaceId'],
      select: { workspaceId: true },
    });
    return rows.map((row) => row.workspaceId);
  }

  /** GitHub App 연결 요청 state 해시 → 팀 id. state만으로는 팀을 모른다(요청 행은 그 뒤 팀 범위로 읽는다) */
  async githubConnectWorkspace(stateHash: string): Promise<string | null> {
    const row = await this.prisma.gitHubConnectRequest.findUnique({
      where: { stateHash },
      select: { workspaceId: true },
    });
    return row?.workspaceId ?? null;
  }

  /** GitHub App 설치 id → 그 설치로 이은 레포가 있는 팀. 웹훅이 팀마다 테넌트 클라이언트로 반영하기 전에만 쓴다(테넌트 범위 밖 조회) */
  async workspacesWithGitHubInstallation(
    installationId: bigint,
  ): Promise<string[]> {
    const rows = await this.prisma.projectRepository.findMany({
      where: { installationId, deletedAt: null },
      distinct: ['workspaceId'],
      select: { workspaceId: true },
    });
    return rows.map((row) => row.workspaceId);
  }

  /** ⌘K 항목 검색(P-8). 원시 SQL이 workspace_id 조건을 직접 건다 */
  async searchAnchors(input: AnchorSearchInput): Promise<AnchorSearchRow[]> {
    return searchAnchors(this.prisma, input);
  }

  /** ⌘K 개발 문서 검색(W11-06). 원시 SQL이 workspace_id 조건을 직접 건다 */
  async searchDevDocs(input: DevDocSearchInput): Promise<DevDocSearchRow[]> {
    return searchDevDocs(this.prisma, input);
  }
}
