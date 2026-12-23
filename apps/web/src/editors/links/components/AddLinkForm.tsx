import type { LinkTargetRef } from '@polaris/schema';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { CandidateList } from '@/editors/links/components/CandidateList';
import type { LinkProject } from '@/editors/links/hooks/link-scope';
import { useCandidates } from '@/editors/links/hooks/use-candidates';
import {
  DEV_DOC_KIND,
  KIND_CHOICE_LABEL,
  type KindChoice,
} from '@/editors/links/lib/link-labels';
import { Button, cx, Input, Select } from '@/ui';

export interface AddLinkFormProps {
  project: LinkProject;
  title: string;
  /** 고를 수 있는 유형. 첫 유형이 처음 값이고, 하나뿐이면 유형 칸을 두지 않는다 */
  choices: readonly KindChoice[];
  /** 후보에서 뺄 대상(targetKey): 자기 자신 · 이미 연결한 것 */
  hidden: ReadonlySet<string>;
  onPick: (target: LinkTargetRef) => void;
  onCancel: () => void;
  className?: string;
}

/** `＋ 연결 추가`(PRD+2 · TR-1 · CD-3): 유형 · "이름이나 코드 검색" · 후보 목록 · `취소` */
export function AddLinkForm({
  project,
  title,
  choices,
  hidden,
  onPick,
  onCancel,
  className,
}: AddLinkFormProps) {
  const [kind, setKind] = useState<KindChoice>(choices[0] ?? DEV_DOC_KIND);
  const [q, setQ] = useState('');
  const candidates = useCandidates(project, {
    kind,
    q,
    withDevDocs: choices.includes(DEV_DOC_KIND),
    hidden,
  });
  return (
    <section
      aria-label={title}
      className={cx(
        'flex flex-col gap-2 rounded-card border border-border-subtle p-4',
        className,
      )}
    >
      <p className="flex items-center gap-1 text-body-sm font-semibold [&_svg]:size-4">
        <Plus aria-hidden />
        {title}
      </p>
      {choices.length > 1 && (
        <Select
          label="유형"
          hideLabel
          value={kind}
          options={choices.map((choice) => ({
            value: choice,
            label: KIND_CHOICE_LABEL[choice],
          }))}
          onChange={setKind}
        />
      )}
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
