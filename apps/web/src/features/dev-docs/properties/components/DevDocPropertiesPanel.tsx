import { DevDocAssigneeScope, type DevDocProperties } from '@polaris/schema';
import type { ReactNode } from 'react';
import { AssigneeEditor } from '@/features/dev-docs/assignees';
import { LinkedIssues } from '@/features/dev-docs/properties/components/LinkedIssues';
import {
  useDevDocAssignees,
  useDevDocProperties,
  useUpdateDevDocProperties,
} from '@/features/dev-docs/properties/hooks/use-dev-doc-properties';
import { systemRows } from '@/features/dev-docs/properties/lib/system-rows';
import { StatusPicker } from '@/features/dev-docs/properties/components/StatusPicker';
import { TagEditor } from '@/features/dev-docs/properties/components/TagEditor';
import { Avatar } from '@/ui';

const FOLDER_NOTE = '브랜치 폴더 담당';
const FOLDER_HINT = '사이드바 폴더 메뉴에서 바꿉니다';
const GROUP_TITLE = 'text-caption font-medium text-text-tertiary';
const ROW_CLASS =
  'grid min-h-7 grid-cols-[4.5rem_1fr] items-center gap-x-3 text-body-sm';

export interface DevDocPropertiesPanelProps {
  ws: string;
  projectKey: string;
  devDocId: string;
  /** 속성 아래에 더 둘 절(백링크 · PR · 이슈) */
  children?: ReactNode;
}

type Target = Omit<DevDocPropertiesPanelProps, 'children'>;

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
    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
      <ul className="flex flex-wrap gap-1.5">
        {assignees.people.map(({ userId, name }) => (
          <li key={userId} className="flex items-center gap-1 text-body-sm">
            <Avatar aria-hidden name={name} size={20} />
            {name}
          </li>
        ))}
      </ul>
      <span className="text-caption text-text-tertiary" title={FOLDER_HINT}>
        {FOLDER_NOTE}
      </span>
    </div>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col gap-1">
      <h3 className={GROUP_TITLE}>{title}</h3>
      {children}
    </section>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className={ROW_CLASS}>
      <span className="text-text-tertiary">{label}</span>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

/** D01 속성 탭 묶음: 시스템 속성(경로에서, 수정 불가) · 자유 속성(상태 · 태그) · 연결(담당 · 이슈) */
function PanelBody({
  target,
  properties,
}: {
  target: Target;
  properties: DevDocProperties;
}) {
  const { changeStatus, addTag, removeTag } = useUpdateDevDocProperties(target);
  return (
    <div className="flex flex-col gap-5 px-4 py-4">
      <Group title="시스템 속성">
        <dl className="flex flex-col">
          {systemRows(properties, target.projectKey).map(({ label, value }) => (
            <div key={label} className={ROW_CLASS}>
              <dt className="text-text-tertiary">{label}</dt>
              <dd className="min-w-0 truncate text-text" title={value}>
                {value}
              </dd>
            </div>
          ))}
        </dl>
      </Group>
      <Group title="자유 속성">
        {properties.statusApplies && (
          <Row label="상태">
            <StatusPicker value={properties.status} onChange={changeStatus} />
          </Row>
        )}
        <Row label="태그">
          <TagEditor
            tags={properties.tags}
            onAdd={addTag}
            onRemove={removeTag}
          />
        </Row>
      </Group>
      <Group title="연결">
        <Row label="담당">
          <Assignees target={target} assignees={properties.assignees} />
        </Row>
        <Row label="이슈">
          <LinkedIssues {...target} />
        </Row>
      </Group>
    </div>
  );
}

/** 오른쪽 패널 속성 탭(D01): 시스템 속성 · 상태 · 태그 · 담당, 그 아래 children(백링크 · PR · 이슈) */
export function DevDocPropertiesPanel({
  children,
  ...target
}: DevDocPropertiesPanelProps) {
  const { data: properties } = useDevDocProperties(target);
  return (
    <>
      {properties && (
        <PanelBody
          key={target.devDocId}
          target={target}
          properties={properties}
        />
      )}
      {children}
    </>
  );
}
