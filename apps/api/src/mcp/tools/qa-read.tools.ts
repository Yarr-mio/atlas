import { Inject, Injectable } from '@nestjs/common';
import {
  ErrorCode,
  ProjectKey,
  QaCaseSeq,
  QaCaseStatus,
  type QaCase,
  type QaTcWorkbook,
} from '@polaris/schema';
import { z } from 'zod';
import { AppError } from '@/common/errors/app-error.ts';
import type { McpPrincipal } from '@/mcp/core/mcp-principal.ts';
import type {
  McpToolDefinition,
  McpToolGroup,
  McpToolResult,
} from '@/mcp/core/mcp-tool.ts';
import { McpToolGuard } from '@/mcp/core/mcp-tool-guard.ts';
import {
  resolveQaTargetSeq,
  sliceSheetRows,
  summarizeSheets,
  summarizeWorkbook,
} from '@/mcp/core/qa-format.ts';
import { QaCaseService } from '@/modules/qa-case/qa-case.service.ts';
import { QaTcService } from '@/modules/qa-case/qa-tc.service.ts';

const DEFAULT_ROW_LIMIT = 50;
const MAX_ROW_LIMIT = 200;

const ListQaCasesInput = z.object({
  projectKey: ProjectKey,
  status: QaCaseStatus.optional(),
  assigneeId: z.uuid().optional(),
});

const GetQaCaseInput = z.object({
  projectKey: ProjectKey,
  qaCaseId: z.uuid().optional(),
  seq: QaCaseSeq.optional(),
  qaKey: z.string().trim().min(1).optional(),
});

const ReadQaTcInput = z.object({
  projectKey: ProjectKey,
  qaCaseId: z.uuid(),
  sheetId: z.uuid().optional(),
  offset: z.number().int().min(0).default(0),
  limit: z.number().int().min(1).max(MAX_ROW_LIMIT).default(DEFAULT_ROW_LIMIT),
});

/** QA 건 목록/상세 및 Y.Doc TC 통합 문서 분할 읽기 MCP 도구 묶음 */
@Injectable()
export class QaReadTools implements McpToolGroup {
  private readonly guard: McpToolGuard;
  private readonly qaCases: QaCaseService;
  private readonly qaTc: QaTcService;

  constructor(
    @Inject(McpToolGuard) guard: McpToolGuard,
    @Inject(QaCaseService) qaCases: QaCaseService,
    @Inject(QaTcService) qaTc: QaTcService,
  ) {
    this.guard = guard;
    this.qaCases = qaCases;
    this.qaTc = qaTc;
  }

  definitions(): readonly McpToolDefinition[] {
    return [
      {
        name: 'list_qa_cases',
        title: 'QA 건 목록 조회',
        description:
          '프로젝트 내 QA 건(QA-{seq}) 목록을 상태·담당자 조건으로 조회합니다.',
        inputSchema: ListQaCasesInput,
        readOnly: true,
        execute: (principal, args) => this.runListQaCases(principal, args),
      },
      {
        name: 'get_qa_case',
        title: 'QA 건 상세 조회',
        description:
          'qaCaseId, seq 또는 qaKey(예: QA-1)로 QA 건 상세와 연결된 TC 통합 문서 메타(시트·열·행 수, 버전)를 반환합니다.',
        inputSchema: GetQaCaseInput,
        readOnly: true,
        execute: (principal, args) => this.runGetQaCase(principal, args),
      },
      {
        name: 'read_qa_tc',
        title: 'QA TC 통합 문서 분할 읽기',
        description:
          'qaCaseId의 TC 통합 문서 시트·열·행을 offset/limit 단위로 분할 조회합니다(응답 약 2만 토큰 제한).',
        inputSchema: ReadQaTcInput,
        readOnly: true,
        execute: (principal, args) => this.runReadQaTc(principal, args),
      },
    ];
  }

  async runListQaCases(
    principal: McpPrincipal,
    rawArgs: unknown,
  ): Promise<McpToolResult<unknown>> {
    const denied = await this.guard.checkRead(principal);
    if (denied) {
      return denied;
    }
    return this.guard.run(async () => {
      const input = ListQaCasesInput.parse(rawArgs);
      const resolved = await this.guard.resolveProject(
        principal,
        input.projectKey,
      );
      if (!resolved.ok) {
        return resolved;
      }
      const items = await this.qaCases.list(
        principal.actor.userId,
        principal.actor.slug,
        resolved.project.key,
        { status: input.status, assigneeId: input.assigneeId },
      );
      return { ok: true, data: { projectKey: resolved.project.key, items } };
    });
  }

