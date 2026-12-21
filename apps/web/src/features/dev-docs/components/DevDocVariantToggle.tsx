import { Button } from '@/ui';
import {
  BODY_VARIANT_LABEL,
  BODY_VARIANTS,
  type BodyVariant,
} from '@/features/dev-docs/lib/variant';

export interface DevDocVariantToggleProps {
  value: BodyVariant;
  onChange: (variant: BodyVariant) => void;
}

/** 문서 머리의 [사람용 | AI용] 토글(D-9) */
export function DevDocVariantToggle({
  value,
  onChange,
}: DevDocVariantToggleProps) {
  return (
    <div
      role="group"
      aria-label="버전"
      className="inline-flex rounded-control border border-border p-0.5"
    >
      {BODY_VARIANTS.map((variant) => (
        <Button
          key={variant}
          size="sm"
          variant={variant === value ? 'secondary' : 'ghost'}
          aria-pressed={variant === value}
          onClick={() => onChange(variant)}
        >
          {BODY_VARIANT_LABEL[variant]}
        </Button>
      ))}
    </div>
  );
}
