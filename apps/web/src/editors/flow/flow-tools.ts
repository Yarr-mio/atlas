import { FLOW_STEP_LABEL } from '@polaris/doc-model';
import { FlowStepType } from '@polaris/schema';

/** 도구 모음 도구(FL-3). 단계 도구는 단계 유형 그대로다 */
export const FlowPointerTool = {
  Select: 'select',
  Hand: 'hand',
} as const;

export const FlowPlaceTool = {
  Text: 'text',
  Connector: 'connector',
  Memo: 'memo',
} as const;

export type FlowTool =
  | (typeof FlowPointerTool)[keyof typeof FlowPointerTool]
  | (typeof FlowPlaceTool)[keyof typeof FlowPlaceTool]
  | FlowStepType;

/** 도구 모음에 바로 보이는 단계 도구(순서대로) */
export const MAIN_STEP_TOOLS: readonly FlowStepType[] = [
  FlowStepType.enum.screen,
  FlowStepType.enum.action,
  FlowStepType.enum.decision,
  FlowStepType.enum.start,
  FlowStepType.enum.end,
  FlowStepType.enum.process,
];

/** `도형 더보기` 안 단계 도구 */
export const MORE_STEP_TOOLS: readonly FlowStepType[] = [
  FlowStepType.enum.ellipse,
  FlowStepType.enum.io,
  FlowStepType.enum.document,
  FlowStepType.enum.database,
  FlowStepType.enum.manual_input,
];

export const TOOL_LABEL: Readonly<Record<FlowTool, string>> = {
  [FlowPointerTool.Select]: '선택',
  [FlowPointerTool.Hand]: '손',
  [FlowPlaceTool.Text]: '텍스트',
  [FlowPlaceTool.Connector]: '연결선',
  [FlowPlaceTool.Memo]: '메모',
  ...FLOW_STEP_LABEL,
};

export function isStepTool(tool: FlowTool): tool is FlowStepType {
  return FlowStepType.safeParse(tool).success;
}

/** 끌어 놓을 때 단계 유형을 싣는 dataTransfer 형식(FL-4) */
export const STEP_DRAG_TYPE = 'application/x-polaris-flow-step';
