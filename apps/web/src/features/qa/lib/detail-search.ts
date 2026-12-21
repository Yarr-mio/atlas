export const QA_DETAIL_TABS = [
  'cases',
  'scenarios',
  'files',
  'bugs',
  'progress',
] as const;
export type QaDetailTab = (typeof QA_DETAIL_TABS)[number];

export const QA_DETAIL_TAB_LABEL: Record<QaDetailTab, string> = {
  cases: '테스트 케이스',
  scenarios: '시나리오',
  files: '파일',
  bugs: '버그 리포트',
  progress: '진행 · 확인',
};

export const QA_DETAIL_TAB_DEFAULT: QaDetailTab = 'cases';

export interface QaDetailSearch {
  tab?: QaDetailTab;
}

function isTab(value: unknown): value is QaDetailTab {
  return QA_DETAIL_TABS.some((tab) => tab === value);
}

/** QA 건 상세 탭 검색값이며 없거나 모르는 값은 테스트 케이스 */
export function parseQaDetailSearch(
  search: Record<string, unknown>,
): QaDetailSearch {
  const tab = search['tab'];
  return isTab(tab) && tab !== QA_DETAIL_TAB_DEFAULT ? { tab } : {};
}

export function qaDetailTab(search: { tab?: unknown }): QaDetailTab {
  return isTab(search.tab) ? search.tab : QA_DETAIL_TAB_DEFAULT;
}
