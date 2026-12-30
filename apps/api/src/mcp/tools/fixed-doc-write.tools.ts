import { Inject, Injectable } from '@nestjs/common';
import {
  AgentScope,
  ArchitectureEditOp,
  EnvironmentEditOp,
  ERD_NEW_COLUMNS_MAX,
  ErdEditOp,
  fitsNewColumns,
  FIXED_DOC_OPS_MAX,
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
import {
  fitsWriteLimit,
  WRITE_HAS_NUL,
  WRITE_TOO_LONG,
} from '@/mcp/core/write-limits.ts';
import {
  FixedDocAgentWriteService,
  type FixedDocEditRequest,
} from '@/modules/dev-doc/fixed-doc-agent-write.service.ts';

const NUL = '\\u0000';

/** JSON으로 바꾼 글에서 NUL은 이스케이프돼 보인다. 앞의 역슬래시가 짝수 개여야 진짜 NUL이다 */
const isStorable = (value: unknown): boolean =>
  !JSON.stringify(value).replaceAll('\\\\', '').includes(NUL);

function editInput<Op extends z.ZodType>(opSchema: Op) {
  return z.object({
    projectKey: ProjectKey,
    baseRev: z
      .string()
      .min(1)
      .optional()
      .describe(
        'read_dev_doc이 준 rev. 보내면 그 뒤 문서가 바뀌었을 때 거절합니다',
      ),
    ops: z
      .array(opSchema)
      .min(1)
      .max(FIXED_DOC_OPS_MAX)
      .refine(fitsWriteLimit, WRITE_TOO_LONG)
      .refine(isStorable, WRITE_HAS_NUL),
  });
}

const TOO_MANY_COLUMNS = `새 테이블의 컬럼은 한 요청에 모두 합쳐 ${ERD_NEW_COLUMNS_MAX}개까지 쓸 수 있습니다. 나누어 보내세요.`;

const EditErdInput = editInput(ErdEditOp).refine(
  ({ ops }) => fitsNewColumns(ops),
  { path: ['ops'], message: TOO_MANY_COLUMNS },
);
const EditArchitectureInput = editInput(ArchitectureEditOp);
const EditEnvironmentInput = editInput(EnvironmentEditOp);

const COMMON_RULES =
  'ops는 순서대로 적용되고 하나라도 거절되면 모두 저장하지 않습니다. 앞 연산이 만든 항목을 뒤 연산이 이름으로 쓸 수 있습니다. 수정에서 보내지 않은 칸은 그대로 남습니다. 바로 반영되며 changeId로 revert_change를 부르면 되돌립니다 (write 스코프 필요).';
const TEXT_RULES =
  'append_section · replace_section · delete_section은 그 글 안의 H2 제목으로, str_replace는 정확히 한 번 나오는 글로 고칩니다. content에는 H2 제목을 넣지 말고, 제목마다 연산을 나누세요.';
const SECRET_RULE =
  '실제 키 · 비밀번호 · 토큰은 적지 마세요. 비밀 값으로 보이면 거절합니다.';

const ERD_DESCRIPTION = [
  '공통 문서 ERD의 테이블 · 컬럼 · 관계를 추가 · 수정 · 삭제합니다.',
  '먼저 read_dev_doc으로 있는 테이블을 확인하세요. 테이블과 컬럼은 이름이나 id로 가리킵니다. 관계의 foreignKey는 외래키 컬럼, references는 그것이 가리키는 컬럼입니다.',
  '테이블을 지우면 그 컬럼과 관계도 함께 사라집니다. 관련된 테이블은 한 번에 보내세요. 새 테이블은 있던 테이블 아래에 나란히 놓입니다.',
  `새 테이블의 컬럼은 한 요청에 모두 합쳐 ${ERD_NEW_COLUMNS_MAX}개까지입니다. 더 많으면 나누어 보내세요.`,
  COMMON_RULES,
].join(' ');

const ARCHITECTURE_DESCRIPTION = [
  '공통 문서 아키텍처 개요의 노드 · 화살표와 설명 글을 추가 · 수정 · 삭제합니다.',
  '먼저 read_dev_doc으로 있는 노드를 확인하세요. 노드는 이름이나 id로 가리킵니다.',
  `설명 글은 읽기 결과의 '## 설명' 아래 내용입니다. ${TEXT_RULES}`,
  SECRET_RULE,
  COMMON_RULES,
].join(' ');

const ENVIRONMENT_DESCRIPTION = [
  '공통 문서 환경 · 배포의 환경 · 환경 변수와 실행 · 배포 절차 글을 추가 · 수정 · 삭제합니다.',
  '먼저 read_dev_doc으로 있는 항목을 확인하세요. 환경과 환경 변수는 이름이나 id로 가리킵니다. 환경 변수의 값은 저장하지 않습니다. 이름 · 설명 · 예시만 적고, 비밀 변수(secret: true)에는 예시도 적지 않습니다. 환경의 담당자는 사람이 웹에서 정합니다.',
  `절차 글은 읽기 결과의 '## 실행 · 배포 절차' 아래 내용입니다. ${TEXT_RULES}`,
  SECRET_RULE,
  COMMON_RULES,
].join(' ');

/** ERD · 아키텍처 개요 · 환경 배포 쓰기 MCP 도구 묶음(W14-11) */
@Injectable()
export class FixedDocWriteTools implements McpToolGroup {
  private readonly guard: McpToolGuard;
  private readonly writer: FixedDocAgentWriteService;

  constructor(
    @Inject(McpToolGuard) guard: McpToolGuard,
    @Inject(FixedDocAgentWriteService) writer: FixedDocAgentWriteService,
  ) {
    this.guard = guard;
    this.writer = writer;
  }

  definitions(): readonly McpToolDefinition[] {
    return [
      {
        name: 'edit_erd',
        title: 'ERD 수정',
        description: ERD_DESCRIPTION,
        inputSchema: EditErdInput,
        readOnly: false,
        execute: (principal, args) =>
          this.execute(
            principal,
            () => EditErdInput.parse(args),
            (req) => this.writer.editErd(req),
          ),
      },
      {
        name: 'edit_architecture',
        title: '아키텍처 개요 수정',
        description: ARCHITECTURE_DESCRIPTION,
        inputSchema: EditArchitectureInput,
        readOnly: false,
        execute: (principal, args) =>
          this.execute(
            principal,
            () => EditArchitectureInput.parse(args),
            (req) => this.writer.editArchitecture(req),
          ),
      },
      {
        name: 'edit_environment',
        title: '환경 · 배포 수정',
        description: ENVIRONMENT_DESCRIPTION,
        inputSchema: EditEnvironmentInput,
        readOnly: false,
        execute: (principal, args) =>
          this.execute(
            principal,
            () => EditEnvironmentInput.parse(args),
            (req) => this.writer.editEnvironment(req),
          ),
      },
    ];
  }

  private async execute<Op>(
    principal: McpPrincipal,
    parse: () => { projectKey: string; baseRev?: string; ops: Op[] },
    write: (req: FixedDocEditRequest<Op>) => Promise<unknown>,
  ): Promise<McpToolResult<unknown>> {
    const denied = await this.guard.checkWrite(
      principal,
      AgentScope.enum.write,
    );
    if (denied) {
      return denied;
    }
    return this.guard.run(async () => {
      const { projectKey, baseRev, ops } = parse();
      const resolved = await this.guard.resolveProject(principal, projectKey);
      if (!resolved.ok) {
        return resolved;
      }
      const data = await write({
        userId: principal.actor.userId,
        params: { ws: principal.actor.slug, projectKey: resolved.project.key },
        viaGrantId: principal.grantId,
        baseRev,
        ops,
      });
      return { ok: true, data };
    });
  }
}
