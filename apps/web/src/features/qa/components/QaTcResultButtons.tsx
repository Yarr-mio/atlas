import { qaTcEnvResultValue, type QaTcResult } from '@polaris/schema';
import {
  QA_TC_RESULT_CHOICES,
  resultChoice,
} from '@/features/qa/components/QaTcResultMenu';
import { Badge, Button, cx } from '@/ui';

function UnknownResult({ text }: { text: string }) {
  return (
    <span className="flex min-w-0 items-center gap-1" title={text}>
      <span className="truncate text-body-sm text-text">{text}</span>
      <Badge tone="warning">확인 필요</Badge>
    </span>
  );
}

function ResultBadge({ value }: { value: QaTcResult | null }) {
  const choice = resultChoice(value);
  return (
    <Badge tone={choice.tone} dot>
      {choice.label}
    </Badge>
  );
}

/** 패널 결과 한 줄 배경 묶음 */
export function QaTcResultButtons({
  label,
  value,
  stored,
  readOnly,
  onChange,
}: {
  label: string;
  value: QaTcResult | null;
  stored?: string;
  readOnly: boolean;
  onChange: (value: QaTcResult | null) => void;
}) {
  const unknown =
    stored !== undefined && qaTcEnvResultValue(stored) === undefined;
  if (readOnly) {
    return unknown && stored !== undefined ? (
      <UnknownResult text={stored} />
    ) : (
      <ResultBadge value={value} />
    );
  }
  return (
    <div className="flex flex-col gap-2">
      {unknown && stored !== undefined && <UnknownResult text={stored} />}
      <div
        role="group"
        aria-label={label}
        className="flex w-full rounded-control bg-surface-muted p-1"
      >
        {QA_TC_RESULT_CHOICES.map((choice) => {
          const selected = !unknown && choice.stored === value;
          return (
            <Button
              key={choice.value}
              variant="ghost"
              size="sm"
              aria-pressed={selected}
              className={cx(
                'min-w-0 flex-1',
                selected
                  ? 'bg-surface text-text hover:bg-surface'
                  : 'text-text-secondary',
              )}
              onClick={() => onChange(choice.stored)}
            >
              {choice.label}
            </Button>
          );
        })}
      </div>
    </div>
  );
}
