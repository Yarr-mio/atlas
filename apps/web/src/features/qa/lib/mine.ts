import type { QaCase } from '@polaris/schema';

/** 내 할 일 필터. 리포트 건은 버그 · 개선 · 장애이며 아직 목록이 없다 */
export const QA_MINE_FILTER = {
  all: 'all',
  cases: 'cases',
  reports: 'reports',
} as const;

export type QaMineFilter = (typeof QA_MINE_FILTER)[keyof typeof QA_MINE_FILTER];

export const QA_REPORT_KIND = {
  bug: 'bug',
  improvement: 'improvement',
  incident: 'incident',
} as const;

export type QaReportKind = (typeof QA_REPORT_KIND)[keyof typeof QA_REPORT_KIND];

export interface QaMineReport {
  id: string;
  key: string;
  title: string;
  kind: QaReportKind;
  createdById: string;
}

/** 담당자가 나인 QA 건 */
export function mineQaCases(
  items: readonly QaCase[],
  meId: string | undefined,
): QaCase[] {
  if (meId === undefined) {
    return [];
  }
  return items.filter((item) =>
    item.assignees.some((person) => person.userId === meId),
  );
}

/** 내가 작성한 리포트. 버그 리포트가 생기기 전에는 빈 목록 */
export function mineReports(
  reports: readonly QaMineReport[],
  meId: string | undefined,
): QaMineReport[] {
  if (meId === undefined) {
    return [];
  }
  return reports.filter((report) => report.createdById === meId);
}

/** 리포트 저장소가 생기기 전의 자리 */
export function loadMineReports(): QaMineReport[] {
  return [];
}

export function showMineCases(filter: QaMineFilter): boolean {
  return filter !== QA_MINE_FILTER.reports;
}

export function showMineReports(filter: QaMineFilter): boolean {
  return filter !== QA_MINE_FILTER.cases;
}
