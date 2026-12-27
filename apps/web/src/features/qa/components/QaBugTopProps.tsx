import {
  type QaBugDetail,
  QaBugKind,
  QaBugOwnerPart,
  type TriageQaBugInput,
} from '@polaris/schema';
import { QaBugProp } from '@/features/qa/components/QaBugProp';
import {
  type QaBugScope,
  useTriageQaBug,
} from '@/features/qa/hooks/use-qa-bug-kind-actions';
import {
  bugSeverityOptions,
  QA_BUG_ENV_LABEL,
  QA_BUG_PART_LABEL,
  QA_BUG_SEVERITY_LABEL,
  QA_BUG_SEVERITY_TONE,
  QA_BUG_STATUS_LABEL,
  QA_BUG_STATUS_TONE,
} from '@/features/qa/lib/bug-labels';
import { bugTriageable } from '@/features/qa/lib/bug-work';
import { errorMessage } from '@/shared/api-client';
import { Badge, Select } from '@/ui';

const SAVE_FAILED = '값을 바꾸지 못했습니다.';
const NO_PART = '';

const PART_OPTIONS = [
  { value: NO_PART, label: '없음' },
  ...QaBugOwnerPart.options.map((value) => ({
    value,
    label: QA_BUG_PART_LABEL[value],
  })),
] as const;

interface FieldProps {
  item: QaBugDetail;
  editable: boolean;
  pending: boolean;
  onSave: (input: TriageQaBugInput) => void;
}

/** 심각도, 개선 제안은 Improvement 고정이라 보기만 */
function SeverityField({ item, editable, pending, onSave }: FieldProps) {
  const { kind, severity } = item;
  if (editable && kind !== QaBugKind.enum.improvement) {
    return (
      <Select
        label="심각도"
        hideLabel
        size="sm"
        className="w-fit"
        placeholder="선택"
        disabled={pending}
        value={severity ?? ''}
        options={bugSeverityOptions(kind)}
        onChange={(next) => {
          if (next !== '' && next !== severity) {
            onSave({ severity: next });
          }
        }}
      />
    );
  }
  return severity ? (
    <Badge tone={QA_BUG_SEVERITY_TONE[severity]}>
      {QA_BUG_SEVERITY_LABEL[severity]}
    </Badge>
  ) : null;
}

function PartField({ item, editable, pending, onSave }: FieldProps) {
  const { ownerPart } = item;
  if (!editable) {
    return ownerPart ? QA_BUG_PART_LABEL[ownerPart] : '';
  }
  return (
    <Select<QaBugOwnerPart | ''>
      label="담당 파트"
      hideLabel
      size="sm"
      className="w-fit"
      disabled={pending}
      value={ownerPart ?? NO_PART}
      options={PART_OPTIONS}
      onChange={(next) => {
        const picked = next === NO_PART ? null : next;
        if (picked !== ownerPart) {
          onSave({ ownerPart: picked });
        }
      }}
    />
  );
}

/** 상태부터 담당 파트까지, 심각도와 담당 파트는 팀원 누구나 바로 수정 */
export function QaBugTopProps({
  item,
  scope,
}: {
  item: QaBugDetail;
  scope: QaBugScope;
}) {
  const triage = useTriageQaBug(scope);
  const field = {
    item,
    editable: bugTriageable(item),
    pending: triage.isPending,
    onSave: triage.mutate,
  };
  return (
    <>
      <QaBugProp label="상태">
        <Badge tone={QA_BUG_STATUS_TONE[item.status]}>
          {QA_BUG_STATUS_LABEL[item.status]}
        </Badge>
      </QaBugProp>
      <QaBugProp label="심각도">
        <SeverityField {...field} />
      </QaBugProp>
      <QaBugProp label="기능 영역">{item.featureArea ?? ''}</QaBugProp>
      <QaBugProp label="발생 환경">
        {item.environment && (
          <Badge tone="neutral">{QA_BUG_ENV_LABEL[item.environment]}</Badge>
        )}
      </QaBugProp>
      <QaBugProp label="담당 파트">
        <PartField {...field} />
      </QaBugProp>
      {triage.isError && (
        <p role="alert" className="text-body-sm text-text-danger">
          {errorMessage(triage.error, SAVE_FAILED)}
        </p>
      )}
    </>
  );
}
