import type { FlowStepType } from '@polaris/schema';
import { Panel } from '@xyflow/react';
import { Shapes } from 'lucide-react';
import type { DragEvent } from 'react';
import { TOOL_ICON } from '@/editors/flow/components/flow-tool-icons';
import {
  FlowPlaceTool,
  FlowPointerTool,
  type FlowTool,
  isStepTool,
  MAIN_STEP_TOOLS,
  MORE_STEP_TOOLS,
  STEP_DRAG_TYPE,
  TOOL_LABEL,
} from '@/editors/flow/lib/flow-tools';
import { CommentToolButton } from '@/editors/canvas';
import { IconButton, Menu, MenuItem } from '@/ui';

const MORE_LABEL = '도형 더보기';
const POINTER_TOOLS: readonly FlowTool[] = [
  FlowPointerTool.Select,
  FlowPointerTool.Hand,
];
const PLACE_TOOLS: readonly FlowTool[] = [
  FlowPlaceTool.Text,
  FlowPlaceTool.Connector,
  FlowPlaceTool.Memo,
];

export interface FlowToolbarProps {
  tool: FlowTool;
  onTool: (tool: FlowTool) => void;
}

const startStepDrag = (stepType: FlowStepType) => (event: DragEvent) => {
  event.dataTransfer.setData(STEP_DRAG_TYPE, stepType);
};

interface ToolButtonProps extends Pick<FlowToolbarProps, 'onTool'> {
  tool: FlowTool;
  current: FlowTool;
}

function ToolButton({ tool, current, onTool }: ToolButtonProps) {
  return (
    <IconButton
      variant="ghost"
      label={TOOL_LABEL[tool]}
      icon={TOOL_ICON[tool]}
      selected={tool === current}
      onClick={() => onTool(tool)}
      {...(isStepTool(tool)
        ? { draggable: true, onDragStart: startStepDrag(tool) }
        : {})}
    />
  );
}

function Divider() {
  return <span aria-hidden className="mx-1 h-6 w-px bg-border" />;
}

function MoreShapes({ tool, onTool }: FlowToolbarProps) {
  return (
    <Menu
      label={MORE_LABEL}
      trigger={(props) => (
        <IconButton
          variant="ghost"
          label={MORE_LABEL}
          icon={<Shapes />}
          selected={isStepTool(tool) && MORE_STEP_TOOLS.includes(tool)}
          {...props}
        />
      )}
    >
      {MORE_STEP_TOOLS.map((stepType) => (
        <MenuItem
          key={stepType}
          icon={TOOL_ICON[stepType]}
          onSelect={() => onTool(stepType)}
        >
          {TOOL_LABEL[stepType]}
        </MenuItem>
      ))}
    </Menu>
  );
}

/** 아래 가운데 도구 모음(FL-3 · DS-9). 고른 도구는 파란 바탕, 단계 도구는 캔버스로 끌어 놓을 수 있다 */
export function FlowToolbar({ tool, onTool }: FlowToolbarProps) {
  const button = (each: FlowTool) => (
    <ToolButton key={each} tool={each} current={tool} onTool={onTool} />
  );
  return (
    <Panel position="bottom-center">
      <div
        role="toolbar"
        aria-label="흐름 도구"
        className="flex items-center gap-1 rounded-card border border-border-subtle bg-surface p-1 shadow-popover"
      >
        {POINTER_TOOLS.map(button)}
        <Divider />
        {MAIN_STEP_TOOLS.map(button)}
        <MoreShapes tool={tool} onTool={onTool} />
        <Divider />
        {PLACE_TOOLS.map(button)}
        <Divider />
        <CommentToolButton />
      </div>
    </Panel>
  );
}
