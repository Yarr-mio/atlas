import { type Project, PROJECT_NAME_MAX } from '@polaris/schema';
import { type FormEvent, useState } from 'react';
import { projectApi } from '@/features/project/api/api';
import { SettingsSection } from '@/features/project/components/SettingsSection';
import { useAction } from '@/shared/use-action';
import { Button, Input } from '@/ui';

const FORM_ID = 'project-basic-info';

export interface BasicInfoSectionProps {
  ws: string;
  project: Project;
  onSaved: () => void;
}

/** 이름은 바꾸고 키는 읽기만 한다(키는 이슈 번호 앞에 붙어 바꾸지 않음) */
export function BasicInfoSection({
  ws,
  project,
  onSaved,
}: BasicInfoSectionProps) {
  const [name, setName] = useState(project.name);
  const action = useAction(onSaved);
  const trimmed = name.trim();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void action.run(() =>
      projectApi.update(ws, project.key, { name: trimmed }),
    );
  };

  return (
    <SettingsSection
      title="기본 정보"
      action={
        <Button
          type="submit"
          form={FORM_ID}
          size="sm"
          disabled={action.busy || !trimmed || trimmed === project.name}
        >
          저장
        </Button>
      }
    >
      <form
        id={FORM_ID}
        onSubmit={submit}
        className="grid grid-cols-[1fr_200px] gap-3"
      >
        <Input
          label="프로젝트 이름"
          value={name}
          maxLength={PROJECT_NAME_MAX}
          error={action.message}
          onChange={(event) => setName(event.target.value)}
        />
        <Input label="키" value={project.key} disabled readOnly />
      </form>
    </SettingsSection>
  );
}
