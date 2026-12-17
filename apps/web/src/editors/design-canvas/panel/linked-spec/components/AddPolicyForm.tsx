import {
  type PolicyRowState,
  type PolicyUseView,
  selectPolicyRows,
} from '@polaris/doc-model';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import type { PolicySource } from '@/editors/design-canvas/panel/linked-spec/hooks/policy-source-context';
import { usePolicyWriter } from '@/editors/design-canvas/panel/linked-spec/hooks/use-policy-writer';
import { SpecEmpty } from '@/editors/design-canvas/panel/linked-spec/components/SpecGroup';
import {
  matchesPolicy,
  policyName,
} from '@/editors/design-canvas/panel/linked-spec/lib/policy-labels';
import { useDocSelector } from '@/shared/collab';
import { Button, Input } from '@/ui';

interface CandidatesProps {
  candidates: readonly PolicyRowState[];
  onPick: (row: PolicyRowState) => void;
}

/** `기존 정책 연결` 후보: "코드 · 정책명"과 표 이름 */
function PolicyCandidates({ candidates, onPick }: CandidatesProps) {
  if (candidates.length === 0) {
    return <SpecEmpty>연결할 정책이 없습니다.</SpecEmpty>;
  }
  return (
    <ul aria-label="정책 후보" className="flex max-h-48 flex-col overflow-auto">
      {candidates.map((row) => (
        <li key={row.rowId}>
          <button
            type="button"
            className="flex w-full flex-col items-start rounded-control px-2 py-1 text-left hover:bg-surface-hover"
            onClick={() => onPick(row)}
          >
            <span className="text-body-sm text-text">{policyName(row)}</span>
            <span className="text-caption text-text-tertiary">
              {row.tableTitle}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

export interface AddPolicyFormProps {
  owner: string;
  source: PolicySource;
  /** 이미 단 참조(후보에서 뺀다) */
  uses: readonly PolicyUseView[];
  onDone: () => void;
}

/**
 * `정책 추가`(SP-6): 정책 정의표 행을 찾아 `기존 정책 연결`, 또는 적은 이름으로 새 정책을 만든다(정책 정의표
 * "공통 정책" 표에 행이 생기고 그 행을 참조한다)
 */
export function AddPolicyForm({
  owner,
  source,
  uses,
  onDone,
}: AddPolicyFormProps) {
  const writer = usePolicyWriter(source);
  const rows = useDocSelector(source.doc, selectPolicyRows);
  const [query, setQuery] = useState('');
  const linked = new Set(uses.map((use) => use.policyRow));
  const candidates = rows.filter(
    (row) => !linked.has(row.rowId) && matchesPolicy(row, query),
  );
  const name = query.trim();
  return (
    <div className="flex flex-col gap-2 rounded-control border border-border-subtle p-2">
      <Input
        label="정책 찾기 · 새 정책 이름"
        value={query}
        autoFocus
        onChange={(event) => setQuery(event.target.value)}
      />
      <p className="text-caption text-text-secondary">기존 정책 연결</p>
      <PolicyCandidates
        candidates={candidates}
        onPick={(row) => {
          writer.refer(owner, row);
          onDone();
        }}
      />
      <div className="flex gap-1">
        <Button
          variant="secondary"
          size="sm"
          leadingIcon={<Plus aria-hidden />}
          disabled={name === ''}
          onClick={() => {
            writer.create(owner, name);
            onDone();
          }}
        >
          새 정책 만들기
        </Button>
        <Button variant="ghost" size="sm" onClick={onDone}>
          취소
        </Button>
      </div>
    </div>
  );
}
