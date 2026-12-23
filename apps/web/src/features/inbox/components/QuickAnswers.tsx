import type { PlanChangeTarget } from '@/features/inbox/lib/plan-change';
import { Badge, type BadgeTone, Button, type ButtonVariant } from '@/ui';

interface AnswerProps {
  label: string;
  answered: boolean;
  tone: BadgeTone;
  variant: ButtonVariant;
  disabled: boolean;
  onAnswer: () => void;
}

function Answer({
  label,
  answered,
  tone,
  variant,
  disabled,
  onAnswer,
}: AnswerProps) {
  return answered ? (
    <Badge tone={tone}>{label}</Badge>
  ) : (
    <Button variant={variant} size="sm" disabled={disabled} onClick={onAnswer}>
      {label}
    </Button>
  );
}

/** 누르기만 하면 되는 답 `확인함` · `반영함`. 이미 답한 것은 배지로 보인다 */
export function QuickAnswers({
  response,
  disabled,
  onAcknowledge,
  onApply,
}: {
  response: PlanChangeTarget['response'];
  disabled: boolean;
  onAcknowledge: () => void;
  onApply: () => void;
}) {
  return (
    <>
      <Answer
        label="확인함"
        answered={response.acknowledgedAt !== null}
        tone="success"
        variant="secondary"
        disabled={disabled}
        onAnswer={onAcknowledge}
      />
      <Answer
        label="반영함"
        answered={response.appliedAt !== null}
        tone="info"
        variant="ghost"
        disabled={disabled}
        onAnswer={onApply}
      />
    </>
  );
}
