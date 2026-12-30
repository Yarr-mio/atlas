import { Inject, Injectable } from '@nestjs/common';
import { ProjectKey, QaIncidentSeq, QaIncidentType } from '@polaris/schema';
import { z } from 'zod';
import {
  MCP_MAX_CHUNK_CHARS,
  MCP_MIN_CHUNK_CHARS,
  sliceMarkdownChunk,
} from '@/mcp/core/chunking.ts';
import type { McpPrincipal } from '@/mcp/core/mcp-principal.ts';
import type {
  McpToolDefinition,
  McpToolGroup,
  McpToolResult,
} from '@/mcp/core/mcp-tool.ts';
import { McpToolGuard } from '@/mcp/core/mcp-tool-guard.ts';
import { slicePage } from '@/mcp/core/qa-format.ts';
import { incidentText } from '@/mcp/core/qa-incident-text.ts';
import { readQa } from '@/mcp/core/qa-tool-run.ts';
import { QaIncidentService } from '@/modules/qa-case/qa-incident.service.ts';

const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 200;
const INCIDENT_KEY_PATTERN = /^INC-(\d+)$/i;

const ListQaIncidentReportsInput = z.strictObject({
  projectKey: ProjectKey,
  type: QaIncidentType.optional().describe(
    'report 장애 보고서, retrospective 장애 회고 보고서',
  ),
  offset: z.number().int().min(0).default(0),
  limit: z.number().int().min(1).max(MAX_LIMIT).default(DEFAULT_LIMIT),
});

const GetQaIncidentReportInput = z.strictObject({
  projectKey: ProjectKey,
  seq: QaIncidentSeq.optional(),
  incidentKey: z.string().trim().min(1).optional().describe('예: INC-1'),
  offset: z.number().int().min(0).default(0).describe('본문의 시작 글자 위치'),
  limit: z
    .number()
    .int()
    .min(MCP_MIN_CHUNK_CHARS)
    .max(MCP_MAX_CHUNK_CHARS)
    .default(MCP_MAX_CHUNK_CHARS),
});

function targetSeq(
  input: z.infer<typeof GetQaIncidentReportInput>,
): number | null {
  if (input.seq !== undefined) {
    return input.seq;
  }
  const match = INCIDENT_KEY_PATTERN.exec(input.incidentKey ?? '');
  const parsed = QaIncidentSeq.safeParse(match?.[1]);
  return parsed.success ? parsed.data : null;
}

/** 장애 리포트 목록과 상세 조회 MCP 도구 묶음 */
@Injectable()
export class QaIncidentTools implements McpToolGroup {
  private readonly guard: McpToolGuard;
  private readonly incidents: QaIncidentService;

  constructor(
    @Inject(McpToolGuard) guard: McpToolGuard,
    @Inject(QaIncidentService) incidents: QaIncidentService,
  ) {
    this.guard = guard;
    this.incidents = incidents;
  }

  definitions(): readonly McpToolDefinition[] {
    return [
      {
        name: 'list_qa_incident_reports',
        title: '장애 리포트 목록 조회',
        description:
          '프로젝트의 장애 보고서와 장애 회고 보고서(INC-{seq}) 목록을 최신순으로 분할 조회합니다. 버그 리포트(BUG-{seq})와는 다른 문서입니다.',
        inputSchema: ListQaIncidentReportsInput,
        readOnly: true,
        execute: (principal, args) => this.runList(principal, args),
      },
      {
        name: 'get_qa_incident_report',
        title: '장애 리포트 상세 조회',
        description:
          'seq 또는 incidentKey(예: INC-1)로 장애 리포트의 문서 정보와 절 본문을 글로 조회합니다. 긴 본문은 offset/limit(글자 수)으로 나눠 읽습니다. 작성과 수정은 웹에서만 할 수 있습니다.',
        inputSchema: GetQaIncidentReportInput,
        readOnly: true,
        execute: (principal, args) => this.runGet(principal, args),
      },
    ];
  }

  runList(
    principal: McpPrincipal,
    args: unknown,
  ): Promise<McpToolResult<unknown>> {
    return readQa(this.guard, principal, {
      schema: ListQaIncidentReportsInput,
      args,
      run: async ({ type, offset, limit }, params) => {
        const all = await this.incidents.list(principal.actor.userId, params);
        const page = slicePage(
          all.filter((item) => !type || item.type === type),
          offset,
          limit,
        );
        const guidance = page.hasMore
          ? [`다음 리포트는 offset=${page.nextOffset}으로 다시 호출하세요.`]
          : [
              '본문은 get_qa_incident_report(incidentKey 또는 seq)로 조회하세요.',
            ];
        return {
          ok: true,
          data: { projectKey: params.projectKey, ...page, guidance },
        };
      },
    });
  }

  runGet(
    principal: McpPrincipal,
    args: unknown,
  ): Promise<McpToolResult<unknown>> {
    return readQa(this.guard, principal, {
      schema: GetQaIncidentReportInput,
      args,
      run: async (input, params) => {
        const seq = targetSeq(input);
        if (seq === null) {
          return {
            ok: false,
            code: 'agent.invalid_input',
            message: 'seq 또는 incidentKey(예: INC-1) 중 하나가 필요합니다.',
          };
        }
        const detail = await this.incidents.getBySeq(principal.actor.userId, {
          ...params,
          seq,
        });
        const { content, ...incident } = detail;
        const body = sliceMarkdownChunk(
          incidentText(detail),
          input.offset,
          input.limit,
        );
        const { links, bugs } = content;
        const guidance = body.truncated
          ? [`다음 본문은 offset=${body.nextOffset}으로 다시 호출하세요.`]
          : ['본문을 끝까지 조회했습니다. 수정은 웹에서만 할 수 있습니다.'];
        return { ok: true, data: { incident, body, links, bugs, guidance } };
      },
    });
  }
}
