import { compareVersionLabels, type VersionItem } from '@polaris/schema';

interface Person {
  id: string;
  name: string;
}

export interface VersionRow {
  id: string;
  label: string;
  createdAt: Date;
  creator: Person;
  changeSummary: string | null;
  changeReason: string | null;
  noteEditor: Person | null;
  noteEditedAt: Date | null;
}

export const VERSION_ROW_SELECT = {
  id: true,
  label: true,
  createdAt: true,
  creator: { select: { id: true, name: true } },
  changeSummary: true,
  changeReason: true,
  noteEditor: { select: { id: true, name: true } },
  noteEditedAt: true,
} as const;

function toItem(row: VersionRow, currentVersionId: string | null): VersionItem {
  return {
    id: row.id,
    label: row.label,
    current: row.id === currentVersionId,
    createdAt: row.createdAt.toISOString(),
    createdBy: row.creator,
    changeSummary: row.changeSummary,
    changeReason: row.changeReason,
    noteEditedBy: row.noteEditor,
    noteEditedAt: row.noteEditedAt?.toISOString() ?? null,
  };
}

/** 버전 목록(CD-28): 릴리스 목록처럼 번호 내림차순, 지금 문서의 기준 버전에 "현재" */
export function versionItems(
  rows: readonly VersionRow[],
  currentVersionId: string | null,
): VersionItem[] {
  return [...rows]
    .sort((a, b) => compareVersionLabels(b.label, a.label))
    .map((row) => toItem(row, currentVersionId));
}
