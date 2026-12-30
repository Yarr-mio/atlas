import { Inject, Injectable } from '@nestjs/common';
import {
  AgentScope,
  DevBranchName,
  DevDocCategory,
  DevDocTitle,
  MarkdownVariant,
  ProjectKey,
} from '@polaris/schema';
import { z } from 'zod';
import type { McpPrincipal } from '@/mcp/core/mcp-principal.ts';
import { devDocEditFor } from '@/mcp/core/write-receipt.ts';
import type {
  McpToolDefinition,
  McpToolGroup,
  McpToolResult,
} from '@/mcp/core/mcp-tool.ts';
import { McpToolGuard } from '@/mcp/core/mcp-tool-guard.ts';
import {
  hasNoNul,
  MCP_SECTION_TITLE_MAX,
  WRITE_HAS_NUL,
  WriteText,
} from '@/mcp/core/write-limits.ts';
import { CommonDevDocService } from '@/modules/dev-doc/common-dev-doc.service.ts';
import { DevDocAgentWriteService } from '@/modules/dev-doc/dev-doc-agent-write.service.ts';
import { DevDocService } from '@/modules/dev-doc/dev-doc.service.ts';
import { hasTargetSection } from '@/modules/dev-doc/markdown-edit.ts';

const CreateDevDocToolInput = z.object({
  projectKey: ProjectKey,
  title: DevDocTitle.refine(hasNoNul, WRITE_HAS_NUL),
  common: z.boolean().default(false),
  branchId: z.uuid().optional(),
  branchName: DevBranchName.refine(hasNoNul, WRITE_HAS_NUL).optional(),
  repositoryId: z.uuid().nullable().optional(),
  category: DevDocCategory.optional(),
  markdown: WriteText.optional(),
  variant: MarkdownVariant.optional(),
});

const EditDevDocOp = z.enum([
  'replace_section',
  'append_section',
  'delete_section',
  'str_replace',
]);

const EditDevDocToolInput = z.object({
  projectKey: ProjectKey,
  devDocId: z.uuid(),
  op: EditDevDocOp,
  variant: MarkdownVariant.optional(),
  baseRev: z
    .string()
    .min(1)
    .optional()
    .describe(
      '문서 전체 잠금. 새 섹션 추가나 sectionTitle 없는 str_replace에 사용',
    ),
  sectionTitle: z
    .string()
    .min(1)
    .max(MCP_SECTION_TITLE_MAX)
    .refine(hasNoNul, WRITE_HAS_NUL)
    .optional(),
  sectionIndex: z.number().int().min(0).optional(),
  expectedSectionHash: z
    .string()
    .min(1)
    .optional()
    .describe(
      '대상 섹션 잠금. 본문을 읽을 때 받은 sections[].sectionHash. 함께 보낸 baseRev보다 우선. 새 섹션 추가나 sectionTitle 없는 str_replace에는 쓸 수 없음',
    ),
  content: WriteText.optional(),
  appendToExisting: z.boolean().optional(),
  oldStr: WriteText.optional(),
  newStr: WriteText.optional(),
});

const SECTION_LOCK_WITHOUT_TITLE =
  'expectedSectionHash로 잠그려면 sectionTitle이 필요합니다. 섹션을 정하지 않는 str_replace는 baseRev로 잠그세요.';
const SECTION_LOCK_ON_NEW_SECTION =
  'expectedSectionHash는 이미 있는 섹션을 고칠 때만 쓸 수 있습니다. 새 섹션 추가는 baseRev로 잠그세요.';

function invalidInput(message: string): McpToolResult<never> {
  return { ok: false, code: 'agent.invalid_input', message };
}

/** 개발 · 공통 문서 생성 및 H2 섹션 단위 수정 MCP 도구 묶음 */
@Injectable()
export class DevDocWriteTools implements McpToolGroup {
  private readonly guard: McpToolGuard;
  private readonly devDocs: DevDocService;
  private readonly commonDocs: CommonDevDocService;
  private readonly agentWrite: DevDocAgentWriteService;

  constructor(
    @Inject(McpToolGuard) guard: McpToolGuard,
    @Inject(DevDocService) devDocs: DevDocService,
    @Inject(CommonDevDocService) commonDocs: CommonDevDocService,
    @Inject(DevDocAgentWriteService) agentWrite: DevDocAgentWriteService,
  ) {
    this.guard = guard;
    this.devDocs = devDocs;
    this.commonDocs = commonDocs;
    this.agentWrite = agentWrite;
  }

