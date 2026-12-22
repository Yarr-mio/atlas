import {
  QA_CASE_BUILD_MAX,
  QA_CASE_NAME_MAX,
  type DevDocTree,
  type Member,
} from '@polaris/schema';
import { QaAssigneeField } from '@/features/qa/components/QaAssigneeField';
import { QaRefField } from '@/features/qa/components/QaRefField';
import { QaTargetField } from '@/features/qa/components/QaTargetField';
import { ScaleField } from '@/features/qa/components/ScaleField';
import type { CreateQaCaseForm } from '@/features/qa/lib/create-input';
import { Input } from '@/ui';

export interface CreateQaCaseFieldsProps {
  ws: string;
  projectKey: string;
  form: CreateQaCaseForm;
  members: readonly Member[];
  autoIds: readonly string[];
  tree: DevDocTree | undefined;
  onChange: (next: CreateQaCaseForm) => void;
}

function CreateMetaFields({
  form,
  onChange,
}: {
  form: CreateQaCaseForm;
  onChange: (next: CreateQaCaseForm) => void;
}) {
  return (
    <div className="flex flex-wrap gap-3">
      <Input
        label="마감"
        type="date"
        className="min-w-32 flex-1"
        value={form.dueOn}
        onChange={(event) =>
          onChange({ ...form, dueOn: event.currentTarget.value })
        }
      />
      <ScaleField
        value={form.scale}
        onChange={(scale) => onChange({ ...form, scale })}
      />
      <Input
        label="빌드"
        className="min-w-32 flex-1"
        value={form.build}
        maxLength={QA_CASE_BUILD_MAX}
        onChange={(event) =>
          onChange({ ...form, build: event.currentTarget.value })
        }
      />
    </div>
  );
}

/** L02 새 QA 건 입력 칸 */
export function CreateQaCaseFields({
  ws,
  projectKey,
  form,
  members,
  autoIds,
  tree,
  onChange,
}: CreateQaCaseFieldsProps) {
  return (
    <div className="flex flex-col gap-3">
      <Input
        label="이름"
        value={form.name}
        maxLength={QA_CASE_NAME_MAX}
        onChange={(event) =>
          onChange({ ...form, name: event.currentTarget.value })
        }
      />
      <QaTargetField
        ws={ws}
        projectKey={projectKey}
        value={form.targets}
        onChange={(targets) => onChange({ ...form, targets })}
      />
      <QaRefField
        tree={tree}
        value={form.refs}
        onChange={(refs) => onChange({ ...form, refs })}
      />
      <QaAssigneeField
        members={members}
        value={form.assigneeIds}
        autoIds={autoIds}
        onChange={(assigneeIds) => onChange({ ...form, assigneeIds })}
      />
      <CreateMetaFields form={form} onChange={onChange} />
    </div>
  );
}
