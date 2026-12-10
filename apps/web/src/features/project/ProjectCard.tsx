import type { Project } from '@polaris/schema';
import { Link } from '@tanstack/react-router';
import { cx } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';

export interface ProjectCardProps {
  ws: string;
  project: Project;
}

/** B01 카드. 문서 · 열린 이슈 수는 W13-01에서 채운다 */
export function ProjectCard({ ws, project }: ProjectCardProps) {
  return (
    <Link
      to="/w/$ws/p/$projectKey"
      params={{ ws, projectKey: project.key }}
      className={cx(
        'flex flex-col gap-1 rounded-card border border-border bg-surface p-4 shadow-card hover:bg-surface-hover',
        FOCUS_RING,
      )}
    >
      <span className="text-caption text-text-tertiary">{project.key}</span>
      <span className="text-h3 font-semibold text-text">{project.name}</span>
    </Link>
  );
}
