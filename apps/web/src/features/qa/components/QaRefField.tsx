import type { DevDocTree } from '@polaris/schema';
import { Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { QaPickChip } from '@/features/qa/components/QaPickChip';
import { QA_REF_KIND, type QaRefPick } from '@/features/qa/lib/create-refs';
import { Button, Input, Popover } from '@/ui';

export interface QaRefFieldProps {
  tree: DevDocTree | undefined;
  value: readonly QaRefPick[];
  onChange: (refs: QaRefPick[]) => void;
}

function treePicks(tree: DevDocTree | undefined): QaRefPick[] {
  if (!tree) {
    return [];
  }
  const common = tree.common.map((doc) => ({
    kind: QA_REF_KIND.doc,
    id: doc.id,
    label: doc.title,
  }));
  const branches = tree.branches.flatMap((branch) => [
    {
      kind: QA_REF_KIND.branch,
      id: branch.id,
      label: branch.name,
    },
    ...branch.docs.map((doc) => ({
      kind: QA_REF_KIND.doc,
      id: doc.id,
      label: doc.title,
      branchId: branch.id,
    })),
  ]);
  return [...common, ...branches];
}

function RefPopover({ tree, value, onChange }: QaRefFieldProps) {
  const [query, setQuery] = useState('');
  const options = useMemo(() => {
    const needle = query.trim();
    return treePicks(tree).filter((pick) => {
      if (
        value.some((item) => item.id === pick.id && item.kind === pick.kind)
      ) {
        return false;
      }
      return needle === '' || pick.label.includes(needle);
    });
  }, [query, tree, value]);
  return (
    <Popover
      role="listbox"
      label="개발 문서 · 브랜치"
      onOpen={() => setQuery('')}
      trigger={(props) => (
        <Button
          variant="secondary"
          size="sm"
          aria-label="개발 문서 · 브랜치 추가"
          {...props}
        >
          <Plus aria-hidden />
          추가
        </Button>
      )}
    >
      <div className="flex w-64 flex-col gap-1 p-1">
        <Input
          aria-label="개발 문서 찾기"
          placeholder="개발 문서 찾기"
          value={query}
          onChange={(event) => setQuery(event.currentTarget.value)}
        />
        {options.map((pick) => (
          <button
            key={`${pick.kind}:${pick.id}`}
            type="button"
            role="option"
            className="flex h-8 w-full items-center rounded-sm px-2 text-left text-body-sm outline-none hover:bg-surface-hover"
            onClick={() => onChange([...value, pick])}
          >
            {pick.label}
          </button>
        ))}
      </div>
    </Popover>
  );
}

/** L02 개발 문서와 브랜치 고르기 */
export function QaRefField(props: QaRefFieldProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-body-sm font-medium text-text">
        개발 문서 · 브랜치
      </span>
      <div className="flex flex-wrap items-center gap-2">
        {props.value.map((pick) => (
          <QaPickChip
            key={`${pick.kind}:${pick.id}`}
            label={pick.label}
            removeLabel={`${pick.label} 연결에서 빼기`}
            onRemove={() =>
              props.onChange(
                props.value.filter(
                  (item) => !(item.id === pick.id && item.kind === pick.kind),
                ),
              )
            }
          />
        ))}
        <RefPopover {...props} />
      </div>
    </div>
  );
}
