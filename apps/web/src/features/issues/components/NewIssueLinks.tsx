import { IssueLinkTargetKind } from '@polaris/schema';
import { FileText, Link2, Plus, X } from 'lucide-react';
import { type KeyboardEvent, type ReactNode, useState } from 'react';
import type { NewIssueFieldProps } from '@/features/issues/components/NewIssueFields';
import { PlanningPicker } from '@/features/issues/detail/components/LinkAdder';
import { useDevDocOptions } from '@/features/issues/detail/hooks/use-dev-doc-options';
import { useParentOptions } from '@/features/issues/hooks/use-issues';
import { withLink, withoutLink } from '@/features/issues/lib/new-issue-form';
import { Button, IconButton, Input, Popover, type SelectOption } from '@/ui';

const ENTER = 'Enter';
const DOC = '문서 연결';
const PARENT = '상위 이슈';
const PLANNING = '기획 연결';
const NO_RESULT = '고를 것이 없습니다.';

/** 팝오버 안 찾기 칸의 Enter가 새 이슈 창을 보내지 않게 한다 */
function keepForm(event: KeyboardEvent<HTMLDivElement>) {
  if (event.key === ENTER && event.target instanceof HTMLInputElement) {
    event.preventDefault();
  }
}

/** `＋ 상위 이슈` 같은 글자 버튼 → 고르기 팝오버 */
function PickButton({
  label,
  icon,
  children,
}: {
  label: string;
  icon: ReactNode;
  children: (close: () => void) => ReactNode;
}) {
  return (
    <Popover
      role="dialog"
      label={label}
      onKeyDown={keepForm}
      onOpen={(panel) => panel.querySelector('input')?.focus()}
      trigger={(trigger) => (
        <Button variant="ghost" size="sm" leadingIcon={icon} {...trigger}>
          {label}
        </Button>
      )}
    >
      {(close) => <div className="w-72 p-1">{children(close)}</div>}
    </Popover>
  );
}

/** 이름으로 찾아 하나 고르기 */
function PickList({
  label,
  options,
  onPick,
}: {
  label: string;
  options: readonly SelectOption<string>[];
  onPick: (option: SelectOption<string>) => void;
}) {
  const [query, setQuery] = useState('');
  const needle = query.trim().toLowerCase();
  const visible = options.filter((option) =>
    option.label.toLowerCase().includes(needle),
  );
  return (
    <div className="flex flex-col gap-1">
      <Input
        aria-label={`${label} 찾기`}
        placeholder={`${label} 찾기`}
        value={query}
        onChange={(event) => setQuery(event.currentTarget.value)}
      />
      {visible.length === 0 && (
        <p className="px-2 py-1 text-body-sm text-text-tertiary">{NO_RESULT}</p>
      )}
      <ul
        aria-label={`${label} 후보`}
        className="flex max-h-48 flex-col overflow-auto"
      >
        {visible.map((option) => (
          <li key={option.value}>
            <button
              type="button"
              className="w-full truncate rounded-sm px-2 py-1 text-left text-body-sm hover:bg-surface-hover"
              onClick={() => onPick(option)}
            >
              {option.label}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function useParentChoices({
  ws,
  projectKey,
}: NewIssueFieldProps['target']): SelectOption<string>[] {
  const { data } = useParentOptions(ws, projectKey);
  return (data ?? []).map(({ number, key, title }) => ({
    value: String(number),
    label: `${key} ${title}`,
  }));
}

/** H01 아래 줄: 문서 연결 · 상위 이슈 · 기획 연결. 고르기는 이슈 상세의 연결 고르기와 같은 후보를 쓴다 */
export function NewIssueLinkButtons({
  target,
  form,
  onChange,
}: NewIssueFieldProps) {
  const docs = useDevDocOptions(target);
  const parents = useParentChoices(target);
  return (
    <>
      <PickButton label={DOC} icon={<FileText aria-hidden />}>
        {(close) => (
          <PickList
            label="개발 문서"
            options={docs}
            onPick={({ value, label }) => {
              onChange(
                withLink(form, {
                  target: {
                    kind: IssueLinkTargetKind.DevDoc,
                    devDocId: value,
                  },
                  label,
                }),
              );
              close();
            }}
          />
        )}
      </PickButton>
      <PickButton label={PARENT} icon={<Plus aria-hidden />}>
        {(close) => (
          <PickList
            label={PARENT}
            options={parents}
            onPick={({ value }) => {
              onChange({ ...form, parentNumber: Number(value) });
              close();
            }}
          />
        )}
      </PickButton>
      <PickButton label={PLANNING} icon={<Link2 aria-hidden />}>
        {(close) => (
          <PlanningPicker
            target={target}
            onAdd={(link, label) => {
              onChange(withLink(form, { target: link, label }));
              close();
            }}
          />
        )}
      </PickButton>
    </>
  );
}

function PickedRow({
  kind,
  label,
  onRemove,
}: {
  kind: string;
  label: string;
  onRemove: () => void;
}) {
  return (
    <li className="flex items-center gap-1.5 text-body-sm">
      <span className="shrink-0 text-text-tertiary">{kind}</span>
      <span className="min-w-0 flex-1 truncate">{label}</span>
      <IconButton
        label={`${label} 빼기`}
        icon={<X aria-hidden />}
        variant="ghost"
        size="sm"
        onClick={onRemove}
      />
    </li>
  );
}

/** 고른 상위 이슈 · 이을 것들. 없으면 그리지 않는다 */
export function NewIssuePicked({ target, form, onChange }: NewIssueFieldProps) {
  const parents = useParentChoices(target);
  const { parentNumber, links } = form;
  if (parentNumber === null && links.length === 0) {
    return null;
  }
  const parent = parents.find(({ value }) => Number(value) === parentNumber);
  return (
    <ul aria-label="고른 연결" className="flex flex-col gap-1">
      {parentNumber !== null && (
        <PickedRow
          kind={PARENT}
          label={parent?.label ?? `#${parentNumber}`}
          onRemove={() => onChange({ ...form, parentNumber: null })}
        />
      )}
      {links.map((link) => (
        <PickedRow
          key={JSON.stringify(link.target)}
          kind={
            link.target.kind === IssueLinkTargetKind.DevDoc ? '문서' : '기획'
          }
          label={link.label}
          onRemove={() => onChange(withoutLink(form, link))}
        />
      ))}
    </ul>
  );
}
