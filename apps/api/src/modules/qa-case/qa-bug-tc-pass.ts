import { projectQaTc, setQaTcCell, setQaTcRowField } from '@polaris/doc-model';
import {
  QaBugLinkKind,
  QaTcActorKind,
  QaTcColumnKind,
  QaTcResult,
} from '@polaris/schema';
import type * as Y from 'yjs';
import { QA_TC_CONTEXT_KIND } from '@/modules/qa-case/qa-tc-collab-access.ts';
import type { QaTcLiveDocuments } from '@/modules/qa-case/qa-tc-live.ts';

const SECOND_MARK = '2차';
const PASS_LABEL = '성공';

export interface TcPassLink {
  kind: string;
  qaCaseId: string | null;
  sheetId: string | null;
  rowId: string | null;
}

export interface TcPassInput {
  workspaceId: string;
  projectId: string;
  userId: string;
  links: readonly TcPassLink[];
}

/** 연결 TC의 2차 결과 또는 행 결과를 성공으로 기록, 행이 없으면 false */
export async function markLinkedTcPass(
  live: QaTcLiveDocuments,
  input: TcPassInput,
): Promise<{ missing: boolean; updatedCaseIds: string[] }> {
  const targets = input.links.filter(
    (link) =>
      link.kind === QaBugLinkKind.enum.tc &&
      link.qaCaseId &&
      link.sheetId &&
      link.rowId,
  );
  let missing = false;
  const updatedCaseIds: string[] = [];
  for (const link of targets) {
    const applied = await live.write({
      target: { workspaceId: input.workspaceId, qaCaseId: link.qaCaseId! },
      context: {
        kind: QA_TC_CONTEXT_KIND,
        workspaceId: input.workspaceId,
        projectId: input.projectId,
        qaCaseId: link.qaCaseId!,
        userId: input.userId,
        actorKind: QaTcActorKind.user,
      },
      write: (document) => applyPass(document, link.sheetId!, link.rowId!),
    });
    if (!applied) {
      missing = true;
    } else if (!updatedCaseIds.includes(link.qaCaseId!)) {
      updatedCaseIds.push(link.qaCaseId!);
    }
  }
  return { missing, updatedCaseIds };
}

function applyPass(document: Y.Doc, sheetId: string, rowId: string): boolean {
  const sheet = projectQaTc(document).sheets.find(
    (item) => item.id === sheetId,
  );
  const row = sheet?.rows.find((item) => item.id === rowId);
  if (!sheet || !row) {
    return false;
  }
  const column = sheet.columns.find((item) => isSecondRound(item));
  if (column) {
    setQaTcCell(document, {
      sheetId,
      rowId,
      columnId: column.id,
      value: passValue(column.kind),
    });
    return true;
  }
  setQaTcRowField(document, {
    sheetId,
    rowId,
    field: 'result',
    value: QaTcResult.enum.pass,
  });
  return true;
}

function isSecondRound(column: { title: string; label: string }): boolean {
  return (
    column.title.includes(SECOND_MARK) || column.label.includes(SECOND_MARK)
  );
}

function passValue(kind: string | undefined): string {
  return kind === QaTcColumnKind.envResult ? PASS_LABEL : QaTcResult.enum.pass;
}
