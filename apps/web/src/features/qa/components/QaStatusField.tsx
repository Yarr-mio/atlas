import {
  QA_CASE_COMPLETION_STATUSES,
  QaCaseStatus,
  type QaCase,
} from '@polaris/schema';
import { useQuery } from '@tanstack/react-query';
import { ChevronDown } from 'lucide-react';
import { useState } from 'react';
import { useUpdateQaCase } from '@/features/qa/hooks/use-update-qa-case';
import { canChangeQaStatus } from '@/features/qa/lib/can-change-status';
import { QA_STATUS_LABEL, QA_STATUS_TONE } from '@/features/qa/lib/labels';
import { errorMessage } from '@/shared/api-client';
import { meQuery } from '@/shared/query/me-query';
import { Badge, cx, Menu, MenuItem } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';

const STATUS_LABEL = '진행 상태';
const SAVE_FAILED = '진행 상태를 바꾸지 못했습니다.';

/** 확인 대기와 완료는 완료 요청과 확인 버튼으로만 바뀜 */
const STATUSES = QaCaseStatus.options.filter(
  (status) => !QA_CASE_COMPLETION_STATUSES.includes(status),
);

export interface QaStatusFieldProps {
  ws: string;
  projectKey: string;
  projectId: string | undefined;
  item: QaCase;
}

function StatusTag({ status }: { status: QaCaseStatus }) {
  return (
    <Badge tone={QA_STATUS_TONE[status]} dot>
      {QA_STATUS_LABEL[status]}
    </Badge>
  );
}

function StatusMenu({
  status,
  disabled,
  onChange,
}: {
  status: QaCaseStatus;
  disabled: boolean;
  onChange: (status: QaCaseStatus) => void;
}) {
  return (
    <Menu
      label={STATUS_LABEL}
      trigger={(trigger) => (
        <button
          type="button"
          aria-label={STATUS_LABEL}
          disabled={disabled}
          className={cx(
            FOCUS_RING,
            'inline-flex items-center gap-1 rounded-full',
          )}
          {...trigger}
        >
          <StatusTag status={status} />
          <ChevronDown aria-hidden className="size-3.5 text-icon" />
        </button>
      )}
    >
      {STATUSES.map((value) => (
        <MenuItem
          key={value}
          selected={value === status}
          onSelect={() => onChange(value)}
        >
          <StatusTag status={value} />
        </MenuItem>
      ))}
    </Menu>
  );
}

/** 상세 머리의 QA 건 진행 상태이며 TC 행 상태와 다름 */
export function QaStatusField({
  ws,
  projectKey,
  projectId,
  item,
}: QaStatusFieldProps) {
  const meId = useQuery(meQuery).data?.id;
  const update = useUpdateQaCase(ws, projectKey, projectId, item.id);
  const [message, setMessage] = useState<string>();
  const waiting = item.status === QaCaseStatus.enum.awaiting_confirmation;
  if (waiting || !canChangeQaStatus(meId, item)) {
    return <StatusTag status={item.status} />;
  }
  return (
    <div className="flex flex-col gap-1">
      <StatusMenu
        status={item.status}
        disabled={update.isPending}
        onChange={(status) => {
          if (status === item.status) {
            return;
          }
          setMessage(undefined);
          update.mutate(
            { status },
            {
              onError: (cause) => setMessage(errorMessage(cause, SAVE_FAILED)),
            },
          );
        }}
      />
      {message && (
        <p role="alert" className="text-caption text-text-danger">
          {message}
        </p>
      )}
    </div>
  );
}
