import { Inject, Injectable } from '@nestjs/common';
import {
  AgentScope,
  FlowEditOp,
  IaEditOp,
  PLANNING_OPS_MAX,
  PlanningKind,
  PolicyEditOp,
  PrdEditOp,
  ProjectKey,
  PROPOSAL_INTENT_MAX,
  ScreenCanvasEditOp,
  ScreenSpecEditOp,
} from '@polaris/schema';
import { z } from 'zod';
import type { McpPrincipal } from '@/mcp/core/mcp-principal.ts';
import { planningEditFor } from '@/mcp/core/write-receipt.ts';
import type {
  McpToolDefinition,
  McpToolGroup,
  McpToolResult,
} from '@/mcp/core/mcp-tool.ts';
import { McpToolGuard } from '@/mcp/core/mcp-tool-guard.ts';
import { fitsWriteLimit, WRITE_TOO_LONG } from '@/mcp/core/write-limits.ts';
import { PlanningAgentWriteService } from '@/modules/planning-proposal/planning-agent-write.service.ts';
import type { AnyPlanningOp } from '@/modules/planning-proposal/planning-ops-dispatcher.ts';

function makeEditInput<T extends z.ZodTypeAny>(opSchema: T) {
  return z.object({
    projectKey: ProjectKey,
    documentId: z.uuid().optional(),
    baseRev: z.string().min(1).optional(),
    intent: z.string().trim().min(1).max(PROPOSAL_INTENT_MAX),
    ops: z
      .array(opSchema)
      .min(1)
      .max(PLANNING_OPS_MAX)
      .refine(fitsWriteLimit, WRITE_TOO_LONG),
  });
}

const EditPrdInput = makeEditInput(PrdEditOp);
const EditIaInput = makeEditInput(IaEditOp);
const EditPolicyInput = makeEditInput(PolicyEditOp);
const EditFlowInput = makeEditInput(FlowEditOp);
const EditScreenSpecsInput = makeEditInput(ScreenSpecEditOp);
const EditScreenCanvasInput = makeEditInput(ScreenCanvasEditOp);

const PLANNING_WRITE_SCOPES = [
  AgentScope.enum.propose,
  AgentScope.enum.write,
] as const;

interface ToolSpec {
  name: string;
  title: string;
  description: string;
  kind: PlanningKind;
  schema: ReturnType<typeof makeEditInput>;
}

