import { QaCaseScale, type QaCaseScale as Scale } from '@polaris/schema';
import { QA_SCALE_LABEL } from '@/features/qa/lib/labels';
import { Button } from '@/ui';

const SCALES: readonly Scale[] = [
  QaCaseScale.enum.full,
  QaCaseScale.enum.light,
];

export interface ScaleFieldProps {
  value: Scale;
  onChange: (scale: Scale) => void;
}

/** L02 규모이며 전체와 가벼운 건 */
export function ScaleField({ value, onChange }: ScaleFieldProps) {
  return (
    <div className="flex min-w-32 flex-1 flex-col gap-1.5">
      <span className="text-body-sm font-medium text-text">규모</span>
      <div
        role="radiogroup"
        aria-label="규모"
        className="flex h-9 rounded-control bg-surface-muted"
      >
        {SCALES.map((scale) => (
          <Button
            key={scale}
            role="radio"
            aria-checked={value === scale}
            variant={value === scale ? 'secondary' : 'ghost'}
            size="md"
            className="flex-1"
            onClick={() => onChange(scale)}
          >
            {QA_SCALE_LABEL[scale]}
          </Button>
        ))}
      </div>
    </div>
  );
}
