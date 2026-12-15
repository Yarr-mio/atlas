import { type LinkProps, useNavigate } from '@tanstack/react-router';
import { ChevronsUpDown, LayoutGrid, Plus, Search } from 'lucide-react';
import { useState } from 'react';
import {
  newProjectLink,
  projectHomeLink,
  projectListLink,
} from '@/features/app-shell/lib/project-links';
import { matchesProject } from '@/features/app-shell/lib/project-search';
import { useProjects } from '@/features/project';
import { cx, Input, MenuItem, MenuSeparator, Popover } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';

interface ProjectListProps {
  ws: string;
  query: string;
  current: string | undefined;
  onSelect: (projectKey: string) => void;
}

/** 메뉴를 열 때마다 팀의 프로젝트 목록을 새로 읽는다 */
function ProjectList({ ws, query, current, onSelect }: ProjectListProps) {
  const { data: projects = [] } = useProjects(ws);
  return (
    <div role="group" aria-label="프로젝트 목록">
      {projects
        .filter((project) => matchesProject(project, query))
        .map((project) => (
          <MenuItem
            key={project.key}
            selected={project.key === current}
            onSelect={() => onSelect(project.key)}
          >
            {project.key} · {project.name}
          </MenuItem>
        ))}
    </div>
  );
}

function ProjectMenuFooter({ ws, close }: { ws: string; close: () => void }) {
  const navigate = useNavigate();
  const go = (link: LinkProps) => {
    close();
    void navigate(link);
  };
  return (
    <>
      <MenuItem icon={<LayoutGrid />} onSelect={() => go(projectListLink(ws))}>
        모든 프로젝트
      </MenuItem>
      <MenuItem icon={<Plus />} onSelect={() => go(newProjectLink(ws))}>
        새 프로젝트
      </MenuItem>
    </>
  );
}

export interface ProjectMenuProps {
  ws: string;
  teamName: string;
  /** 사이드바가 보이는 프로젝트. 목록에서 선택 표시 */
  projectKey: string | undefined;
  /** 버튼 글자: 프로젝트 키, B01 · 프로젝트가 없으면 "모든 프로젝트" */
  label: string;
}

/** G02 프로젝트 선택 */
export function ProjectMenu({
  ws,
  teamName,
  projectKey,
  label,
}: ProjectMenuProps) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');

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
          {label}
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
            {teamName}
          </p>
          <ProjectList
            ws={ws}
            query={query}
            current={projectKey}
            onSelect={(key) => {
              close();
              void navigate(projectHomeLink({ ws, projectKey: key }));
            }}
          />
          <MenuSeparator />
          <ProjectMenuFooter ws={ws} close={close} />
        </>
      )}
    </Popover>
  );
}
