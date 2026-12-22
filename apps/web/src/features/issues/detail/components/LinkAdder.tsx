import {
  GITHUB_LINK_FORMAT_MESSAGE,
  type IssueLinkTargetInput,
  IssueLinkTargetKind,
  parseGitHubLink,
} from '@polaris/schema';
import { type KeyboardEvent, useState } from 'react';
import { useDevDocTree } from '@/features/dev-docs';
import { useDevDocOptions } from '@/features/issues/detail/hooks/use-dev-doc-options';
import { usePlanningCandidates } from '@/features/issues/detail/hooks/use-planning-candidates';
import { planningText } from '@/features/issues/detail/lib/issue-display';
import type { IssuesParams } from '@/features/issues/lib/links';
import { Input, Select, type SelectOption } from '@/ui';

const ENTER = 'Enter';
const NONE = '';
const KIND_LABEL = '연결 종류';
const URL_LABEL = 'GitHub PR · 이슈 URL';
const SEARCH_LABEL = '기획 항목 찾기';

type AdderKind = (typeof IssueLinkTargetKind)[keyof typeof IssueLinkTargetKind];

const KIND_OPTIONS: SelectOption<AdderKind>[] = [
  { value: IssueLinkTargetKind.DevDoc, label: '개발 문서' },
  { value: IssueLinkTargetKind.Planning, label: '기획 항목' },
  { value: IssueLinkTargetKind.Branch, label: '브랜치 폴더' },
  { value: IssueLinkTargetKind.GitHub, label: 'GitHub PR · 이슈' },
];

interface PickerProps {
  target: IssuesParams;
  /** label: 고른 대상의 이름(아직 잇지 않은 것을 보여 줄 때) */
  onAdd: (link: IssueLinkTargetInput, label: string) => void;
}

/** 개발 문서 · 브랜치 폴더 고르기(개발 문서 트리에서) */
function TreePicker({
  target,
  kind,
  onAdd,
}: PickerProps & { kind: AdderKind }) {
  const { data: tree } = useDevDocTree(target.ws, target.projectKey);
  const docs = useDevDocOptions(target);
  const isBranch = kind === IssueLinkTargetKind.Branch;
  const options: SelectOption<string>[] = isBranch
    ? (tree?.branches ?? []).map(({ id, name, repository }) => ({
        value: id,
        label: repository ? `${repository.alias} · ${name}` : name,
      }))
    : docs;
  const label = isBranch ? '이을 브랜치 폴더' : '이을 개발 문서';
  return (
    <Select
      label={label}
      hideLabel
      size="sm"
      value={NONE}
      placeholder={label}
      options={options}
      onChange={(id) =>
        onAdd(
          isBranch
            ? { kind: IssueLinkTargetKind.Branch, devBranchId: id }
            : { kind: IssueLinkTargetKind.DevDoc, devDocId: id },
          options.find(({ value }) => value === id)?.label ?? id,
        )
      }
    />
  );
}

/** 기획 항목 찾기(link-target 후보): 이름 · 코드로 찾아 고른다 */
export function PlanningPicker({ target, onAdd }: PickerProps) {
  const [q, setQ] = useState('');
  const { data } = usePlanningCandidates(target, q);
  return (
    <div className="flex flex-col gap-1">
      <Input
        aria-label={SEARCH_LABEL}
        placeholder={SEARCH_LABEL}
        value={q}
        onChange={(event) => setQ(event.currentTarget.value)}
      />
      <ul
        aria-label="기획 후보"
        className="flex max-h-48 flex-col overflow-auto"
      >
        {data?.items.map((item) => (
          <li key={`${item.documentId}-${item.itemKey}`}>
            <button
              type="button"
              className="w-full truncate rounded-sm px-2 py-1 text-left text-body-sm hover:bg-surface-hover"
              onClick={() =>
                onAdd(
                  {
                    kind: IssueLinkTargetKind.Planning,
                    anchor: {
                      documentId: item.documentId,
                      itemKey: item.itemKey,
                    },
                  },
                  planningText(item),
                )
              }
            >
              {planningText(item)}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** GitHub PR · 이슈 URL(기존 URL 읽기 함수로 확인). Enter로 잇는다 */
function GitHubPicker({ onAdd }: Pick<PickerProps, 'onAdd'>) {
  const [url, setUrl] = useState('');
  const [invalid, setInvalid] = useState(false);
  const keyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== ENTER || event.nativeEvent.isComposing) {
      return;
    }
    event.preventDefault();
    if (parseGitHubLink(url) === null) {
      setInvalid(true);
      return;
    }
    onAdd({ kind: IssueLinkTargetKind.GitHub, url }, url);
    setUrl('');
    setInvalid(false);
  };
  return (
    <Input
      aria-label={URL_LABEL}
      placeholder={URL_LABEL}
      value={url}
      error={invalid ? GITHUB_LINK_FORMAT_MESSAGE : undefined}
      onChange={(event) => setUrl(event.currentTarget.value)}
      onKeyDown={keyDown}
    />
  );
}

/** 연결 추가: 종류를 고르고 그 종류의 대상을 고른다(대상은 정확히 하나) */
export function LinkAdder({ target, onAdd }: PickerProps) {
  const [kind, setKind] = useState<AdderKind>(IssueLinkTargetKind.DevDoc);
  return (
    <div className="flex flex-col gap-2 rounded-control border border-border-subtle p-2">
      <Select
        label={KIND_LABEL}
        size="sm"
        value={kind}
        options={KIND_OPTIONS}
        onChange={setKind}
      />
      {kind === IssueLinkTargetKind.Planning && (
        <PlanningPicker target={target} onAdd={onAdd} />
      )}
      {kind === IssueLinkTargetKind.GitHub && <GitHubPicker onAdd={onAdd} />}
      {(kind === IssueLinkTargetKind.DevDoc ||
        kind === IssueLinkTargetKind.Branch) && (
        <TreePicker target={target} kind={kind} onAdd={onAdd} />
      )}
    </div>
  );
}
