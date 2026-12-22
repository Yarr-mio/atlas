import { useNavigate } from '@tanstack/react-router';
import { ChevronDown, Kanban, List, Plus, User, Users } from 'lucide-react';
import {
  issueBoardLink,
  issueListLink,
  issueTeamLink,
  type IssuesParams,
} from '@/features/issues/lib/links';
import { Button, Menu, MenuItem, MenuSeparator } from '@/ui';

export interface IssuesMenuProps {
  ws?: string;
  /** 프로젝트 밖(프로젝트 목록 · 팀 설정)에서는 메뉴를 끈다 */
  projectKey?: string;
}

function IssuesTrigger({ disabled }: { disabled: boolean }) {
  return (
    <Button
      variant="ghost"
      size="sm"
      disabled={disabled}
      leadingIcon={<Kanban aria-hidden />}
      trailingIcon={<ChevronDown aria-hidden />}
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
      className="w-44"
      trigger={(props) => (
        <Button
          variant="ghost"
          size="sm"
          leadingIcon={<Kanban aria-hidden />}
          trailingIcon={<ChevronDown aria-hidden />}
          {...props}
        >
          이슈
        </Button>
      )}
    >
      <IssuesMenuItems ws={ws} projectKey={projectKey} />
    </Menu>
  );
}
