import { createContext, useCallback, useContext, useState } from 'react';

/** 오른쪽 패널 탭 id(등록표 `DEV_DOC_PANEL_TABS`의 id) */
export const DevDocPanelTabId = {
  Properties: 'properties',
  Backlinks: 'backlinks',
  Comments: 'comments',
  History: 'history',
} as const;
export type DevDocPanelTabId =
  (typeof DevDocPanelTabId)[keyof typeof DevDocPanelTabId];

/** 패널 열림 · 고른 탭. 본문 댓글(W11-07)이 `댓글` 탭으로 바꿀 수 있게 문서 화면이 갖는다 */
export interface DevDocPanelState {
  open: boolean;
  setOpen: (open: boolean) => void;
  tab: string;
  setTab: (tab: string) => void;
  /** 패널을 펼치고 그 탭을 고른다 */
  reveal: (tab: DevDocPanelTabId) => void;
}

export function useDevDocPanelState(): DevDocPanelState {
  const [open, setOpen] = useState(true);
  const [tab, setTab] = useState<string>(DevDocPanelTabId.Properties);
  const reveal = useCallback((next: DevDocPanelTabId) => {
    setOpen(true);
    setTab(next);
  }, []);
  return { open, setOpen, tab, setTab, reveal };
}

const DevDocPanelContext = createContext<DevDocPanelState | null>(null);
export const DevDocPanelProvider = DevDocPanelContext.Provider;

/** 문서 화면 밖(패널 단독 테스트 등)이면 null */
export function useDevDocPanel(): DevDocPanelState | null {
  return useContext(DevDocPanelContext);
}

/** `댓글` 탭 자리: 탭이 그리는 칸(ref)과 본문 댓글이 portal로 그 안에 그릴 요소 */
export interface CommentsSlot {
  host: HTMLElement | null;
  ref: (host: HTMLElement | null) => void;
}

export function useCommentsSlotState(): CommentsSlot {
  const [host, ref] = useState<HTMLElement | null>(null);
  return { host, ref };
}

const CommentsSlotContext = createContext<CommentsSlot | null>(null);
export const CommentsSlotProvider = CommentsSlotContext.Provider;

export function useCommentsSlot(): CommentsSlot | null {
  return useContext(CommentsSlotContext);
}
