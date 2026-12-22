import {
  BODY_VARIANT_LABEL,
  BODY_VARIANTS,
  type BodyVariant,
} from '@/features/dev-docs/lib/variant';
import { cx } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';

export interface DevDocVariantToggleProps {
  value: BodyVariant;
  onChange: (variant: BodyVariant) => void;
}

/** 제목 아래 [사람용 | AI용] 밑줄 탭(D1 · D-9) */
export function DevDocVariantToggle({
  value,
  onChange,
}: DevDocVariantToggleProps) {
  return (
    <div role="tablist" aria-label="버전" className="flex gap-1">
      {BODY_VARIANTS.map((variant) => (
        <button
          key={variant}
          type="button"
          role="tab"
          aria-selected={variant === value}
          onClick={() => onChange(variant)}
          className={cx(
            'border-b-2 px-3 pt-1 pb-2 text-body',
            variant === value
              ? 'border-border-accent font-medium text-text-accent'
              : 'border-transparent text-text-secondary hover:text-text',
            FOCUS_RING,
          )}
        >
          {BODY_VARIANT_LABEL[variant]}
        </button>
      ))}
    </div>
  );
}
