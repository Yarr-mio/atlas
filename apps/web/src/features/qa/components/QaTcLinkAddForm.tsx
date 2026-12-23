import type { QaTcRowLink } from '@polaris/schema';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useQaTcLinkCandidates } from '@/features/qa/hooks/use-qa-tc-link-candidates';
import {
  QA_TC_LINK_ALL,
  QA_TC_LINK_KIND_OPTIONS,
  type QaTcLinkCandidate,
} from '@/features/qa/lib/qa-tc-link-labels';
import { Badge, Button, Input, Select } from '@/ui';

function CandidateRows({
  items,
  loading,
  onPick,
}: {
  items: readonly QaTcLinkCandidate[];
  loading: boolean;
  onPick: (link: QaTcRowLink, label: string) => void;
}) {
  if (loading) {
    return <p className="py-2 text-body-sm text-text-tertiary">불러오는 중</p>;
  }
  if (items.length === 0) {
    return (
      <p className="py-2 text-body-sm text-text-tertiary">
        찾는 항목이 없습니다
      </p>
    );
  }
  return (
    <ul aria-label="연결 후보" className="flex max-h-64 flex-col overflow-auto">
      {items.map((item) => (
        <li key={item.key}>
          <button
            type="button"
            className="flex w-full flex-col items-start gap-1 rounded-control px-2 py-1.5 text-left hover:bg-surface-hover"
            onClick={() => onPick(item.link, item.label)}
          >
            <span className="flex flex-wrap items-center gap-2 text-body-sm text-text">
              {item.label}
              {item.code && <Badge tone="neutral">{item.code}</Badge>}
            </span>
            <span className="text-caption text-text-tertiary">
              {item.subtitle}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/** TC 행 연결 추가: 유형, 이름이나 코드 검색, 후보 목록 */
export function QaTcLinkAddForm({
  ws,
  projectKey,
  hidden,
  onPick,
  onCancel,
}: {
  ws: string;
  projectKey: string;
  hidden: ReadonlySet<string>;
  onPick: (link: QaTcRowLink, label: string) => void;
  onCancel: () => void;
}) {
  const [kind, setKind] = useState(QA_TC_LINK_ALL);
  const [q, setQ] = useState('');
  const { items, loading } = useQaTcLinkCandidates({
    ws,
    projectKey,
    kind,
    q,
    hidden,
  });
  return (
    <section
      aria-label="연결 추가"
      className="flex flex-col gap-2 rounded-card border border-border-subtle p-4"
    >
      <p className="flex items-center gap-1 text-body-sm font-semibold [&_svg]:size-4">
        <Plus aria-hidden />
        연결 추가
      </p>
      <Select
        label="유형"
        hideLabel
        value={kind}
        options={QA_TC_LINK_KIND_OPTIONS}
        onChange={setKind}
      />
      <Input
        aria-label="이름이나 코드 검색"
        placeholder="이름이나 코드 검색"
        value={q}
        onChange={(event) => setQ(event.target.value)}
        autoFocus
      />
      <CandidateRows items={items} loading={loading} onPick={onPick} />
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
