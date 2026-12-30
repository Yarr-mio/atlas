import { Inject, Injectable } from '@nestjs/common';
import {
  AgentScope,
  type QaBugDetail,
  type QaBugListQuery,
} from '@polaris/schema';
import type { McpPrincipal } from '@/mcp/core/mcp-principal.ts';
import { qaBugFor } from '@/mcp/core/write-receipt.ts';
import type {
  McpToolDefinition,
  McpToolGroup,
  McpToolResult,
} from '@/mcp/core/mcp-tool.ts';
import { McpToolGuard } from '@/mcp/core/mcp-tool-guard.ts';
import {
  CreateQaBugDraftToolInput,
  GetQaBugReportInput,
  ListQaBugReportsInput,
  QA_BUG_DRAFT_FIELD_GUIDE,
  toCreateQaBugDraftPayload,
} from '@/mcp/core/qa-bug-tool-schemas.ts';
import {
  capBugReportPage,
  resolveBugTargetSeq,
  sliceBugDetailActivities,
} from '@/mcp/core/qa-format.ts';
import { QaBugDetailService } from '@/modules/qa-case/qa-bug-detail.service.ts';
import { QaBugService } from '@/modules/qa-case/qa-bug.service.ts';

function toListQuery(input: ListQaBugReportsInput): QaBugListQuery {
  return {
    ...(input.qaCaseId === undefined ? {} : { qaCaseId: input.qaCaseId }),
    ...(input.status === undefined ? {} : { status: input.status }),
    ...(input.filter === undefined ? {} : { filter: input.filter }),
    ...(input.assigneeId === undefined ? {} : { assigneeId: input.assigneeId }),
    ...(input.tcRowId === undefined ? {} : { tcRowId: input.tcRowId }),
  };
}

/** QA 버그 리포트 목록/상세 조회 및 초안(drafting) 생성 MCP 도구 묶음(W14-10) */
@Injectable()
export class QaBugTools implements McpToolGroup {
  private readonly guard: McpToolGuard;
  private readonly qaBugs: QaBugService;
  private readonly qaBugDetails: QaBugDetailService;

  constructor(
    @Inject(McpToolGuard) guard: McpToolGuard,
    @Inject(QaBugService) qaBugs: QaBugService,
    @Inject(QaBugDetailService) qaBugDetails: QaBugDetailService,
  ) {
    this.guard = guard;
    this.qaBugs = qaBugs;
    this.qaBugDetails = qaBugDetails;
  }

  definitions(): readonly McpToolDefinition[] {
    return [
      {
        name: 'list_qa_bug_reports',
        title: 'QA 버그 리포트 목록 조회',
        description:
          '프로젝트 내 QA 버그 리포트(BUG-{seq}) 목록을 QA 건 · TC 행 · 상태 · 담당자 · open/all 필터로 분할 조회합니다(응답 약 2만 토큰 제한).',
        inputSchema: ListQaBugReportsInput,
        readOnly: true,
        execute: (principal, args) => this.runListQaBugReports(principal, args),
      },
      {
        name: 'get_qa_bug_report',
        title: 'QA 버그 리포트 상세 조회',
        description:
          'bugId, seq 또는 bugKey(예: BUG-1)로 버그 리포트 상세(재현 정보 · 연결 · 해결 회차 · 활동 기록)를 조회합니다. 활동 기록은 activityOffset · activityLimit으로 분할 조회됩니다(응답 약 2만 토큰 제한).',
        inputSchema: GetQaBugReportInput,
        readOnly: true,
        execute: (principal, args) => this.runGetQaBugReport(principal, args),
      },
      {
        name: 'create_qa_bug_report_draft',
        title: 'QA 버그 리포트 초안 생성',
        description: `qa:write 권한으로 버그(bug) · 개선 제안(improvement) 리포트의 초안(drafting)만 생성합니다. 종류별 전용 필드(${QA_BUG_DRAFT_FIELD_GUIDE})는 해당 kind에만 쓸 수 있습니다. 장애는 웹의 장애 리포트 메뉴에서 작성합니다. 초안은 작성자(토큰 주인)만 볼 수 있고, 정식 등록은 작성자가 확인한 뒤 웹이나 submit_qa_bug_report로 합니다.`,
        inputSchema: CreateQaBugDraftToolInput,
        readOnly: false,
        execute: (principal, args) =>
          this.runCreateQaBugReportDraft(principal, args),
      },
    ];
  }

