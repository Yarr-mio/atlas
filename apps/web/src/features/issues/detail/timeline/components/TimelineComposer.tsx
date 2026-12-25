import { useState } from 'react';
import type { ComposerKind } from '@/features/issues/detail/timeline/lib/composer-kind';
import type { IssueTarget } from '@/features/issues/lib/links';
import { Select } from '@/ui';

const KIND_LABEL = '기록 종류';

export interface TimelineComposerProps {
  issue: IssueTarget;
  kinds: readonly ComposerKind[];
}

/** 타임라인 아래 입력칸: 종류를 고르면 그 종류의 입력 영역을 그린다. 종류가 하나면 고르기 상자를 숨긴다 */
export function TimelineComposer({ issue, kinds }: TimelineComposerProps) {
  const [kindId, setKindId] = useState(kinds[0]?.id ?? '');
  const kind = kinds.find(({ id }) => id === kindId) ?? kinds[0];
  if (!kind) {
    return null;
  }
  const picker =
    kinds.length > 1 ? (
      <Select
        label={KIND_LABEL}
        hideLabel
        size={kind.pickerSize ?? 'md'}
        className="w-fit"
        value={kind.id}
        options={kinds.map(({ id, label }) => ({ value: id, label }))}
        onChange={setKindId}
      />
    ) : null;
  return (
    <div className="rounded-card border border-border bg-surface p-3">
      <kind.Input issue={issue} kindPicker={picker} />
    </div>
  );
}
