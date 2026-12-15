import type { Project } from '@polaris/schema';
import { useState } from 'react';
import { projectApi } from '@/features/project/api/api';
import { SettingsSection } from '@/features/project/components/SettingsSection';
import { useAction } from '@/shared/use-action';
import { Button, Dialog } from '@/ui';

export interface DeleteProjectSectionProps {
  ws: string;
  project: Project;
  onDeleted: () => void;
}

/** 프로젝트 삭제(소프트 삭제, ERD E-4). 확인 창을 거친다 */
export function DeleteProjectSection({
  ws,
  project,
  onDeleted,
}: DeleteProjectSectionProps) {
  const [open, setOpen] = useState(false);
  const action = useAction(onDeleted);

  return (
    <SettingsSection
      title="프로젝트 삭제"
      danger
      action={
        <Button variant="danger" size="sm" onClick={() => setOpen(true)}>
          프로젝트 삭제…
        </Button>
      }
    >
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={`${project.name} 프로젝트를 삭제할까요?`}
        description="삭제하면 팀원 모두 이 프로젝트를 볼 수 없습니다."
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              취소
            </Button>
            <Button
              variant="danger"
              disabled={action.busy}
              onClick={() =>
                void action.run(() => projectApi.remove(ws, project.key))
              }
            >
              삭제
            </Button>
          </>
        }
      >
        {action.message && (
          <p role="alert" className="text-body-sm text-text-danger">
            {action.message}
          </p>
        )}
      </Dialog>
    </SettingsSection>
  );
}