  async runListQaBugReports(
    principal: McpPrincipal,
    rawArgs: unknown,
  ): Promise<McpToolResult<unknown>> {
    const denied = await this.guard.checkRead(principal);
    if (denied) {
      return denied;
    }
    return this.guard.run(async () => {
      const input = ListQaBugReportsInput.parse(rawArgs);
      const resolved = await this.guard.resolveProject(
        principal,
        input.projectKey,
      );
      if (!resolved.ok) {
        return resolved;
      }
      const result = await this.qaBugs.listPage(
        principal.actor.userId,
        { ws: principal.actor.slug, projectKey: resolved.project.key },
        toListQuery(input),
        { offset: input.offset, limit: input.limit },
      );
      const page = capBugReportPage({
        total: result.total,
        offset: input.offset,
        items: result.items,
      });
      const guidance = page.hasMore
        ? [`다음 리포트는 offset=${page.nextOffset}으로 다시 호출하세요.`]
        : ['상세 기록은 get_qa_bug_report(bugKey 또는 bugId)로 조회하세요.'];
      return {
        ok: true,
        data: { projectKey: resolved.project.key, ...page, guidance },
      };
    });
  }

  async runGetQaBugReport(
    principal: McpPrincipal,
    rawArgs: unknown,
  ): Promise<McpToolResult<unknown>> {
    const denied = await this.guard.checkRead(principal);
    if (denied) {
      return denied;
    }
    return this.guard.run(async () => {
      const input = GetQaBugReportInput.parse(rawArgs);
      const resolved = await this.guard.resolveProject(
        principal,
        input.projectKey,
      );
      if (!resolved.ok) {
        return resolved;
      }
      const report = await this.loadBugDetail(
        principal,
        resolved.project.key,
        input,
      );
      if (!report) {
        return {
          ok: false,
          code: 'agent.invalid_input',
          message: 'bugId, seq 또는 bugKey(예: BUG-1) 중 하나가 필요합니다.',
        };
      }
      const sliced = sliceBugDetailActivities(
        report,
        input.activityOffset,
        input.activityLimit,
      );
      const guidance = [
        ...(sliced.activitiesPage.hasMore
          ? [
              `다음 활동 기록은 activityOffset=${sliced.activitiesPage.nextOffset}로 다시 호출하세요.`,
            ]
          : []),
        '담당 개발자라면 start_qa_bug_fix · record_qa_bug_fix · request_qa_bug_repro로 처리하고, 댓글은 create_qa_bug_comment로 남기세요.',
        '정식 등록 · 담당 · 심각도 · 보류는 사용자의 확인을 받은 뒤 도구로 처리하고, 재검증과 완료 처리는 웹에서 하도록 안내하세요.',
      ];
      return {
        ok: true,
        data: {
          report: sliced.report,
          activitiesPage: sliced.activitiesPage,
          guidance,
        },
      };
    });
  }

  async runCreateQaBugReportDraft(
    principal: McpPrincipal,
    rawArgs: unknown,
  ): Promise<McpToolResult<unknown>> {
    const denied = await this.guard.checkWrite(
      principal,
      AgentScope.enum['qa:write'],
    );
    if (denied) {
      return denied;
    }
    return this.guard.run(async () => {
      const input = CreateQaBugDraftToolInput.parse(rawArgs);
      const resolved = await this.guard.resolveProject(
        principal,
        input.projectKey,
      );
      if (!resolved.ok) {
        return resolved;
      }
      const payload = toCreateQaBugDraftPayload(input);
      const report = await this.qaBugs.create(
        principal.actor.userId,
        principal.actor.slug,
        resolved.project.key,
        payload,
      );
      return {
        ok: true,
        data: {
          bugId: report.id,
          report: qaBugFor(principal, report),
          guidance: [
            '버그 리포트 초안(drafting)이 생성되었습니다. 이 초안은 작성자(토큰 주인)에게만 보입니다.',
            '초안 내용을 사용자에게 보여 주세요. 고칠 때는 update_qa_bug_report_draft, 사용자가 확인한 뒤 올릴 때는 submit_qa_bug_report를 사용하세요. 웹에서는 버그 리포트 목록의 필터를 "상태: 작성 중"으로 바꾸면 초안이 보입니다.',
          ],
        },
      };
    });
  }

  private async loadBugDetail(
    principal: McpPrincipal,
    projectKey: string,
    input: GetQaBugReportInput,
  ): Promise<QaBugDetail | null> {
    const { userId, slug } = principal.actor;
    if (input.bugId) {
      return this.qaBugDetails.get(userId, slug, projectKey, input.bugId);
    }
    const seq = resolveBugTargetSeq(input);
    if (seq === null) {
      return null;
    }
    return this.qaBugDetails.getBySeq(userId, slug, projectKey, seq);
  }
}
