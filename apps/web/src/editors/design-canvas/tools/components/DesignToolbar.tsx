import { Panel } from '@xyflow/react';
import { Shapes } from 'lucide-react';
import { FrameSizeItems } from '@/editors/design-canvas/tools/components/FrameSizeItems';
import { TOOL_ICON } from '@/editors/design-canvas/tools/components/tool-icons';
import {
  DesignTool,
  DISABLED_TOOLS,
  SHAPE_TOOLS,
  TOOL_LABEL,
  TOOL_SHORTCUT,
} from '@/editors/design-canvas/tools/lib/design-tools';
import { type FramePreset } from '@/editors/design-canvas/lib/frame-presets';
import { IconButton, Menu, MenuItem } from '@/ui';

const SHAPES_LABEL = '도형';
/** F 단축키가 여는 프레임 크기 메뉴 단추 */
export const FRAME_MENU_ATTRIBUTE = 'data-frame-menu';

export interface DesignToolbarProps {
  tool: DesignTool;
  onTool: (tool: DesignTool) => void;
  onAddFrame: (preset: FramePreset) => void;
  /** 이미지 도구: 파일 고르기. 올릴 곳이 없으면 꺼진다 */
  onPickImage: (() => void) | undefined;
}

function Divider() {
  return <span aria-hidden className="mx-1 h-6 w-px bg-border" />;
}

interface ToolButtonProps {
  tool: DesignTool;
  current: DesignTool;
  onClick: () => void;
  disabled?: boolean;
}

function ToolButton({ tool, current, onClick, disabled }: ToolButtonProps) {
  return (
    <IconButton
      variant="ghost"
      label={TOOL_LABEL[tool]}
      icon={TOOL_ICON[tool]}
      selected={tool === current}
      disabled={disabled || DISABLED_TOOLS.has(tool)}
      onClick={onClick}
    />
  );
}

function FrameMenu({ onAddFrame }: Pick<DesignToolbarProps, 'onAddFrame'>) {
  return (
    <Menu
      label="프레임 크기"
      trigger={(props) => (
        <IconButton
          variant="ghost"
          label={TOOL_LABEL.frame}
          icon={TOOL_ICON.frame}
          {...{ [FRAME_MENU_ATTRIBUTE]: '' }}
          {...props}
        />
      )}
    >
      <FrameSizeItems onAdd={onAddFrame} />
    </Menu>
  );
}

function ShapeMenu({
  tool,
  onTool,
}: Pick<DesignToolbarProps, 'tool' | 'onTool'>) {
  const current = SHAPE_TOOLS.find((shape) => shape === tool);
  return (
    <Menu
      label={SHAPES_LABEL}
      trigger={(props) => (
        <IconButton
          variant="ghost"
          label={SHAPES_LABEL}
          icon={current ? TOOL_ICON[current] : <Shapes />}
          selected={current !== undefined}
          {...props}
        />
      )}
    >
      {SHAPE_TOOLS.map((shape) => (
        <MenuItem
          key={shape}
          icon={TOOL_ICON[shape]}
          selected={shape === tool}
          shortcut={
            shape === DesignTool.Arrow ? 'Shift+L · A' : TOOL_SHORTCUT[shape]
          }
          onSelect={() => onTool(shape)}
        >
          {TOOL_LABEL[shape]}
        </MenuItem>
      ))}
    </Menu>
  );
}

/**
 * 아래 가운데 도구 모음(CV-1 · DS-9, 흐름 도구 모음과 같은 모양 · 자리): 선택 · 손 | 프레임 · 도형 · 자유선 · 텍스트 |
 * 번호 핀(꺼 둠) · 이미지 · 댓글(꺼 둠). 고른 도구는 파란 바탕
 */
export function DesignToolbar({
  tool,
  onTool,
  onAddFrame,
  onPickImage,
}: DesignToolbarProps) {
  const button = (each: DesignTool, onClick = () => onTool(each)) => (
    <ToolButton key={each} tool={each} current={tool} onClick={onClick} />
  );
  return (
    <Panel position="bottom-center">
      <div
        role="toolbar"
        aria-label="디자인 도구"
        className="flex items-center gap-1 rounded-card border border-border-subtle bg-surface p-1 shadow-popover"
      >
        {button(DesignTool.Select)}
        {button(DesignTool.Hand)}
        <Divider />
        <FrameMenu onAddFrame={onAddFrame} />
        <ShapeMenu tool={tool} onTool={onTool} />
        {button(DesignTool.Freehand)}
        {button(DesignTool.Text)}
        <Divider />
        {button(DesignTool.Pin)}
        <ToolButton
          tool={DesignTool.Image}
          current={tool}
          disabled={!onPickImage}
          onClick={() => onPickImage?.()}
        />
        {button(DesignTool.Comment)}
      </div>
    </Panel>
  );
}