  async runGetQaCase(
    principal: McpPrincipal,
    rawArgs: unknown,
  ): Promise<McpToolResult<unknown>> {
    const denied = await this.guard.checkRead(principal);
    if (denied) {
      return denied;
    }
    return this.guard.run(async () => {
      const input = GetQaCaseInput.parse(rawArgs);
      const resolved = await this.guard.resolveProject(
        principal,
        input.projectKey,
      );
      if (!resolved.ok) {
        return resolved;
      }
      const qaCase = await this.loadQaCase(
        principal,
        resolved.project.key,
        input,
      );
      if (!qaCase) {
        return {
          ok: false,
          code: 'agent.invalid_input',
          message: 'qaCaseId, seq 또는 qaKey(예: QA-1) 중 하나가 필요합니다.',
        };
      }
      const workbook = await this.getWorkbookOrNull(
        principal,
        resolved.project.key,
        qaCase.id,
      );
      const guidance = workbook
        ? [
            '시트 행 상세는 read_qa_tc로 분할 조회하고, 에이전트 초안 시트 추가는 edit_qa_tc를 사용하세요.',
            '연결된 버그 리포트는 list_qa_bug_reports(qaCaseId)로 조회하세요.',
          ]
        : [
            '이 QA 건에는 아직 TC 통합 문서가 없습니다. 웹에서 통합 문서를 만든 뒤 read_qa_tc · edit_qa_tc를 호출하세요.',
            '연결된 버그 리포트는 list_qa_bug_reports(qaCaseId)로 조회하세요.',
          ];
      return {
        ok: true,
        data: {
          qaCase,
          workbook: workbook ? summarizeWorkbook(workbook) : null,
          guidance,
        },
      };
    });
  }

  async runReadQaTc(
    principal: McpPrincipal,
    rawArgs: unknown,
  ): Promise<McpToolResult<unknown>> {
    const denied = await this.guard.checkRead(principal);
    if (denied) {
      return denied;
    }
    return this.guard.run(async () => {
      const input = ReadQaTcInput.parse(rawArgs);
      const resolved = await this.guard.resolveProject(
        principal,
        input.projectKey,
      );
      if (!resolved.ok) {
        return resolved;
      }
      const workbook = await this.qaTc.get(principal.actor.userId, {
        ws: principal.actor.slug,
        projectKey: resolved.project.key,
        qaCaseId: input.qaCaseId,
      });
      const sheet = input.sheetId
        ? workbook.content.sheets.find((item) => item.id === input.sheetId)
        : workbook.content.sheets[0];
      if (!sheet) {
        return {
          ok: false,
          code: ErrorCode.RequestNotFound,
          message: '시트를 찾을 수 없습니다.',
        };
      }
      const page = sliceSheetRows(sheet, input.offset, input.limit);
      const guidance = page.hasMore
        ? [`다음 행은 offset=${page.nextOffset}으로 다시 호출하세요.`]
        : ['시트의 마지막 행까지 조회했습니다.'];
      return {
        ok: true,
        data: {
          qaCaseId: workbook.qaCaseId,
          version: workbook.version,
          updatedAt: workbook.updatedAt,
          updatedActorKind: workbook.updatedActorKind,
          updatedViaGrantId: workbook.updatedViaGrantId,
          sheets: summarizeSheets(workbook),
          sheet: page,
          guidance,
        },
      };
    });
  }

  private async loadQaCase(
    principal: McpPrincipal,
    projectKey: string,
    input: z.infer<typeof GetQaCaseInput>,
  ): Promise<QaCase | null> {
    const { userId, slug } = principal.actor;
    if (input.qaCaseId) {
      return this.qaCases.get(userId, {
        ws: slug,
        projectKey,
        qaCaseId: input.qaCaseId,
      });
    }
    const seq = resolveQaTargetSeq(input);
    if (seq === null) {
      return null;
    }
    return this.qaCases.getBySeq(userId, slug, projectKey, seq);
  }

  private async getWorkbookOrNull(
    principal: McpPrincipal,
    projectKey: string,
    qaCaseId: string,
  ): Promise<QaTcWorkbook | null> {
    try {
      return await this.qaTc.get(principal.actor.userId, {
        ws: principal.actor.slug,
        projectKey,
        qaCaseId,
      });
    } catch (error) {
      if (
        error instanceof AppError &&
        error.code === ErrorCode.RequestNotFound
      ) {
        return null;
      }
      throw error;
    }
  }
}
