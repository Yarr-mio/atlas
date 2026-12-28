import { Inject, Injectable } from '@nestjs/common';
import {
  AgentScope,
  ApiAuth,
  ApiMethod,
  ApiParamIn,
  ApiSchemaKind,
  ApiStatus,
  ProjectKey,
} from '@polaris/schema';
import { z } from 'zod';
import type { McpPrincipal } from '@/mcp/core/mcp-principal.ts';
import type {
  McpToolDefinition,
  McpToolGroup,
  McpToolResult,
} from '@/mcp/core/mcp-tool.ts';
import { McpToolGuard } from '@/mcp/core/mcp-tool-guard.ts';
import { fitsWriteLimit, WRITE_TOO_LONG } from '@/mcp/core/write-limits.ts';
import { DevDocAgentWriteService } from '@/modules/dev-doc/dev-doc-agent-write.service.ts';
import { DocumentRevertService } from '@/modules/document/document-revert.service.ts';

const FieldInputSchema = z.object({
  name: z.string().min(1),
  dataType: z.string().optional(),
  required: z.boolean().optional(),
  nullable: z.boolean().optional(),
  description: z.string().optional(),
  ref: z.uuid().nullable().optional(),
});

const ParamInputSchema = z.object({
  in: ApiParamIn.optional(),
  name: z.string().min(1),
  dataType: z.string().optional(),
  required: z.boolean().optional(),
  description: z.string().optional(),
});

const ResponseInputSchema = z.object({
  status: z.number().int(),
  schema: z.uuid().nullable().optional(),
  example: z.string().optional(),
  fields: z.array(FieldInputSchema).optional(),
});

const UpsertEndpointToolInput = z
  .object({
    projectKey: ProjectKey,
    baseRev: z.string().min(1).optional(),
    endpointId: z.uuid().optional(),
    method: ApiMethod,
    path: z.string().min(1),
    summary: z.string().optional(),
    description: z.string().optional(),
    repoAlias: z.string().nullable().optional(),
    status: ApiStatus.optional(),
    auth: ApiAuth.optional(),
    requestContentType: z.string().optional(),
    requestSchema: z.uuid().nullable().optional(),
    requestExample: z.string().optional(),
    tags: z.array(z.string()).optional(),
    errors: z.array(z.string()).optional(),
    params: z.array(ParamInputSchema).optional(),
    responses: z.array(ResponseInputSchema).optional(),
    requestFields: z.array(FieldInputSchema).optional(),
  })
  .refine(fitsWriteLimit, WRITE_TOO_LONG);

const UpsertSchemaToolInput = z
  .object({
    projectKey: ProjectKey,
    baseRev: z.string().min(1).optional(),
    schemaId: z.uuid().optional(),
    name: z.string().min(1),
    kind: ApiSchemaKind.optional(),
    description: z.string().optional(),
    erdTable: z.uuid().nullable().optional(),
    fields: z.array(FieldInputSchema).optional(),
  })
  .refine(fitsWriteLimit, WRITE_TOO_LONG);

const RevertChangeToolInput = z.object({
  projectKey: ProjectKey,
  changeId: z.uuid(),
});

/** API 명세 엔드포인트/스키마 쓰기 및 역연산 되돌리기 MCP 도구 묶음 */
@Injectable()
export class ApiSpecWriteTools implements McpToolGroup {
  private readonly guard: McpToolGuard;
  private readonly agentWrite: DevDocAgentWriteService;
  private readonly reverts: DocumentRevertService;

  constructor(
    @Inject(McpToolGuard) guard: McpToolGuard,
    @Inject(DevDocAgentWriteService) agentWrite: DevDocAgentWriteService,
    @Inject(DocumentRevertService) reverts: DocumentRevertService,
  ) {
    this.guard = guard;
    this.agentWrite = agentWrite;
    this.reverts = reverts;
  }

  definitions(): readonly McpToolDefinition[] {
    return [
      {
        name: 'upsert_endpoint',
        title: 'API 엔드포인트 명세 추가·수정',
        description:
          '공통 고정 문서 API 명세(api_spec)에 엔드포인트를 추가하거나 수정합니다 (write 스코프 필요, 사본 Y.Doc 검증 · 역연산 저장).',
        inputSchema: UpsertEndpointToolInput,
        readOnly: false,
        execute: (principal, args) => this.runUpsertEndpoint(principal, args),
      },
      {
        name: 'upsert_schema',
        title: 'API 데이터 스키마 추가·수정',
        description:
          '공통 고정 문서 API 명세(api_spec)에 공용 스키마를 추가하거나 수정합니다 (write 스코프 필요, 사본 Y.Doc 검증 · 역연산 저장).',
        inputSchema: UpsertSchemaToolInput,
        readOnly: false,
        execute: (principal, args) => this.runUpsertSchema(principal, args),
      },
      {
        name: 'revert_change',
        title: '에이전트 변경 역연산 되돌리기',
        description:
          '바로 반영된 에이전트 변경(changeId)을 역연산으로 되돌립니다 (write 스코프 필요, 충돌 시 document.revert_conflict 반환).',
        inputSchema: RevertChangeToolInput,
        readOnly: false,
        execute: (principal, args) => this.runRevertChange(principal, args),
      },
    ];
  }

  async runUpsertEndpoint(
    principal: McpPrincipal,
    rawArgs: unknown,
  ): Promise<McpToolResult<unknown>> {
    const denied = await this.guard.checkWrite(
      principal,
      AgentScope.enum.write,
    );
    if (denied) {
      return denied;
    }
    return this.guard.run(async () => {
      const { projectKey, ...fields } = UpsertEndpointToolInput.parse(rawArgs);
      const resolved = await this.guard.resolveProject(principal, projectKey);
      if (!resolved.ok) {
        return resolved;
      }
      const data = await this.agentWrite.upsertEndpoint(
        principal.actor.userId,
        { ws: principal.actor.slug, projectKey: resolved.project.key },
        fields,
        principal.grantId,
      );
      return { ok: true, data };
    });
  }

  async runUpsertSchema(
    principal: McpPrincipal,
    rawArgs: unknown,
  ): Promise<McpToolResult<unknown>> {
    const denied = await this.guard.checkWrite(
      principal,
      AgentScope.enum.write,
    );
    if (denied) {
      return denied;
    }
    return this.guard.run(async () => {
      const { projectKey, ...fields } = UpsertSchemaToolInput.parse(rawArgs);
      const resolved = await this.guard.resolveProject(principal, projectKey);
      if (!resolved.ok) {
        return resolved;
      }
      const data = await this.agentWrite.upsertSchema(
        principal.actor.userId,
        { ws: principal.actor.slug, projectKey: resolved.project.key },
        fields,
        principal.grantId,
      );
      return { ok: true, data };
    });
  }

  async runRevertChange(
    principal: McpPrincipal,
    rawArgs: unknown,
  ): Promise<McpToolResult<unknown>> {
    const denied = await this.guard.checkWrite(
      principal,
      AgentScope.enum.write,
    );
    if (denied) {
      return denied;
    }
    return this.guard.run(async () => {
      const input = RevertChangeToolInput.parse(rawArgs);
      const resolved = await this.guard.resolveProject(
        principal,
        input.projectKey,
      );
      if (!resolved.ok) {
        return resolved;
      }
      const data = await this.reverts.revertChange(
        principal.actor.userId,
        {
          ws: principal.actor.slug,
          projectKey: resolved.project.key,
          changeId: input.changeId,
        },
        { viaGrantId: principal.grantId },
      );
      return { ok: true, data };
    });
  }
}
