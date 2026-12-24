import type { GitHubConnectResult } from '@polaris/schema';
import { useNavigate } from '@tanstack/react-router';
import { Settings } from 'lucide-react';
import { RepositoriesSection } from '@/features/dev-docs';
import { AgentSection } from '@/features/project/components/AgentSection';
import { BasicInfoSection } from '@/features/project/components/BasicInfoSection';
import { DeleteProjectSection } from '@/features/project/components/DeleteProjectSection';
import { LazyIssueTransitionSection } from '@/features/project/components/LazyIssueTransitionSection';
import { PlanningApproversSection } from '@/features/project/components/PlanningApproversSection';
import { useProject } from '@/features/project/hooks/use-projects';
import { wsKeys } from '@/shared/query/keys';
import { useInvalidate } from '@/shared/query/query-client';

export interface ProjectSettingsPageProps {
  ws: string;
  projectKey: string;
  teamName: string;
  onDeleted: () => void;
  /** GitHub에서 App 연결을 마치고 돌아온 결과(`?github=`) */
  connectResult?: GitHubConnectResult;
  onConnectResultDismiss: () => void;
}

function SettingsHeader({
  projectKey,
  teamName,
}: Pick<ProjectSettingsPageProps, 'projectKey' | 'teamName'>) {
  return (
    <header className="flex flex-col gap-4 border-b border-border-subtle bg-surface px-8 pt-6">
      <div className="flex items-center gap-3">
        <span className="flex size-8 items-center justify-center rounded-control bg-surface-muted text-icon [&_svg]:size-5">
          <Settings aria-hidden />
        </span>
        <div className="flex flex-col">
          <h1 className="text-h1 font-semibold text-text">프로젝트 설정</h1>
          <p className="text-caption text-text-tertiary">
            {projectKey} · {teamName}
          </p>
        </div>
      </div>
      <nav aria-label="설정 탭" className="flex gap-6">
        <span
          aria-current="page"
          className="border-b-2 border-accent pb-2 text-body font-medium text-text-accent"
        >
          일반
        </span>
      </nav>
    </header>
  );
}

/** F08 프로젝트 설정 · 일반. 레포(F09)는 같은 화면의 절, 브랜치 폴더 탭은 W11-03 */
export function ProjectSettingsPage({
  ws,
  projectKey,
  teamName,
  onDeleted,
  connectResult,
  onConnectResultDismiss,
}: ProjectSettingsPageProps) {
  const { data: project, error } = useProject(ws, projectKey);
  const navigate = useNavigate();
  const invalidate = useInvalidate();
  const reload = () => invalidate(wsKeys.projects(ws));

  return (
    <div className="flex min-h-full flex-col bg-surface-subtle">
      <SettingsHeader projectKey={projectKey} teamName={teamName} />
      <div className="flex max-w-240 flex-col gap-4 p-8">
        {error && (
          <p role="alert" className="text-body-sm text-text-danger">
            {error.message}
          </p>
        )}
        {project && (
          <>
            <BasicInfoSection
              key={project.name}
              ws={ws}
              project={project}
              onSaved={reload}
            />
            <AgentSection
              ws={ws}
              project={project}
              onSaved={reload}
              onConnectAi={() =>
                void navigate({ to: '/me/settings', search: { tab: 'apps' } })
              }
            />
            <PlanningApproversSection ws={ws} project={project} />
            <RepositoriesSection
              ws={ws}
              projectKey={project.key}
              connectResult={connectResult}
              onConnectResultDismiss={onConnectResultDismiss}
            />
            <LazyIssueTransitionSection ws={ws} projectKey={project.key} />
            <DeleteProjectSection
              ws={ws}
              project={project}
              onDeleted={onDeleted}
            />
          </>
        )}
      </div>
    </div>
  );
}
