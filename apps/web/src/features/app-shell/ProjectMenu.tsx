import { useNavigate } from '@tanstack/react-router';
import { ChevronsUpDown, LayoutGrid, Plus, Search } from 'lucide-react';
import { useState } from 'react';
import { projectHomeLink } from '@/features/app-shell/project-links';
import { matchesProject } from '@/features/app-shell/project-search';
import type { ShellProject } from '@/features/app-shell/shell-data';
import { useCurrentProject } from '@/features/app-shell/use-current-project';
import { cx, Input, MenuItem, MenuSeparator, Popover } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';

interface ProjectListProps {
  projects: ShellProject[];
  current: string;
  onSelect: (project: ShellProject) => void;
}

function ProjectList({ projects, current, onSelect }: ProjectListProps) {
  return (
    <div role="group" aria-label="프로젝트 목록">
      {projects.map((project) => (
        <MenuItem
          key={project.key}
          selected={project.key === current}
          onSelect={() => onSelect(project)}
        >
          {project.key} · {project.name}
        </MenuItem>
      ))}
    </div>
  );
}

/** G02 프로젝트 선택. 모든 프로젝트 · 새 프로젝트는 W02-06에서 연결한다 */
export function ProjectMenu() {
  const { ws, projectKey, workspace } = useCurrentProject();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const projects = (workspace?.projects ?? []).filter((project) =>
    matchesProject(project, query),
  );

  return (
    <Popover
      role="dialog"
      label="프로젝트 선택"
      className="w-72"
      trigger={(props) => (
        <button
          type="button"
          className={cx(
            'flex h-7 shrink-0 items-center gap-1.5 rounded-control border border-border px-2 text-body-sm font-medium text-text hover:bg-surface-hover',
            FOCUS_RING,
          )}
          {...props}
        >
          {projectKey}
          <ChevronsUpDown aria-hidden className="size-3.5 text-icon-subtle" />
        </button>
      )}
    >
      {(close) => (
        <>
          <Input
            aria-label="프로젝트 찾기"
            placeholder="프로젝트 찾기"
            leadingIcon={<Search />}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <p className="px-2 pt-2 pb-1 text-caption text-text-tertiary">
            {workspace?.name ?? ws}
          </p>
          <ProjectList
            projects={projects}
            current={projectKey}
            onSelect={(project) => {
              close();
              void navigate(projectHomeLink({ ws, projectKey: project.key }));
            }}
          />
          <MenuSeparator />
          <MenuItem icon={<LayoutGrid />} disabled onSelect={() => undefined}>
            모든 프로젝트
          </MenuItem>
          <MenuItem icon={<Plus />} disabled onSelect={() => undefined}>
            새 프로젝트
          </MenuItem>
        </>
      )}
    </Popover>
  );
}
