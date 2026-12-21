import { useCallback, useState } from 'react';

export const SidePanelTab = {
  Properties: 'properties',
  Comments: 'comments',
} as const;
export type SidePanelTab = (typeof SidePanelTab)[keyof typeof SidePanelTab];

/** 오른쪽 패널(IA-1 3열)의 열림 · 탭과, 본문 댓글이 그리는 `댓글` 탭 자리 */
export function useSidePanel() {
  const [open, setOpen] = useState(true);
  const [tab, setTab] = useState<SidePanelTab>(SidePanelTab.Properties);
  const [commentsHost, setCommentsHost] = useState<HTMLElement | null>(null);
  /** 대화를 고르면(본문 강조 · 링크) `댓글` 탭을 펼친다 */
  const revealComments = useCallback(() => {
    setOpen(true);
    setTab(SidePanelTab.Comments);
  }, []);
  return {
    panel: { open, setOpen, tab, setTab },
    commentsHost,
    setCommentsHost,
    revealComments,
  };
}

/** 패널 열림 · 탭 */
export type SidePanel = ReturnType<typeof useSidePanel>['panel'];
