import type { VersionItem, VersionSide } from '@polaris/schema';
import { ArrowRight } from 'lucide-react';
import {
  type CompareSides,
  sideOptions,
} from '@/features/versions/lib/compare-view';
import { Select } from '@/ui';

/** 이전 ▾ → 이후 ▾ 고르기(C15-2). 고르는 목록은 태그들과 "지금"뿐 */
export function CompareSidePickers({
  versions,
  sides,
  onChange,
}: {
  versions: readonly VersionItem[];
  sides: CompareSides;
  onChange: (sides: CompareSides) => void;
}) {
  const options = sideOptions(versions);
  return (
    <div className="flex items-center gap-2">
      <Select<VersionSide>
        label="이전 버전"
        hideLabel
        size="sm"
        className="w-fit"
        value={sides.from}
        options={options}
        onChange={(from) => onChange({ ...sides, from })}
      />
      <ArrowRight aria-hidden className="size-4 text-icon-subtle" />
      <Select<VersionSide>
        label="이후 버전"
        hideLabel
        size="sm"
        className="w-fit"
        value={sides.to}
        options={options}
        onChange={(to) => onChange({ ...sides, to })}
      />
    </div>
  );
}
