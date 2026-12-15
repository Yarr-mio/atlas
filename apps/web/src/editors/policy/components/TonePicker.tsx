import { PolicyTone } from '@polaris/schema';
import { TONE_DOT, TONE_LABEL } from '@/editors/policy/lib/policy-tones';
import { cx } from '@/ui';

export interface TonePickerProps {
  label: string;
  value: PolicyTone | undefined;
  onChange: (tone: PolicyTone) => void;
}

const TONES = PolicyTone.options;
const DEFAULT_TONE: PolicyTone = 'default';

/** 색 고르기 한 줄(POL-5): 토큰 견본 점 */
export function TonePicker({ label, value, onChange }: TonePickerProps) {
  const current = value ?? DEFAULT_TONE;
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-caption text-text-secondary">{label}</span>
      <div role="radiogroup" aria-label={label} className="flex gap-1.5">
        {TONES.map((tone) => (
          <button
            key={tone}
            type="button"
            role="radio"
            aria-checked={tone === current}
            aria-label={TONE_LABEL[tone]}
            title={TONE_LABEL[tone]}
            onClick={() => onChange(tone)}
            className={cx(
              'size-5 rounded-full',
              TONE_DOT[tone],
              tone === current && 'ring-2 ring-border-focus ring-offset-1',
            )}
          />
        ))}
      </div>
    </div>
  );
}
