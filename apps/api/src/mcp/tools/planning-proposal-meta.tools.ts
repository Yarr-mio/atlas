import { Inject, Injectable } from '@nestjs/common';
import {
  AgentScope,
  PlanningKind,
  ProjectKey,
  WriteChangeNoteDraftInput,
} from '@polaris/schema';
import { z } from 'zod';
import type { McpPrincipal } from '@/mcp/core/mcp-principal.ts';
import type {
  McpToolDefinition,
  McpToolGroup,
  McpToolResult,
} from '@/mcp/core/mcp-tool.ts';
import { McpToolGuard } from '@/mcp/core/mcp-tool-guard.ts';
import { DocumentLinkWriteService } from '@/modules/planning-proposal/document-link-write.service.ts';
import { DocumentProposalService } from '@/modules/planning-proposal/document-proposal.service.ts';
import { VersionService } from '@/modules/version/version.service.ts';

const TARGET_NOTE = 'documentId와 kind 중 하나는 필수';

const ListProposalsInput = z.object({
  projectKey: ProjectKey,
  documentId: z.uuid().optional().describe(TARGET_NOTE),
  kind: PlanningKind.optional().describe(TARGET_NOTE),
});

const LinkItemsInput = z.object({
  projectKey: ProjectKey,
  sourceDocumentId: z.uuid(),
  sourceItemId: z.uuid(),
  targetDocumentId: z.uuid(),
  targetItemId: z.uuid(),
});

const WriteNoteDraftToolInput = WriteChangeNoteDraftInput.extend({
  projectKey: ProjectKey,
  documentId: z.uuid(),
});

const LINK_SCOPES = [
  AgentScope.enum.write,
  AgentScope.enum['qa:write'],
] as const;

/** 제안 조회 · 링크 연결 · 변경 노트 초안 MCP 도구 묶음(W14-05) */
@Injectable()
export class PlanningProposalMetaTools implements McpToolGroup {
  private readonly guard: McpToolGuard;
  private readonly proposals: DocumentProposalService;
  private readonly links: DocumentLinkWriteService;
  private readonly versions: VersionService;

  constructor(
    @Inject(McpToolGuard) guard: McpToolGuard,
    @Inject(DocumentProposalService) proposals: DocumentProposalService,
    @Inject(DocumentLinkWriteService) links: DocumentLinkWriteService,
    @Inject(VersionService) versions: VersionService,
  ) {
    this.guard = guard;
    this.proposals = proposals;
    this.links = links;
    this.versions = versions;
  }

  definitions(): readonly McpToolDefinition[] {
    return [
      {
        name: 'list_proposals',
        title: '문서 제안 목록 조회',
        description:
          '기획 문서의 열린/처리된 에이전트 제안 목록과 충돌 상태를 조회합니다. documentId 또는 kind로 대상 문서를 지정해야 합니다 (read 스코프 필요).',
        inputSchema: ListProposalsInput,
        readOnly: true,
        execute: (principal, args) => this.runListProposals(principal, args),
      },
      {
        name: 'link_items',
        title: '문서 항목 간 추적 링크 연결',
        description:
          '출발 기획 문서 항목에서 대상 문서 항목으로 추적 링크(trace)를 연결합니다 (write · qa:write 중 하나 필요).',
        inputSchema: LinkItemsInput,
        readOnly: false,
        execute: (principal, args) => this.runLinkItems(principal, args),
      },
      {
        name: 'write_change_note_draft',
        title: '버전 변경 노트 초안 작성',
        description:
          '다음 버전 태그에 미리 채워질 변경 노트 초안(무엇/왜)을 저장합니다. 태그 생성 · 승인은 수행하지 않습니다 (write 스코프 필요).',
        inputSchema: WriteNoteDraftToolInput,
        readOnly: false,
        execute: (principal, args) =>
          this.runWriteChangeNoteDraft(principal, args),
      },
    ];
  }

  private async runListProposals(
    principal: McpPrincipal,
    rawArgs: unknown,
  ): Promise<McpToolResult<unknown>> {
    const denied = await this.guard.checkRead(principal);
    if (denied) {
      return denied;
    }
    return this.guard.run(async () => {
      const input = ListProposalsInput.parse(rawArgs);
      const resolved = await this.guard.resolveProject(
        principal,
        input.projectKey,
      );
      if (!resolved.ok) {
        return resolved;
      }
      if (!input.documentId && !input.kind) {
        return {
          ok: false,
          code: 'request.invalid',
          message: 'documentId 또는 kind를 지정하세요.',
        };
      }
      const data = await this.proposals.listByTarget(
        principal.actor.userId,
        { ws: principal.actor.slug, projectKey: resolved.project.key },
        { documentId: input.documentId, kind: input.kind },
      );
      return { ok: true, data };
    });
  }

  private async runLinkItems(
    principal: McpPrincipal,
    rawArgs: unknown,
  ): Promise<McpToolResult<unknown>> {
    const denied = await this.guard.checkWriteAny(principal, LINK_SCOPES);
    if (denied) {
      return denied;
    }
    return this.guard.run(async () => {
      const { projectKey, ...input } = LinkItemsInput.parse(rawArgs);
      const resolved = await this.guard.resolveProject(principal, projectKey);
      if (!resolved.ok) {
        return resolved;
      }
      const data = await this.links.link(
        principal.actor.userId,
        { ws: principal.actor.slug, projectKey: resolved.project.key },
        input,
        principal.grantId,
      );
      return { ok: true, data };
    });
  }

  private async runWriteChangeNoteDraft(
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
      const { projectKey, documentId, changeSummary, changeReason } =
        WriteNoteDraftToolInput.parse(rawArgs);
      const resolved = await this.guard.resolveProject(principal, projectKey);
      if (!resolved.ok) {
        return resolved;
      }
      const data = await this.versions.writeChangeNoteDraft(
        principal.actor.userId,
        {
          ws: principal.actor.slug,
          projectKey: resolved.project.key,
          documentId,
        },
        { changeSummary, changeReason },
      );
      return { ok: true, data };
    });
  }
}
