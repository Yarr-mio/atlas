import type { DevDocHead } from '@polaris/schema';
import type { ComponentType } from 'react';
import { DevDocHistoryTab } from '@/features/dev-docs/history';
import { PropertiesTab } from '@/features/dev-docs/panel/components/PropertiesTab';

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
}

/** 처음 열리는 탭 */
export const DEFAULT_PANEL_TAB: DevDocPanelTab = {
  id: 'properties',
  label: '속성',
  Content: PropertiesTab,
};

/**
 * 오른쪽 패널 탭(D02: 속성 · 백링크 · 댓글 · 이력). 탭을 더하는 작업은 자기 하위 폴더의 내용을
 * 여기 한 줄로 끼운다
 */
export const DEV_DOC_PANEL_TABS: readonly DevDocPanelTab[] = [
  DEFAULT_PANEL_TAB,
  { id: 'history', label: '이력', Content: DevDocHistoryTab },
];
