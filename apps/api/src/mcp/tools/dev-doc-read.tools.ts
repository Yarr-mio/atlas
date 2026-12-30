import { Inject, Injectable } from '@nestjs/common';
import {
  DevBranchStatus,
  DevDocCategory,
  DevDocKind,
  type DevDocTree,
  isFixedDevDocKind,
  MarkdownVariant,
  ProjectKey,
} from '@polaris/schema';
import { z } from 'zod';
import {
  type MarkdownChunk,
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
import {
  type DevDocReading,
  DevDocReadService,
} from '@/modules/dev-doc/dev-doc-read.service.ts';
import { DevDocTreeService } from '@/modules/dev-doc/dev-doc-tree.service.ts';
import { FixedDocReadService } from '@/modules/dev-doc/fixed-doc-read.service.ts';
import { summarizeSections } from '@/modules/dev-doc/markdown-section-lock.ts';

const ListDevDocsInput = z.object({
  projectKey: ProjectKey,
  branch: z.string().trim().min(1).optional(),
  category: DevDocCategory.optional(),
  includeArchived: z.boolean().default(false),
  includeCommon: z.boolean().default(true),
});

const ReadDevDocInput = z.object({
  projectKey: ProjectKey,
  devDocId: z.uuid(),
  variant: MarkdownVariant.optional(),
  tags: z.array(z.string().min(1)).min(1).optional(),
  repos: z.array(z.string().min(1)).min(1).optional(),
  tables: z.array(z.string().min(1)).min(1).optional(),
  offset: z.number().int().min(0).optional(),
  limit: z
    .number()
    .int()
    .min(MCP_MIN_CHUNK_CHARS)
    .max(MCP_MAX_CHUNK_CHARS)
    .optional(),
});

const GetApiSpecInput = z.object({
  projectKey: ProjectKey,
  tags: z.array(z.string().min(1)).min(1).optional(),
  repos: z.array(z.string().min(1)).min(1).optional(),
  offset: z.number().int().min(0).optional(),
  limit: z
    .number()
    .int()
    .min(MCP_MIN_CHUNK_CHARS)
    .max(MCP_MAX_CHUNK_CHARS)
    .optional(),
});

function filterTree(
  tree: DevDocTree,
  input: z.infer<typeof ListDevDocsInput>,
): DevDocTree {
  const branches = tree.branches
    .filter(
      (branch) =>
        input.includeArchived ||
        branch.status !== DevBranchStatus.enum.archived,
    )
    .filter(
      (branch) =>
        !input.branch ||
        branch.name === input.branch ||
        branch.slug === input.branch,
    )
    .map((branch) => ({
      ...branch,
      docs: input.category
        ? branch.docs.filter((doc) => doc.category === input.category)
        : branch.docs,
    }));
  return {
    common: input.includeCommon && !input.branch ? tree.common : [],
    repositories: tree.repositories,
    branches,
  };
}

/** 목차는 모두 주고, 해시는 이번 청크에 온전히 든 절에만 준다. 고정 문서는 절 단위로 고치지 않는다 */
function sectionsInChunk(
  { kind, markdown }: DevDocReading,
  { offset, length }: MarkdownChunk,
) {
  return isFixedDevDocKind(kind)
    ? []
    : summarizeSections(markdown, { start: offset, end: offset + length });
}

/** 개발 · 공통 문서 목록/읽기 및 API 명세 조회 MCP 도구 묶음 */
@Injectable()
export class DevDocReadTools implements McpToolGroup {
  private readonly guard: McpToolGuard;
  private readonly trees: DevDocTreeService;
  private readonly docRead: DevDocReadService;
  private readonly fixedDocs: FixedDocReadService;

  constructor(
    @Inject(McpToolGuard) guard: McpToolGuard,
    @Inject(DevDocTreeService) trees: DevDocTreeService,
    @Inject(DevDocReadService) docRead: DevDocReadService,
    @Inject(FixedDocReadService) fixedDocs: FixedDocReadService,
  ) {
    this.guard = guard;
    this.trees = trees;
    this.docRead = docRead;
    this.fixedDocs = fixedDocs;
  }

  definitions(): readonly McpToolDefinition[] {
    return [
      {
        name: 'list_dev_docs',
        title: '개발·공통 문서 목록 조회',
        description:
          '프로젝트 내 공통 문서(고정 4종 + 자유 문서)와 브랜치 폴더·카테고리별 개발 문서 트리를 반환합니다.',
        inputSchema: ListDevDocsInput,
        readOnly: true,
        execute: (principal, args) => this.runListDevDocs(principal, args),
      },
      {
        name: 'read_dev_doc',
        title: '개발·공통 문서 읽기',
        description:
          '개발/공통 문서 본문(Markdown 또는 고정 문서 AI용 Markdown), 섹션 목차(sections[].sectionHash 포함), rev를 반환합니다. sectionHash는 edit_dev_doc의 expectedSectionHash로 씁니다. 대용량 문서는 offset/limit으로 분할됩니다. sectionHash는 이번 content에 처음부터 끝까지 든 섹션에만 있으니, 없는 섹션은 limit 없이 sections[].offset을 offset으로 보내 다시 읽으세요. 받은 sectionHash는 rev가 달라져도 그 섹션이 그대로면 쓸 수 있습니다. 다시 읽어도 sectionHash가 없는데 새 응답의 sections[].offset이 보낸 offset과 다르면 앞 섹션이 바뀌어 위치가 밀린 것이니, 새 offset으로 다시 읽으세요. 같으면 한 번에 다 읽을 수 없는 긴 섹션입니다. 일부를 고칠 때는 잠금 값 없이 str_replace를 쓰고(oldStr이 정확히 한 번 맞을 때만 수정돼 안전합니다), 통째로 바꿀 때만 baseRev로 잠그세요. 나눠 읽은 rev는 문서 전체를 같은 rev로 읽었을 때만 baseRev로 쓰세요. 첫 H2 앞 머리말(heading: false)에는 sectionHash가 항상 없습니다.',
        inputSchema: ReadDevDocInput,
        readOnly: true,
        execute: (principal, args) => this.runReadDevDoc(principal, args),
      },
      {
        name: 'get_api_spec',
        title: '공통 API 명세 조회',
        description:
          '프로젝트의 공통 고정 문서 API 명세(api_spec)를 AI용 Markdown으로 반환합니다. tags/repos 필터와 분할 읽기를 지원합니다.',
        inputSchema: GetApiSpecInput,
        readOnly: true,
        execute: (principal, args) => this.runGetApiSpec(principal, args),
      },
    ];
  }

  async runListDevDocs(
    principal: McpPrincipal,
    rawArgs: unknown,
  ): Promise<McpToolResult<unknown>> {
    const denied = await this.guard.checkRead(principal);
    if (denied) {
      return denied;
    }
    return this.guard.run(async () => {
      const input = ListDevDocsInput.parse(rawArgs);
      const resolved = await this.guard.resolveProject(
        principal,
        input.projectKey,
      );
      if (!resolved.ok) {
        return resolved;
      }
      const tree = await this.trees.tree(principal.actor.userId, {
        ws: principal.actor.slug,
        projectKey: resolved.project.key,
      });
      return {
        ok: true,
        data: {
          projectKey: resolved.project.key,
          ...filterTree(tree, input),
        },
      };
    });
  }

  async runReadDevDoc(
    principal: McpPrincipal,
    rawArgs: unknown,
  ): Promise<McpToolResult<unknown>> {
    const denied = await this.guard.checkRead(principal);
    if (denied) {
      return denied;
    }
    return this.guard.run(async () => {
      const input = ReadDevDocInput.parse(rawArgs);
      const resolved = await this.guard.resolveProject(
        principal,
        input.projectKey,
      );
      if (!resolved.ok) {
        return resolved;
      }
      const reading = await this.docRead.readDevDoc(
        principal.actor.userId,
        {
          ws: principal.actor.slug,
          projectKey: resolved.project.key,
          devDocId: input.devDocId,
        },
        {
          variant: input.variant,
          filter: {
            tags: input.tags,
            repos: input.repos,
            tables: input.tables,
          },
        },
      );
      const chunk = sliceMarkdownChunk(
        reading.markdown,
        input.offset,
        input.limit,
      );
      return {
        ok: true,
        data: {
          devDocId: reading.devDocId,
          documentId: reading.documentId,
          kind: reading.kind,
          title: reading.title,
          path: reading.path,
          variant: reading.variant,
          rev: reading.rev,
          updatedAt: reading.updatedAt,
          frontmatter: reading.frontmatter,
          outlineOnly: reading.outlineOnly,
          sections: sectionsInChunk(reading, chunk),
          ...chunk,
        },
      };
    });
  }

  async runGetApiSpec(
    principal: McpPrincipal,
    rawArgs: unknown,
  ): Promise<McpToolResult<unknown>> {
    const denied = await this.guard.checkRead(principal);
    if (denied) {
      return denied;
    }
    return this.guard.run(async () => {
      const input = GetApiSpecInput.parse(rawArgs);
      const resolved = await this.guard.resolveProject(
        principal,
        input.projectKey,
      );
      if (!resolved.ok) {
        return resolved;
      }
      const reading = await this.fixedDocs.read(
        principal.actor.userId,
        { ws: principal.actor.slug, projectKey: resolved.project.key },
        DevDocKind.enum.api_spec,
        { tags: input.tags, repos: input.repos },
      );
      const chunk = sliceMarkdownChunk(
        reading.markdown,
        input.offset,
        input.limit,
      );
      return {
        ok: true,
        data: {
          projectKey: resolved.project.key,
          kind: DevDocKind.enum.api_spec,
          outlineOnly: reading.outlineOnly,
          ...chunk,
        },
      };
    });
  }
}
