import { PrdImageAlign } from '@polaris/schema';
import { AlignCenter, AlignLeft, AlignRight } from 'lucide-react';
import type { Node } from 'prosemirror-model';
import type { EditorView } from 'prosemirror-view';
import type { OverlayBox } from '@/editors/blocks';
import { IMAGE_MIN_WIDTH } from '@/editors/prd/lib/image-view';
import { ImageWidthInput } from '@/editors/prd/components/ImageWidthInput';
import { ImageAttr } from '@/editors/prd/lib/prd-schema';
import { IconButton } from '@/ui';

const TOOLBAR_GAP = 8;
const TOOLBAR_HEIGHT = 36;

const ALIGN_BUTTONS = [
  { align: PrdImageAlign.enum.left, label: '왼쪽 정렬', icon: <AlignLeft /> },
  {
    align: PrdImageAlign.enum.center,
    label: '가운데 정렬',
    icon: <AlignCenter />,
  },
  {
    align: PrdImageAlign.enum.right,
    label: '오른쪽 정렬',
    icon: <AlignRight />,
  },
] as const;

export interface ImageToolbarProps {
  view: EditorView;
  pos: number;
  node: Node;
  /** 이미지 상자(편집기 기준). 그 위에 띄운다 */
  box: OverlayBox;
  /** 지금 보이는 너비와 넓힐 수 있는 최대 너비 */
  renderedWidth: number;
  maxWidth: number;
}

/** 이미지 배치 도구(PRD-13): 너비 입력(방향키 8px) · 왼쪽 · 가운데 · 오른쪽 정렬 */
export function ImageToolbar({
  view,
  pos,
  node,
  box,
  renderedWidth,
  maxWidth,
}: ImageToolbarProps) {
  const setAttr = (name: string, value: unknown) =>
    view.dispatch(view.state.tr.setNodeAttribute(pos, name, value));
  const width = (node.attrs[ImageAttr.Width] as number | null) ?? renderedWidth;

  return (
    <div
      role="toolbar"
      aria-label="이미지 배치"
      style={{
        top: Math.max(0, box.top - TOOLBAR_HEIGHT - TOOLBAR_GAP),
        left: box.left,
      }}
      className="absolute z-10 flex items-center gap-1 rounded-control border border-border bg-surface p-1 shadow-popover"
    >
      <ImageWidthInput
        width={width}
        onCommit={(value) =>
          setAttr(
            ImageAttr.Width,
            Math.round(Math.min(maxWidth, Math.max(IMAGE_MIN_WIDTH, value))),
          )
        }
      />
      {ALIGN_BUTTONS.map((button) => (
        <IconButton
          key={button.align}
          label={button.label}
          icon={button.icon}
          variant="ghost"
          size="sm"
          selected={node.attrs[ImageAttr.Align] === button.align}
          onClick={() => setAttr(ImageAttr.Align, button.align)}
        />
      ))}
    </div>
  );
}
