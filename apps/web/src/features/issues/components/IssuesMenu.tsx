import { useMatchRoute, useNavigate } from '@tanstack/react-router';
import { ChevronDown, Kanban, List, Plus, User, Users } from 'lucide-react';
import {
  issueBoardLink,
  issueListLink,
  issueTeamLink,
  type IssuesParams,
} from '@/features/issues/lib/links';
import { Button, type ButtonProps, Menu, MenuItem, MenuSeparator } from '@/ui';

/** 이슈 화면이거나 메뉴가 열려 있을 때의 배경(L11) */
const TRIGGER_CLASS =
  'aria-[current=page]:bg-surface-hover aria-expanded:bg-surface-hover';

export interface IssuesMenuProps {
  ws?: string;
  /** 주소의 프로젝트, 프로젝트 밖에서는 직전 프로젝트. 둘 다 없으면 메뉴를 끈다 */
  projectKey?: string;
}

/** 보드 · 목록 · 팀 현황 · 이슈 상세 주소(E01~E06)인지 */
function useOnIssues(): boolean {
  const matchRoute = useMatchRoute();
  return Boolean(
    matchRoute({ to: '/w/$ws/p/$projectKey/issues', fuzzy: true }),
  );
}

function IssuesTrigger(props: ButtonProps) {
  const onIssues = useOnIssues();
  return (
    <Button
      variant="ghost"
      size="sm"
      leadingIcon={<Kanban aria-hidden />}
      trailingIcon={<ChevronDown aria-hidden />}
      aria-current={onIssues ? 'page' : undefined}
      className={TRIGGER_CLASS}
      {...props}
    >
      이슈
    </Button>
  );
}

function IssuesMenuItems(params: IssuesParams) {
  const navigate = useNavigate();
  return (
    <>
      <MenuItem
        icon={<Kanban />}
        onSelect={() => void navigate(issueBoardLink(params))}
      >
        보드
      </MenuItem>
      <MenuItem
        icon={<List />}
        onSelect={() => void navigate(issueListLink(params))}
      >
        목록
      </MenuItem>
      <MenuItem
        icon={<Users />}
        onSelect={() => void navigate(issueTeamLink(params))}
      >
        팀 현황
      </MenuItem>
      <MenuItem
        icon={<User />}
        onSelect={() => void navigate(issueListLink(params, true))}
      >
        내 이슈
      </MenuItem>
      <MenuSeparator />
      <MenuItem
        icon={<Plus />}
        onSelect={() => void navigate(issueBoardLink(params, true))}
      >
        새 이슈
      </MenuItem>
    </>
  );
}

/** 상단 바 `이슈 ⌄`(L11 · QA-6): 보드 · 목록 · 팀 현황 · 내 이슈 · 새 이슈. 이슈 화면의 사이드바는 직전 영역 그대로 */
export function IssuesMenu({ ws, projectKey }: IssuesMenuProps) {
  if (!ws || !projectKey) {
    return <IssuesTrigger disabled />;
  }
  return (
    <Menu
      label="이슈 메뉴"
      className="w-55"
      trigger={(props) => <IssuesTrigger {...props} />}
    >
      <IssuesMenuItems ws={ws} projectKey={projectKey} />
    </Menu>
  );
}
