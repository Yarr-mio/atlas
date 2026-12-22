import { type DevDocHead, isFixedDevDocKind } from '@polaris/schema';
import type { ComponentType } from 'react';
import { DevDocHistoryTab } from '@/features/dev-docs/history';
import { BacklinksTab } from '@/features/dev-docs/panel/components/BacklinksTab';
import { CommentsTab } from '@/features/dev-docs/panel/components/CommentsTab';
import { PropertiesTab } from '@/features/dev-docs/panel/components/PropertiesTab';
import { DevDocPanelTabId } from '@/features/dev-docs/panel/hooks/dev-doc-panel';

/** 탭 내용이 받는 값. 개발 문서 하나 */
export interface DevDocPanelTarget {
  ws: string;
  projectKey: string;
  devDocId: string;
  head: DevDocHead;
}

export interface DevDocPanelTab {
  id: string;
  label: string;
  Content: ComponentType<DevDocPanelTarget>;
  /** 다른 탭을 골라도 내용을 그대로 둔다(숨김). 본문이 portal로 그리는 탭(댓글) */
  keepMounted?: boolean;
  /** 이 문서에 탭을 둘지. 없으면 늘 둔다 */
  available?: (head: DevDocHead) => boolean;
}

/** 처음 열리는 탭 */
export const DEFAULT_PANEL_TAB: DevDocPanelTab = {
  id: DevDocPanelTabId.Properties,
  label: '속성',
  Content: PropertiesTab,
};

/**
 * 오른쪽 패널 탭(D02: 속성 · 백링크 · 댓글 · 이력). 탭을 더하는 작업은 자기 하위 폴더의 내용을
 * 여기 한 줄로 끼운다
 */
export const DEV_DOC_PANEL_TABS: readonly DevDocPanelTab[] = [
  DEFAULT_PANEL_TAB,
  { id: DevDocPanelTabId.Backlinks, label: '백링크', Content: BacklinksTab },
  {
    id: DevDocPanelTabId.Comments,
    label: '댓글',
    Content: CommentsTab,
    keepMounted: true,
    // 고정 문서 댓글은 W11-2
    available: (head) => !isFixedDevDocKind(head.kind),
  },
  { id: DevDocPanelTabId.History, label: '이력', Content: DevDocHistoryTab },
];
