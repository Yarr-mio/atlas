import type { DevDocHead } from '@polaris/schema';
import { useCallback } from 'react';
import type { DevDocVersionComments } from '@/features/dev-docs/components/DevDocVersion';
import {
  DevDocPanelTabId,
  useCommentsSlot,
  useDevDocPanel,
} from '@/features/dev-docs/panel';

/**
 * 본문 댓글(W11-07)에 줄 것: 문서 이름 · 오른쪽 패널 `댓글` 탭 자리 · 대화를 고르면 그 탭 열기.
 * 문서 화면 밖(본문만 보는 테스트)이면 undefined라 댓글 없이 그린다
 */
export function useVersionComments(
  head: DevDocHead,
): DevDocVersionComments | undefined {
  const panel = useDevDocPanel();
  const slot = useCommentsSlot();
  const onReveal = useCallback(
    () => panel?.reveal(DevDocPanelTabId.Comments),
    [panel],
  );
  return slot ? { title: head.title, host: slot.host, onReveal } : undefined;
}
