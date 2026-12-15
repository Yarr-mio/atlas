import { Link } from '@tanstack/react-router';
import { Layers, Plus } from 'lucide-react';
import { ProjectCard } from '@/features/project/components/ProjectCard';
import { useProjects } from '@/features/project/hooks/use-projects';
import { cx } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';

export interface ProjectListPageProps {
  ws: string;
  teamName: string;
}

function NewProjectLink({ ws }: { ws: string }) {
  return (
    <Link
      to="/w/$ws/projects/new"
      params={{ ws }}
      className={cx(
        'inline-flex h-9 items-center gap-2 rounded-control bg-accent px-3 text-body-sm font-medium text-text-inverse hover:bg-accent-hover active:bg-accent-pressed [&_svg]:size-4',
        FOCUS_RING,
      )}
    >
      <Plus aria-hidden />새 프로젝트
    </Link>
  );
}

/** B01 프로젝트 목록 */
export function ProjectListPage({ ws, teamName }: ProjectListPageProps) {
  const { data: projects, error } = useProjects(ws);

  return (
    <div className="flex min-h-full flex-col bg-surface-subtle">
      <header className="flex items-center gap-3 border-b border-border-subtle bg-surface px-8 py-6">
        <span className="flex size-8 items-center justify-center rounded-control bg-surface-muted text-icon [&_svg]:size-5">
          <Layers aria-hidden />
        </span>
        <div className="flex flex-1 flex-col">
          <h1 className="text-h1 font-semibold text-text">프로젝트</h1>
          <p className="text-caption text-text-tertiary">
            {teamName}
            {projects && ` · ${projects.length}개`}
          </p>
        </div>
        <NewProjectLink ws={ws} />
      </header>
      <div className="p-8">
        {error && (
          <p role="alert" className="text-body-sm text-text-danger">
            {error.message}
          </p>
        )}
        {projects?.length === 0 && (
          <p className="text-body-sm text-text-secondary">
            아직 프로젝트가 없습니다.
          </p>
        )}
        <ul aria-label="프로젝트" className="grid grid-cols-3 gap-3">
          {projects?.map((project) => (
            <li key={project.id}>
              <ProjectCard ws={ws} project={project} />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
