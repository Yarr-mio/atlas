import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import {
  AgentScope,
  ProjectKey,
  QaCaseStatus,
  SaveQaTcAgentDraftInput,
  UpdateQaCaseInput,
} from '@polaris/schema';
import { z } from 'zod';
import type { McpPrincipal } from '@/mcp/core/mcp-principal.ts';
import type {
  McpToolDefinition,
  McpToolGroup,
  McpToolResult,
} from '@/mcp/core/mcp-tool.ts';
import { McpToolGuard } from '@/mcp/core/mcp-tool-guard.ts';
import { qaCaseFor } from '@/mcp/core/write-receipt.ts';
import { QaCaseService } from '@/modules/qa-case/qa-case.service.ts';
import { QaTcService } from '@/modules/qa-case/qa-tc.service.ts';

const EditQaTcInput = z.object({
  projectKey: ProjectKey,
  qaCaseId: z.uuid(),
  requestId: z.uuid().optional(),
  baseVersion: z.number().int().min(1).optional(),
  operations: SaveQaTcAgentDraftInput.shape.operations,
});

const UpdateQaCaseToolInput = z.object({
  projectKey: ProjectKey,
  qaCaseId: z.uuid(),
  name: UpdateQaCaseInput.shape.name,
  scale: UpdateQaCaseInput.shape.scale,
  status: UpdateQaCaseInput.shape.status,
  dueOn: UpdateQaCaseInput.shape.dueOn,
  build: UpdateQaCaseInput.shape.build,
  refs: UpdateQaCaseInput.shape.refs,
  targets: UpdateQaCaseInput.shape.targets,
  assigneeIds: UpdateQaCaseInput.shape.assigneeIds,
});

function extractQaCasePatch(
  input: z.infer<typeof UpdateQaCaseToolInput>,
): UpdateQaCaseInput {
  return UpdateQaCaseInput.parse({
    name: input.name,
    scale: input.scale,
    status: input.status,
    dueOn: input.dueOn,
    build: input.build,
    refs: input.refs,
    targets: input.targets,
    assigneeIds: input.assigneeIds,
  });
}

/** QA 건 보조 수정 및 TC 통합 문서 에이전트 초안 쓰기 MCP 도구 묶음 */
@Injectable()
export class QaWriteTools implements McpToolGroup {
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
        name: 'edit_qa_tc',
        title: 'QA TC 에이전트 초안 작성',
        description:
          'qa:write 권한으로 QA 건의 TC 통합 문서에 새 시트(add_sheet)와 그 시트의 셀(set_cell) 초안을 추가합니다. 기존 시트 수정은 서버 제약으로 거절됩니다.',
        inputSchema: EditQaTcInput,
        readOnly: false,
        execute: (principal, args) => this.runEditQaTc(principal, args),
      },
      {
        name: 'update_qa_case',
        title: 'QA 건 보조 정보 수정',
        description:
          'qa:write 권한으로 QA 건의 빌드·참조·테스트 대상·진행 상태 등을 수정합니다. 완료(done) 처리는 금지됩니다.',
        inputSchema: UpdateQaCaseToolInput,
        readOnly: false,
        execute: (principal, args) => this.runUpdateQaCase(principal, args),
      },
    ];
  }

  async runEditQaTc(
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
      const input = EditQaTcInput.parse(rawArgs);
      const resolved = await this.guard.resolveProject(
        principal,
        input.projectKey,
      );
      if (!resolved.ok) {
        return resolved;
      }
      const requestId = input.requestId ?? randomUUID();
      const saved = await this.qaTc.saveAgentDraft(
        principal.actor.userId,
        {
          ws: principal.actor.slug,
          projectKey: resolved.project.key,
          qaCaseId: input.qaCaseId,
        },
        {
          requestId,
          ...(input.baseVersion === undefined
            ? {}
            : { baseVersion: input.baseVersion }),
          operations: input.operations,
        },
        principal.grantId,
      );
      return {
        ok: true,
        data: {
          qaCaseId: input.qaCaseId,
          requestId,
          version: saved.version,
          operationsCount: input.operations.length,
          guidance: [
            '에이전트 TC 초안이 저장되었습니다. 현재 서버 제약상 새 시트(add_sheet)와 그 시트의 셀(set_cell) 추가만 허용됩니다.',
          ],
        },
      };
    });
  }

  async runUpdateQaCase(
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
      const input = UpdateQaCaseToolInput.parse(rawArgs);
      if (input.status === QaCaseStatus.enum.done) {
        return {
          ok: false,
          code: 'agent.action_forbidden',
          message: '에이전트는 QA 건을 완료(done) 처리할 수 없습니다.',
        };
      }
      const resolved = await this.guard.resolveProject(
        principal,
        input.projectKey,
      );
      if (!resolved.ok) {
        return resolved;
      }
      const patch = extractQaCasePatch(input);
      const qaCase = await this.qaCases.update(
        principal.actor.userId,
        {
          ws: principal.actor.slug,
          projectKey: resolved.project.key,
          qaCaseId: input.qaCaseId,
        },
        patch,
      );
      return { ok: true, data: { qaCase: qaCaseFor(principal, qaCase) } };
    });
  }
}
