import {
  QaBugKind,
  QaBugLinkKind,
  qaBugTcNumber,
  qaCaseKey,
  QaTcRowLinkKind,
  type QaTcRowLink,
} from '@polaris/schema';
import { useNavigate } from '@tanstack/react-router';
import { TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { QaBugReportDialog } from '@/features/qa/components/QaBugReportDialog';
import { emptyBugForm, type QaBugFormLink } from '@/features/qa/lib/bug-form';
import { useProject } from '@/features/project';
import { Button } from '@/ui';

const BUG_REPORT = '버그 리포트 쓰기';

function rowLinks(input: {
  qaCaseId: string;
  qaCaseSeq: number | undefined;
  sheetId: string;
  rowId: string;
  rowIndex: number;
  links: readonly QaTcRowLink[];
}): QaBugFormLink[] {
  const tcLabel =
    input.qaCaseSeq === undefined
      ? qaBugTcNumber(input.rowIndex)
      : `${qaCaseKey(input.qaCaseSeq)} · ${qaBugTcNumber(input.rowIndex)}`;
  const items: QaBugFormLink[] = [
    {
      key: `tc:${input.sheetId}:${input.rowId}`,
      label: tcLabel,
      input: {
        kind: QaBugLinkKind.enum.tc,
        qaCaseId: input.qaCaseId,
        sheetId: input.sheetId,
        rowId: input.rowId,
      },
    },
  ];
  for (const link of input.links) {
    if (link.kind === QaTcRowLinkKind.planning) {
      items.push({
        key: `planning:${link.documentId}:${link.itemKey}`,
        label: '기획 항목',
        input: {
          kind: QaBugLinkKind.enum.planning,
          anchor: { documentId: link.documentId, itemKey: link.itemKey },
        },
      });
    } else if (link.kind === QaTcRowLinkKind.devDoc) {
      items.push({
        key: `doc:${link.devDocId}`,
        label: '개발 문서',
        input: { kind: QaBugLinkKind.enum.dev_doc, devDocId: link.devDocId },
      });
    } else {
      items.push({
        key: `branch:${link.devBranchId}`,
        label: '개발 브랜치',
        input: {
          kind: QaBugLinkKind.enum.branch,
          devBranchId: link.devBranchId,
        },
      });
    }
  }
  return items;
}

interface QaTcBugReportButtonProps {
  ws: string;
  projectKey: string;
  qaCaseId: string;
  qaCaseSeq?: number;
  sheetId: string;
  rowId: string;
  rowIndex: number;
  links: readonly QaTcRowLink[];
}

/** 실패 행에서 버그 리포트 작성 모달을 열고, 올리면 버그 리포트 목록으로 이동 */
export function QaTcBugReportButton({
  ws,
  projectKey,
  qaCaseId,
  qaCaseSeq,
  sheetId,
  rowId,
  rowIndex,
  links,
}: QaTcBugReportButtonProps) {
  const project = useProject(ws, projectKey);
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const initial = {
    ...emptyBugForm(QaBugKind.enum.bug, qaCaseId),
    links: rowLinks({
      qaCaseId,
      qaCaseSeq,
      sheetId,
      rowId,
      rowIndex,
      links,
    }),
  };
  return (
    <div className="px-4 pt-2 pb-4">
      <Button
        variant="primary"
        size="lg"
        className="w-full"
        leadingIcon={<TriangleAlert aria-hidden />}
        onClick={() => setOpen(true)}
      >
        {BUG_REPORT}
      </Button>
      {open && (
        <QaBugReportDialog
          ws={ws}
          projectKey={projectKey}
          projectId={project.data?.id}
          open={open}
          initial={initial}
          onClose={() => setOpen(false)}
          onSubmitted={() =>
            void navigate({
              to: '/w/$ws/p/$projectKey/qa/bugs',
              params: { ws, projectKey },
            })
          }
        />
      )}
    </div>
  );
}
