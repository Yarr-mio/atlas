import { Inject, Injectable } from '@nestjs/common';
import {
  ProjectKey,
  type ProjectParam,
  QaCaseSeq,
  qaCompletionMet,
  QaTcHistoryQuery,
} from '@polaris/schema';
import { z } from 'zod';
import type { McpPrincipal } from '@/mcp/core/mcp-principal.ts';
import type {
  McpToolDefinition,
  McpToolGroup,
  McpToolResult,
} from '@/mcp/core/mcp-tool.ts';
import { McpToolGuard } from '@/mcp/core/mcp-tool-guard.ts';
import { resolveQaTargetSeq } from '@/mcp/core/qa-format.ts';
import { capCompletion, capTcHistory } from '@/mcp/core/qa-progress-format.ts';
import { readQa } from '@/mcp/core/qa-tool-run.ts';
import { QaCaseService } from '@/modules/qa-case/qa-case.service.ts';
import { QaCompletionService } from '@/modules/qa-case/qa-completion.service.ts';
import { QaTcHistoryService } from '@/modules/qa-case/qa-tc-history.service.ts';

const DEFAULT_CHANGE_LIMIT = 20;
const MAX_CHANGE_LIMIT = 50;

const GetQaCompletionInput = z.strictObject({
  projectKey: ProjectKey,
  qaCaseId: z.uuid().optional(),
  seq: QaCaseSeq.optional(),
  qaKey: z.string().trim().min(1).optional().describe('예: QA-1'),
});

const ListQaTcChangesInput = z.strictObject({
  projectKey: ProjectKey,
  qaCaseId: z.uuid(),
  sheetId: z.uuid().optional(),
  actorKind: QaTcHistoryQuery.shape.actorKind.describe(
    'user 사람이 직접 수정, agent AI가 수정',
  ),
  userId: z.uuid().optional(),
  cursor: z
    .string()
    .min(1)
    .optional()
    .describe('앞 응답의 nextCursor, 처음에는 생략'),
  limit: z
    .number()
    .int()
    .min(1)
    .max(MAX_CHANGE_LIMIT)
    .default(DEFAULT_CHANGE_LIMIT),
});

/** QA 건 완료 조건과 TC 변경 이력 조회 MCP 도구 묶음 */
@Injectable()
export class QaCaseProgressTools implements McpToolGroup {
  private readonly guard: McpToolGuard;
  private readonly cases: QaCaseService;
  private readonly completion: QaCompletionService;
  private readonly history: QaTcHistoryService;

  constructor(
    @Inject(McpToolGuard) guard: McpToolGuard,
    @Inject(QaCaseService) cases: QaCaseService,
    @Inject(QaCompletionService) completion: QaCompletionService,
    @Inject(QaTcHistoryService) history: QaTcHistoryService,
  ) {
    this.guard = guard;
    this.cases = cases;
    this.completion = completion;
    this.history = history;
  }

  definitions(): readonly McpToolDefinition[] {
    return [
      {
        name: 'get_qa_completion',
        title: 'QA 건 완료 조건 조회',
        description:
          'qaCaseId, seq 또는 qaKey(예: QA-1)로 QA 건의 완료 조건(배포 차단 TC 통과 · 열린 Critical/Major 버그 없음), 1차/2차 회차별 결과, 완료 요청 기록을 조회합니다. 긴 목록은 앞 100개까지, 기록은 최근 10개까지 줍니다.',
        inputSchema: GetQaCompletionInput,
        readOnly: true,
        execute: (principal, args) => this.runCompletion(principal, args),
      },
      {
        name: 'list_qa_tc_changes',
        title: 'QA TC 변경 이력 조회',
        description:
          'qaCaseId의 TC 통합 문서가 언제 누구에 의해 어떻게 바뀌었는지(변경 전후 값) 최신순으로 조회합니다. 시트 · 사람/AI · 사용자로 거를 수 있고 nextCursor로 이어 읽습니다(응답 약 2만 토큰 제한).',
        inputSchema: ListQaTcChangesInput,
        readOnly: true,
        execute: (principal, args) => this.runChanges(principal, args),
      },
    ];
  }

  runCompletion(
    principal: McpPrincipal,
    args: unknown,
  ): Promise<McpToolResult<unknown>> {
    return readQa(this.guard, principal, {
      schema: GetQaCompletionInput,
      args,
      run: async (input, params) => {
        const { userId } = principal.actor;
        const qaCaseId = await this.caseIdOf(userId, params, input);
        if (qaCaseId === null) {
          return {
            ok: false,
            code: 'agent.invalid_input',
            message: 'qaCaseId, seq 또는 qaKey(예: QA-1) 중 하나가 필요합니다.',
          };
        }
        const completion = await this.completion.get(userId, {
          ...params,
          qaCaseId,
        });
        return {
          ok: true,
          data: {
            qaCaseId,
            met: qaCompletionMet(completion),
            ...capCompletion(completion),
            guidance: [
              '완료 요청과 완료 확인은 QA 담당자가 웹에서 직접 수행합니다.',
            ],
          },
        };
      },
    });
  }

  runChanges(
    principal: McpPrincipal,
    args: unknown,
  ): Promise<McpToolResult<unknown>> {
    return readQa(this.guard, principal, {
      schema: ListQaTcChangesInput,
      args,
      run: async ({ projectKey: _key, qaCaseId, ...query }, params) => {
        const page = capTcHistory(
          await this.history.list(
            principal.actor.userId,
            { ...params, qaCaseId },
            query,
          ),
        );
        const guidance = [
          'sheetId · rowId · columnId의 이름과 지금 값은 read_qa_tc로 확인하세요.',
          ...(page.nextCursor
            ? ['더 오래된 변경은 cursor에 nextCursor를 넣어 다시 호출하세요.']
            : []),
          ...(page.items.some(({ itemsTruncated }) => itemsTruncated)
            ? [
                'itemsTruncated인 변경은 칸이 많아 앞부분만 담았습니다. 전체 칸 수는 itemsTotal이고, 지금 값은 read_qa_tc로 확인하세요.',
              ]
            : []),
        ];
        return { ok: true, data: { qaCaseId, ...page, guidance } };
      },
    });
  }

  private async caseIdOf(
    userId: string,
    { ws, projectKey }: ProjectParam,
    input: z.infer<typeof GetQaCompletionInput>,
  ): Promise<string | null> {
    if (input.qaCaseId) {
      return input.qaCaseId;
    }
    const seq = resolveQaTargetSeq(input);
    return seq === null
      ? null
      : (await this.cases.getBySeq(userId, ws, projectKey, seq)).id;
  }
}
