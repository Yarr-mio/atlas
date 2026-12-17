import type { LinkTarget } from '@polaris/schema';
import { LinkTargetKind } from '@polaris/schema';
import { Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { CandidateList } from '@/editors/links/components/CandidateList';
import type { LinkScope } from '@/editors/links/hooks/link-scope';
import { useLinkCandidates } from '@/editors/links/hooks/use-link-candidates';
import {
  ALL_KINDS,
  ANCHOR_KIND_LABEL,
  type KindChoice,
} from '@/editors/links/lib/link-labels';
import { Button, Input, Select, type SelectOption } from '@/ui';

const KIND_OPTIONS: readonly SelectOption<KindChoice>[] = [
  { value: ALL_KINDS, label: '전체' },
  ...LinkTargetKind.options.map((kind) => ({
    value: kind,
    label: ANCHOR_KIND_LABEL[kind],
  })),
];

export interface AddLinkFormProps {
  scope: LinkScope;
  title: string;
  /** 후보에서 뺄 대상(targetKey): 자기 자신 · 이미 연결한 것 */
  hidden: ReadonlySet<string>;
  onPick: (target: LinkTarget) => void;
  onCancel: () => void;
}

/** `＋ 연결 추가`(PRD+2 · TR-1): 유형 · "이름이나 코드 검색" · 후보 목록 · `취소` */
export function AddLinkForm({
  scope,
  title,
  hidden,
  onPick,
  onCancel,
}: AddLinkFormProps) {
  const [kind, setKind] = useState<KindChoice>(ALL_KINDS);
  const [q, setQ] = useState('');
  const query = useMemo(
    () => ({ kind: kind === ALL_KINDS ? null : kind, q }),
    [kind, q],
  );
  const candidates = useLinkCandidates(scope, query, hidden);
  return (
    <section
      aria-label={title}
      className="m-4 flex flex-col gap-2 rounded-card border border-border-subtle p-4"
    >
      <p className="flex items-center gap-1 text-body-sm font-semibold [&_svg]:size-4">
        <Plus aria-hidden />
        {title}
      </p>
      <Select
        label="유형"
        hideLabel
        value={kind}
        options={KIND_OPTIONS}
        onChange={setKind}
      />
      <Input
        aria-label="이름이나 코드 검색"
        placeholder="이름이나 코드 검색"
        value={q}
        onChange={(event) => setQ(event.target.value)}
        autoFocus
      />
      <CandidateList candidates={candidates} onPick={onPick} />
      <Button
        variant="secondary"
        size="sm"
        className="self-start"
        onClick={onCancel}
      >
        취소
      </Button>
    </section>
  );
}
