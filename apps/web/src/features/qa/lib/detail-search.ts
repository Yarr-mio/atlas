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

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export interface QaDetailSearch {
  tab?: QaDetailTab;
  sheet?: string;
  row?: string;
}

export interface QaDetailPanel {
  sheet: string;
  row: string;
}

function isTab(value: unknown): value is QaDetailTab {
  return QA_DETAIL_TABS.some((tab) => tab === value);
}

function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID.test(value);
}

function panelOf(search: Record<string, unknown>): QaDetailPanel | undefined {
  const sheet = search['sheet'];
  const row = search['row'];
  if (!isUuid(sheet) || !isUuid(row)) {
    return undefined;
  }
  return { sheet, row };
}

/** QA 건 상세 탭과 TC 패널 검색값 */
export function parseQaDetailSearch(
  search: Record<string, unknown>,
): QaDetailSearch {
  const tab = isTab(search['tab']) ? search['tab'] : QA_DETAIL_TAB_DEFAULT;
  const panel = tab === QA_DETAIL_TAB_DEFAULT ? panelOf(search) : undefined;
  return {
    ...(tab !== QA_DETAIL_TAB_DEFAULT ? { tab } : {}),
    ...(panel ?? {}),
  };
}

export function qaDetailTab(search: { tab?: unknown }): QaDetailTab {
  return isTab(search.tab) ? search.tab : QA_DETAIL_TAB_DEFAULT;
}

export function qaDetailPanel(search: QaDetailSearch): QaDetailPanel | null {
  if (search.sheet && search.row) {
    return { sheet: search.sheet, row: search.row };
  }
  return null;
}

/** 탭과 패널 검색값, 테스트 케이스 탭이 아니면 패널 값을 뺌 */
export function qaDetailSearch(input: {
  tab: QaDetailTab;
  panel?: QaDetailPanel | null;
}): QaDetailSearch {
  const tab = input.tab !== QA_DETAIL_TAB_DEFAULT ? { tab: input.tab } : {};
  if (input.tab !== QA_DETAIL_TAB_DEFAULT || !input.panel) {
    return tab;
  }
  return { ...tab, sheet: input.panel.sheet, row: input.panel.row };
}