const TOOL_SPECS: readonly ToolSpec[] = [
  {
    name: 'edit_prd',
    title: 'PRD 부분 편집 · 제안',
    description:
      'PRD 문서의 문서 정보 · 절 본문 · 표 행을 ops[] 단위로 편집합니다. 프로젝트 정책과 스코프 교집합에 따라 바로 반영되거나 제안으로 분리 저장됩니다. 빈 절을 채우면 추가, 내용이 있는 절에 덧붙이거나 바꾸면 수정으로 판정합니다.',
    kind: PlanningKind.enum.prd,
    schema: EditPrdInput,
  },
  {
    name: 'edit_ia',
    title: 'IA 부분 편집 · 제안',
    description:
      'IA 문서의 노드 · 이동 연결을 ops[] 단위로 편집합니다. 정책에 따라 생성/수정·삭제가 바로 반영 또는 제안으로 분리됩니다.',
    kind: PlanningKind.enum.ia,
    schema: EditIaInput,
  },
  {
    name: 'edit_policy',
    title: '정책 정의표 부분 편집 · 제안',
    description:
      '정책 정의표의 표 · 열 · 행 · 셀 · 관계선을 ops[] 단위로 편집합니다. 정책에 따라 바로 반영 또는 제안으로 분리됩니다.',
    kind: PlanningKind.enum.policy,
    schema: EditPolicyInput,
  },
  {
    name: 'edit_flow',
    title: '사용자 흐름 부분 편집 · 제안',
    description:
      '사용자 흐름의 흐름 · 단계 · 연결선 · 텍스트/메모를 ops[] 단위로 편집합니다. 정책에 따라 바로 반영 또는 제안으로 분리됩니다.',
    kind: PlanningKind.enum.flow,
    schema: EditFlowInput,
  },
  {
    name: 'edit_screen_specs',
    title: '화면 명세 텍스트 부분 편집 · 제안',
    description:
      '화면 설계 문서의 디스크립션 · 화면 상태 · 기능 명세 · 인수 기준만 ops[] 단위로 편집합니다(도형 · 좌표 편집 제외).',
    kind: PlanningKind.enum.screens,
    schema: EditScreenSpecsInput,
  },
  {
    name: 'edit_screen_canvas',
    title: '화면 설계 캔버스 도형 · 레이아웃 편집 · 제안',
    description:
      '화면 설계(screens) 캔버스의 프레임 · 그룹 · 도형 · 텍스트 · 선 노드를 ops[] 단위로 생성 · 수정 · 이동 · 삭제하고 클릭 화면 전환 · 시작 화면을 설정합니다. 같은 호출 내 ref/parentRef/clickTargetRef로 부모-자식 및 화면 전환을 한 번에 구성할 수 있습니다. 시작 화면은 문서에 하나입니다. 아직 없으면 지정(add_node의 start: true · set_start_screen)을 추가로, 이미 있으면 수정으로 판정합니다. 그래서 수정을 제안하는 정책에서 시작 화면이 이미 있으면 새 화면과 딸린 내용은 바로 반영되고 시작 화면 지정만 제안이 됩니다. 그 화면은 이미 문서에 있으니 다시 만들지 마세요. rect의 x · y는 부모의 왼쪽 위 기준이고, 부모가 없는 최상위 노드만 캔버스 기준입니다(예: x=600인 프레임의 왼쪽 끝에서 24 떨어진 버튼은 x=624가 아니라 x=24).',
    kind: PlanningKind.enum.screens,
    schema: EditScreenCanvasInput,
  },
];

/** 기획 문서 5종 쓰기 · 제안 MCP 도구 묶음(W14-05) */
@Injectable()
export class PlanningWriteTools implements McpToolGroup {
  private readonly guard: McpToolGuard;
  private readonly writer: PlanningAgentWriteService;

  constructor(
    @Inject(McpToolGuard) guard: McpToolGuard,
    @Inject(PlanningAgentWriteService) writer: PlanningAgentWriteService,
  ) {
    this.guard = guard;
    this.writer = writer;
  }

  definitions(): readonly McpToolDefinition[] {
    return TOOL_SPECS.map((spec) => ({
      name: spec.name,
      title: spec.title,
      description: spec.description,
      inputSchema: spec.schema,
      readOnly: false,
      execute: (principal, args) => this.execute(principal, spec, args),
    }));
  }

  async execute(
    principal: McpPrincipal,
    spec: ToolSpec,
    rawArgs: unknown,
  ): Promise<McpToolResult<unknown>> {
    const denied = await this.guard.checkWriteAny(
      principal,
      PLANNING_WRITE_SCOPES,
    );
    if (denied) {
      return denied;
    }
    return this.guard.run(async () => {
      const parsed = spec.schema.parse(rawArgs);
      const resolved = await this.guard.resolveProject(
        principal,
        parsed.projectKey,
      );
      if (!resolved.ok) {
        return resolved;
      }
      const data = await this.writer.applyEdit(
        principal.actor.userId,
        { ws: principal.actor.slug, projectKey: resolved.project.key },
        {
          kind: spec.kind,
          documentId: parsed.documentId,
          baseRev: parsed.baseRev,
          intent: parsed.intent,
          ops: parsed.ops as AnyPlanningOp[],
        },
        {
          grantId: principal.grantId,
          clientName: principal.clientName,
          scopes: principal.scopes,
        },
      );
      return { ok: true, data: planningEditFor(principal, data) };
    });
  }
}