  definitions(): readonly McpToolDefinition[] {
    return [
      {
        name: 'create_dev_doc',
        title: '개발·공통 문서 생성',
        description:
          '새 브랜치 개발 문서 또는 공통 자유 문서를 생성하고 선택적으로 초기 Markdown을 저장합니다 (write 스코프 필요, 역연산 저장).',
        inputSchema: CreateDevDocToolInput,
        readOnly: false,
        execute: (principal, args) => this.runCreateDevDoc(principal, args),
      },
      {
        name: 'edit_dev_doc',
        title: '개발·공통 문서 수정',
        description:
          'H2 섹션 단위(replace_section · append_section · delete_section) 또는 str_replace로 개발/공통 문서를 수정합니다 (write 스코프 필요, 역연산 저장). 읽은 뒤 바뀐 내용을 덮어쓰지 않으려면 read_dev_doc의 sections[].sectionHash를 expectedSectionHash로 보내세요. 그 섹션이 그대로면 사람이 다른 섹션을 고치는 중이어도 수정됩니다. 수정 응답의 sections에는 방금 쓴 섹션에만 sectionHash가 있으니, 다른 섹션은 본문을 읽을 때 받은 값을 쓰거나 다시 읽으세요. 잠그지 않고 일부만 고쳤으면 고친 섹션에도 없으니 다시 읽으세요. 수정 응답의 rev는 함께 보낸 baseRev가 수정 직전 문서와 같았을 때만 있고, 아니면 null입니다. null이면 baseRev로 잠그기 전에 문서를 다시 읽으세요. baseRev는 문서 전체를 잠가 다른 섹션만 바뀌어도 document.rev_conflict가 납니다. 너무 길어 sectionHash가 없는 섹션의 일부나 첫 H2 앞 머리말은 잠금 값 없이 str_replace로 고치세요(머리말은 sectionTitle도 없이). oldStr이 정확히 한 번 맞을 때만 수정돼 안전합니다.',
        inputSchema: EditDevDocToolInput,
        readOnly: false,
        execute: (principal, args) => this.runEditDevDoc(principal, args),
      },
    ];
  }

  async runCreateDevDoc(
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
    return this.guard.run<unknown>(async () => {
      const input = CreateDevDocToolInput.parse(rawArgs);
      if (input.common && input.variant === MarkdownVariant.enum.agent) {
        return invalidInput('공통 문서는 human 본문만 지원합니다.');
      }
      const resolved = await this.guard.resolveProject(
        principal,
        input.projectKey,
      );
      if (!resolved.ok) {
        return resolved;
      }
      const projectParams = {
        ws: principal.actor.slug,
        projectKey: resolved.project.key,
      };
      const devDoc = input.common
        ? await this.commonDocs.create(principal.actor.userId, projectParams, {
            title: input.title,
          })
        : await this.createBranchDoc(principal, projectParams, input);
      if (isFailure(devDoc)) {
        return devDoc;
      }
      if (input.markdown === undefined) {
        return {
          ok: true,
          data: {
            devDoc,
            documentId: devDoc.documents.human,
            changeId: null,
            rev: null,
          },
        };
      }
      return this.writeInitialOrDiscard(principal, {
        projectParams,
        devDoc,
        markdown: input.markdown,
        variant: input.variant,
      });
    });
  }

  private async writeInitialOrDiscard(
    principal: McpPrincipal,
    req: {
      projectParams: { ws: string; projectKey: string };
      devDoc: { id: string };
      markdown: string;
      variant?: MarkdownVariant;
    },
  ): Promise<McpToolResult<unknown>> {
    try {
      const written = await this.agentWrite.writeInitialMarkdown(
        principal.actor.userId,
        { ...req.projectParams, devDocId: req.devDoc.id },
        { markdown: req.markdown, variant: req.variant },
        principal.grantId,
      );
      return { ok: true, data: { devDoc: req.devDoc, ...written } };
    } catch (error) {
      await this.agentWrite
        .discardDraftDoc(principal.actor.userId, {
          ...req.projectParams,
          devDocId: req.devDoc.id,
        })
        .catch(() => undefined);
      throw error;
    }
  }

  async runEditDevDoc(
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
      const input = EditDevDocToolInput.parse(rawArgs);
      const validation = validateEditInput(input);
      if (validation) {
        return validation;
      }
      const resolved = await this.guard.resolveProject(
        principal,
        input.projectKey,
      );
      if (!resolved.ok) {
        return resolved;
      }
      const data = await this.agentWrite.editMarkdown(
        principal.actor.userId,
        {
          ws: principal.actor.slug,
          projectKey: resolved.project.key,
          devDocId: input.devDocId,
        },
        input,
        principal.grantId,
      );
      return { ok: true, data: devDocEditFor(principal, data) };
    });
  }

  private async createBranchDoc(
    principal: McpPrincipal,
    projectParams: { ws: string; projectKey: string },
    input: z.infer<typeof CreateDevDocToolInput>,
  ) {
    if (!input.category) {
      return invalidInput('브랜치 개발 문서에는 category가 필요합니다.');
    }
    if ((input.branchId === undefined) === (input.branchName === undefined)) {
      return invalidInput('branchId 또는 branchName 중 하나만 필요합니다.');
    }
    return this.devDocs.create(principal.actor.userId, projectParams, {
      branchId: input.branchId,
      branchName: input.branchName,
      repositoryId: input.repositoryId,
      category: input.category,
      title: input.title,
    });
  }
}

function isFailure(value: unknown): value is McpToolResult<never> {
  return (
    typeof value === 'object' &&
    value !== null &&
    'ok' in value &&
    (value as { ok?: unknown }).ok === false
  );
}

function validateEditInput(
  input: z.infer<typeof EditDevDocToolInput>,
): McpToolResult<never> | null {
  if (input.op === EditDevDocOp.enum.str_replace) {
    if (input.oldStr === undefined || input.newStr === undefined) {
      return invalidInput('str_replace에는 oldStr과 newStr이 필요합니다.');
    }
  } else if (!input.sectionTitle) {
    return invalidInput(`${input.op}에는 sectionTitle이 필요합니다.`);
  }
  if (input.expectedSectionHash === undefined || hasTargetSection(input)) {
    return null;
  }
  return invalidInput(
    input.sectionTitle
      ? SECTION_LOCK_ON_NEW_SECTION
      : SECTION_LOCK_WITHOUT_TITLE,
  );
}
