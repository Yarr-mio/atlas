import {
  DevDocAssigneeScope,
  DevDocStatus,
  type DevDocProperties,
} from '@polaris/schema';
import { PanelRightClose, PanelRightOpen, X } from 'lucide-react';
import { type KeyboardEvent, type ReactNode, useState } from 'react';
import { AssigneeEditor } from '@/features/dev-docs/assignees';
import { DEV_DOC_STATUS_LABEL } from '@/features/dev-docs/lib/status';
import {
  useDevDocAssignees,
  useDevDocProperties,
  useUpdateDevDocProperties,
} from '@/features/dev-docs/properties/hooks/use-dev-doc-properties';
import {
  addTag,
  systemRows,
} from '@/features/dev-docs/properties/lib/system-rows';
import { Avatar, IconButton, Input, Select } from '@/ui';

const NONE = 'none';
const ENTER = 'Enter';
const TAG_LABEL = '태그 추가';
const FOLDER_NOTE = '브랜치 폴더 담당입니다. 사이드바 폴더 메뉴에서 바꿉니다.';
const SECTION_TITLE = 'text-caption font-medium text-text-tertiary';

const STATUS_OPTIONS = [
  { value: NONE, label: '없음' },
  ...DevDocStatus.options.map((status) => ({
    value: status,
    label: DEV_DOC_STATUS_LABEL[status],
  })),
] as const;

export interface DevDocPropertiesPanelProps {
  ws: string;
  projectKey: string;
  devDocId: string;
  /** 속성 아래에 더 둘 절(백링크 · PR · 이슈) */
  children?: ReactNode;
}

type Target = Omit<DevDocPropertiesPanelProps, 'children'>;

function TagEditor({
  tags,
  onChange,
}: {
  tags: readonly string[];
  onChange: (tags: string[]) => void;
}) {
  const [draft, setDraft] = useState('');
  const commit = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== ENTER || event.nativeEvent.isComposing) {
      return;
    }
    event.preventDefault();
    const next = addTag(tags, draft);
    setDraft('');
    if (next.length !== tags.length) {
      onChange(next);
    }
  };
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap gap-1">
        {tags.map((tag) => (
          <span
            key={tag}
            className="inline-flex items-center gap-0.5 rounded-full bg-surface-muted py-0.5 pl-2 text-body-sm"
          >
            {tag}
            <IconButton
              label={`태그 ${tag} 빼기`}
              icon={<X aria-hidden />}
              variant="ghost"
              size="sm"
              onClick={() => onChange(tags.filter((item) => item !== tag))}
            />
          </span>
        ))}
      </div>
      <Input
        aria-label={TAG_LABEL}
        placeholder={TAG_LABEL}
        value={draft}
        onChange={(event) => setDraft(event.currentTarget.value)}
        onKeyDown={commit}
      />
    </div>
  );
}

function Assignees({
  target,
  assignees,
}: {
  target: Target;
  assignees: DevDocProperties['assignees'];
}) {
  const { add, remove } = useDevDocAssignees(target);
  if (assignees.scope === DevDocAssigneeScope.enum.document) {
    return (
      <AssigneeEditor
        ws={target.ws}
        people={assignees.people}
        onAdd={(userId) => add.mutate(userId)}
        onRemove={(userId) => remove.mutate(userId)}
      />
    );
  }
  return (
    <div className="flex flex-col gap-1">
      <ul className="flex flex-wrap gap-1.5">
        {assignees.people.map(({ userId, name }) => (
          <li key={userId} className="flex items-center gap-1 text-body-sm">
            <Avatar aria-hidden name={name} size={20} />
            {name}
          </li>
        ))}
      </ul>
      <p className="text-caption text-text-tertiary">{FOLDER_NOTE}</p>
    </div>
  );
}

function PanelBody({
  target,
  properties,
}: {
  target: Target;
  properties: DevDocProperties;
}) {
  const update = useUpdateDevDocProperties(target);
  return (
    <div className="flex flex-col gap-5 px-4 py-4">
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-body-sm">
        {systemRows(properties).map(({ label, value }) => (
          <div key={label} className="contents">
            <dt className="text-text-tertiary">{label}</dt>
            <dd className="min-w-0 truncate text-text" title={value}>
              {value}
            </dd>
          </div>
        ))}
      </dl>
      {properties.statusApplies && (
        <Select
          label="상태"
          size="sm"
          value={properties.status ?? NONE}
          options={STATUS_OPTIONS}
          onChange={(value) =>
            update.mutate({ status: value === NONE ? null : value })
          }
        />
      )}
      <section className="flex flex-col gap-1.5">
        <h3 className={SECTION_TITLE}>태그</h3>
        <TagEditor
          tags={properties.tags}
          onChange={(tags) => update.mutate({ tags })}
        />
      </section>
      <section className="flex flex-col gap-1.5">
        <h3 className={SECTION_TITLE}>담당</h3>
        <Assignees target={target} assignees={properties.assignees} />
      </section>
    </div>
  );
}

/** D01 오른쪽 속성 패널(IA-1 3열, 접기 가능): 시스템 속성 · 상태 · 태그 · 담당 */
export function DevDocPropertiesPanel({
  children,
  ...target
}: DevDocPropertiesPanelProps) {
  const [open, setOpen] = useState(true);
  const { data: properties } = useDevDocProperties(target);
  if (!open) {
    return (
      <div className="shrink-0 border-border-subtle p-2 lg:border-l">
        <IconButton
          label="속성 열기"
          icon={<PanelRightOpen aria-hidden />}
          variant="ghost"
          size="sm"
          onClick={() => setOpen(true)}
        />
      </div>
    );
  }
  return (
    <aside
      aria-label="속성"
      className="flex shrink-0 flex-col border-border-subtle bg-surface lg:w-80 lg:border-l max-lg:border-t"
    >
      <header className="flex items-center gap-2 border-b border-border-subtle px-4 py-3">
        <h2 className="flex-1 text-h3 font-semibold">속성</h2>
        <IconButton
          label="속성 접기"
          icon={<PanelRightClose aria-hidden />}
          variant="ghost"
          size="sm"
          onClick={() => setOpen(false)}
        />
      </header>
      {properties && <PanelBody target={target} properties={properties} />}
      {children}
    </aside>
  );
}
