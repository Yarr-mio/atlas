import type { ScreenNodeView } from '@polaris/doc-model';
import { ScreenNodeType } from '@polaris/schema';
import type { RefObject } from 'react';
import { FRAME_MENU_ATTRIBUTE } from '@/editors/design-canvas/tools/components/DesignToolbar';
import type { useDesignTool } from '@/editors/design-canvas/tools/hooks/use-design-tool';
import { useToolKeys } from '@/editors/design-canvas/tools/hooks/use-tool-keys';
import { DesignTool } from '@/editors/design-canvas/tools/lib/design-tools';

export interface ToolChoiceInput {
  scope: RefObject<HTMLDivElement | null>;
  tool: ReturnType<typeof useDesignTool>;
  nodes: readonly ScreenNodeView[];
  selectedId: string | null;
  /** 이미지 도구: 파일 고르기(올릴 곳이 없으면 없음) */
  pickImage: (() => void) | undefined;
  editText: (id: string) => void;
}

/**
 * 도구 고르기(도구 모음 · 단축키 공통): 프레임은 크기 메뉴를 열고, 이미지는 파일을 고르고, 나머지는 도구를 바꾼다.
 * Esc는 선택 도구로, Enter는 고른 텍스트 고치기
 */
export function useToolChoice({
  scope,
  tool,
  nodes,
  selectedId,
  pickImage,
  editText,
}: ToolChoiceInput) {
  const choose = (next: DesignTool) => {
    if (next === DesignTool.Frame) {
      scope.current
        ?.querySelector<HTMLElement>(`[${FRAME_MENU_ATTRIBUTE}]`)
        ?.click();
      return;
    }
    if (next === DesignTool.Image) {
      pickImage?.();
      return;
    }
    tool.setTool(next);
  };
  useToolKeys(scope, {
    choose,
    escape: tool.reset,
    holdHand: tool.holdHand,
    enter: () => {
      const node = nodes.find((n) => n.id === selectedId);
      if (node?.type !== ScreenNodeType.enum.text) {
        return false;
      }
      editText(node.id);
      return true;
    },
  });
  return choose;
}
