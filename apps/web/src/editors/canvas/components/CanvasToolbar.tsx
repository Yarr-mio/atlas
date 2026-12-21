import { Panel } from '@xyflow/react';
import { MessageSquarePlus } from 'lucide-react';
import { COMMENT_TOOL_LABEL } from '@/editors/canvas/components/CommentToolButton';
import { useCommentTool } from '@/editors/canvas/hooks/comment-tool';
import type {
  CanvasAction,
  CanvasToolbarProps,
} from '@/editors/canvas/lib/canvas-types';
import { Button, IconButton } from '@/ui';

function ActionButton({ action }: { action: CanvasAction }) {
  return (
    <span className="group relative inline-flex">
      <IconButton
        variant="ghost"
        size="md"
        label={action.label}
        icon={action.icon}
        onClick={action.onClick}
        disabled={action.disabled}
        selected={action.pressed}
        title={undefined}
      />
      <span
        role="tooltip"
        className="pointer-events-none invisible absolute bottom-full left-1/2 mb-2 -translate-x-1/2 rounded-sm bg-surface-inverse px-2 py-1 text-caption whitespace-nowrap text-text-inverse group-focus-within:visible group-hover:visible"
      >
        {action.label}
      </span>
    </span>
  );
}

/** 아래 가운데 떠 있는 도구 모음(DS-9). 보조 동작(+ 댓글 기능 안이면 댓글 도구) | 만들기 하나 */
export function CanvasToolbar({ actions, create }: CanvasToolbarProps) {
  const tool = useCommentTool();
  const all: readonly CanvasAction[] = tool
    ? [
        ...actions,
        {
          label: COMMENT_TOOL_LABEL,
          icon: <MessageSquarePlus />,
          onClick: () => tool.setActive(!tool.active),
          pressed: tool.active,
        },
      ]
    : actions;
  return (
    <Panel position="bottom-center">
      <div
        role="toolbar"
        aria-label="캔버스 도구"
        className="flex items-center gap-1 rounded-card border border-border-subtle bg-surface p-1 shadow-popover"
      >
        {all.map((action) => (
          <ActionButton key={action.label} action={action} />
        ))}
        {all.length > 0 && create && (
          <span aria-hidden className="mx-1 h-6 w-px bg-border" />
        )}
        {create && (
          <Button leadingIcon={create.icon} onClick={create.onClick}>
            {create.label}
          </Button>
        )}
      </div>
    </Panel>
  );
}
