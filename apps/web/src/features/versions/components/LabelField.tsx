import { nextVersionLabels, versionName } from '@polaris/schema';
import { labelProblem } from '@/features/versions/lib/tag-form';
import { Button, Input } from '@/ui';

const FIRST_HELP = '1.0.0 또는 1.0.0-beta.1 형식';

/** 버전 번호 칸 + 다음 번호 제안(CD-13). 가장 큰 태그보다 작으면 오류 문구(AC-CD-09) */
export function LabelField({
  value,
  max,
  onChange,
}: {
  value: string;
  max: string | null;
  onChange: (label: string) => void;
}) {
  const { release, patch, minor, major } = nextVersionLabels(max);
  const suggestions = [release, patch, minor, major].filter(
    (label): label is string => label !== null,
  );
  return (
    <div className="flex flex-col gap-2">
      <Input
        label="버전 번호"
        prefix="v"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        error={labelProblem(value, max) ?? undefined}
        help={max === null ? FIRST_HELP : `${versionName(max)}보다 큰 번호`}
      />
      <div role="group" aria-label="제안 번호" className="flex gap-2">
        {suggestions.map((label) => (
          <Button
            key={label}
            variant="secondary"
            size="sm"
            onClick={() => onChange(label)}
          >
            {label}
          </Button>
        ))}
      </div>
    </div>
  );
}
