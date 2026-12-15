import type { Project } from '@polaris/schema';
import { projectApi } from '@/features/project/api/api';
import { SettingsSection } from '@/features/project/components/SettingsSection';
import { Switch } from '@/features/project/components/Switch';
import { useAction } from '@/shared/use-action';

const AGENT_DIRECT_EDIT_LABEL =
  '에이전트가 기획 문서의 기존 내용을 바로 고치도록 허용';

export interface AgentSectionProps {
  ws: string;
  project: Project;
  onSaved: () => void;
}

/** 에이전트 직접 수정 허용. 바꾸면 바로 저장한다 */
export function AgentSection({ ws, project, onSaved }: AgentSectionProps) {
  const action = useAction(onSaved);

  return (
    <SettingsSection title="에이전트">
      <div className="flex items-center gap-3">
        <span className="flex-1 text-body text-text">
          {AGENT_DIRECT_EDIT_LABEL}
        </span>
        <Switch
          label={AGENT_DIRECT_EDIT_LABEL}
          checked={project.agentDirectEdit}
          disabled={action.busy}
          onChange={(agentDirectEdit) =>
            void action.run(() =>
              projectApi.update(ws, project.key, { agentDirectEdit }),
            )
          }
        />
      </div>
      {action.message && (
        <p role="alert" className="text-caption text-text-danger">
          {action.message}
        </p>
      )}
    </SettingsSection>
  );
}
