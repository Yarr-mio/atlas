import { Inject, Injectable } from '@nestjs/common';
import { ProjectKey, VERSION_NOW } from '@polaris/schema';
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
import { DocumentReadService } from '@/modules/document/document-read.service.ts';
import { VersionService } from '@/modules/version/version.service.ts';

const ListDocumentsInput = z.object({
  projectKey: ProjectKey,
});

const ReadDocumentInput = z.object({
  projectKey: ProjectKey,
  documentId: z.uuid(),
  format: z.enum(['ai-md']).default('ai-md'),
  offset: z.number().int().min(0).optional(),
  limit: z
    .number()
    .int()
    .min(MCP_MIN_CHUNK_CHARS)
    .max(MCP_MAX_CHUNK_CHARS)
    .optional(),
});

const ListVersionsInput = z.object({
  projectKey: ProjectKey,
  documentId: z.uuid(),
});

const ChangesSinceVersionInput = z.object({
  projectKey: ProjectKey,
  documentId: z.uuid(),
  fromVersionId: z.uuid(),
  toVersionId: z.union([z.uuid(), z.literal(VERSION_NOW)]).optional(),
});

/** 기획 문서 5종 목록 · AI용 Markdown 읽기 · 버전 · diff 조회 MCP 도구 묶음 */
@Injectable()
export class PlanningReadTools implements McpToolGroup {
  private readonly guard: McpToolGuard;
  private readonly docRead: DocumentReadService;
  private readonly versions: VersionService;

  constructor(
    @Inject(McpToolGuard) guard: McpToolGuard,
    @Inject(DocumentReadService) docRead: DocumentReadService,
    @Inject(VersionService) versions: VersionService,
  ) {
    this.guard = guard;
    this.docRead = docRead;
    this.versions = versions;
  }

  definitions(): readonly McpToolDefinition[] {
    return [
      {
        name: 'list_documents',
        title: '기획 문서 목록 조회',
        description:
          '프로젝트 내 기획 문서 5종(PRD · IA · 정책 정의표 · 사용자 흐름 · 화면 설계)의 목록과 현재 버전·승인 상태·rev를 반환합니다.',
        inputSchema: ListDocumentsInput,
        readOnly: true,
        execute: (principal, args) => this.runListDocuments(principal, args),
      },
      {
        name: 'read_document',
        title: '기획 문서 AI용 Markdown 읽기',
        description:
          '기획 문서를 anchor ID가 포함된 AI용 Markdown(ai-md)과 rev로 반환합니다. 약 2만 토큰 초과 시 offset/limit으로 분할됩니다.',
        inputSchema: ReadDocumentInput,
        readOnly: true,
        execute: (principal, args) => this.runReadDocument(principal, args),
      },
      {
        name: 'list_versions',
        title: '기획 문서 버전 목록 조회',
        description:
          '기획 문서의 L3 버전 태그·변경 노트·승인 상태 목록을 최신 순으로 반환합니다.',
        inputSchema: ListVersionsInput,
        readOnly: true,
        execute: (principal, args) => this.runListVersions(principal, args),
      },
      {
        name: 'get_changes_since_version',
        title: '버전 간 변경 항목 비교',
        description:
          '기준 버전(fromVersionId) 이후 toVersionId(기본: 현재 작업본 now)까지의 anchor 단위 변경 내역을 반환합니다.',
        inputSchema: ChangesSinceVersionInput,
        readOnly: true,
        execute: (principal, args) => this.runChangesSince(principal, args),
      },
    ];
  }

  async runListDocuments(
    principal: McpPrincipal,
    rawArgs: unknown,
  ): Promise<McpToolResult<unknown>> {
    const denied = await this.guard.checkRead(principal);
    if (denied) {
      return denied;
    }
    return this.guard.run(async () => {
      const input = ListDocumentsInput.parse(rawArgs);
      const resolved = await this.guard.resolveProject(
        principal,
        input.projectKey,
      );
      if (!resolved.ok) {
        return resolved;
      }
      const items = await this.docRead.listPlanningDocuments(
        principal.actor.userId,
        { ws: principal.actor.slug, projectKey: resolved.project.key },
      );
      return { ok: true, data: { projectKey: resolved.project.key, items } };
    });
  }

  async runReadDocument(
    principal: McpPrincipal,
    rawArgs: unknown,
  ): Promise<McpToolResult<unknown>> {
    const denied = await this.guard.checkRead(principal);
    if (denied) {
      return denied;
    }
    return this.guard.run(async () => {
      const input = ReadDocumentInput.parse(rawArgs);
      const resolved = await this.guard.resolveProject(
        principal,
        input.projectKey,
      );
      if (!resolved.ok) {
        return resolved;
      }
      const reading = await this.docRead.readPlanningDocument(
        principal.actor.userId,
        {
          ws: principal.actor.slug,
          projectKey: resolved.project.key,
          documentId: input.documentId,
        },
      );
      const chunk = sliceMarkdownChunk(
        reading.markdown,
        input.offset,
        input.limit,
      );
      const guidance = [
        '향후 문서 수정/제안 시 반환된 rev와 본문의 anchor ID를 그대로 사용하세요.',
        ...(chunk.truncated
          ? [
              `문서가 길어 분할되었습니다. 다음 구간은 offset=${chunk.nextOffset}으로 다시 호출하세요.`,
            ]
          : []),
      ];
      return {
        ok: true,
        data: {
          documentId: reading.documentId,
          projectKey: reading.projectKey,
          kind: reading.kind,
          format: input.format,
          rev: reading.rev,
          updatedAt: reading.updatedAt,
          anchorCount: reading.anchorCount,
          ...chunk,
          guidance,
        },
      };
    });
  }

  async runListVersions(
    principal: McpPrincipal,
    rawArgs: unknown,
  ): Promise<McpToolResult<unknown>> {
    const denied = await this.guard.checkRead(principal);
    if (denied) {
      return denied;
    }
    return this.guard.run(async () => {
      const input = ListVersionsInput.parse(rawArgs);
      const resolved = await this.guard.resolveProject(
        principal,
        input.projectKey,
      );
      if (!resolved.ok) {
        return resolved;
      }
      const data = await this.versions.list(principal.actor.userId, {
        ws: principal.actor.slug,
        projectKey: resolved.project.key,
        documentId: input.documentId,
      });
      return { ok: true, data };
    });
  }

  async runChangesSince(
    principal: McpPrincipal,
    rawArgs: unknown,
  ): Promise<McpToolResult<unknown>> {
    const denied = await this.guard.checkRead(principal);
    if (denied) {
      return denied;
    }
    return this.guard.run(async () => {
      const input = ChangesSinceVersionInput.parse(rawArgs);
      const resolved = await this.guard.resolveProject(
        principal,
        input.projectKey,
      );
      if (!resolved.ok) {
        return resolved;
      }
      const data = await this.versions.compare(
        principal.actor.userId,
        {
          ws: principal.actor.slug,
          projectKey: resolved.project.key,
          documentId: input.documentId,
        },
        {
          from: input.fromVersionId,
          to: input.toVersionId ?? VERSION_NOW,
        },
      );
      return { ok: true, data };
    });
  }
}
