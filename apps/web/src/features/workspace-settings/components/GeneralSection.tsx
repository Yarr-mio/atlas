import type { WorkspaceSummary } from '@polaris/schema';
import { type FormEvent, useState } from 'react';
import { Button, Card, Input } from '@/ui';
import { workspaceApi } from '@/features/workspace-settings/api/api';
import { useAction } from '@/shared/use-action';

export interface GeneralSectionProps {
  workspace: WorkspaceSummary;
  onSaved: () => void;
}

/** 팀 설정 > 일반: 팀 이름. 주소는 바꾸지 않는다(링크가 깨진다) */
export function GeneralSection({ workspace, onSaved }: GeneralSectionProps) {
  const [name, setName] = useState(workspace.name);
  const action = useAction(onSaved);
  const trimmed = name.trim();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void action.run(() => workspaceApi.rename(workspace.slug, trimmed));
  };

  return (
    <Card title="기본 정보">
      <form onSubmit={submit} className="flex max-w-120 flex-col gap-4">
        <Input
          label="팀 이름"
          value={name}
          onChange={(event) => setName(event.target.value)}
          error={action.message}
        />
        <Input
          label="주소"
          prefix="/w/"
          value={workspace.slug}
          disabled
          readOnly
        />
        <Button
          type="submit"
          className="w-fit"
          disabled={action.busy || !trimmed || trimmed === workspace.name}
        >
          저장
        </Button>
      </form>
    </Card>
  );
}
