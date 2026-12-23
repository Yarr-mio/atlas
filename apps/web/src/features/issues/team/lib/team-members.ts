import {
  ISSUE_ASSIGNEE_ME,
  ISSUE_ASSIGNEE_NONE,
  type TeamStatus,
  type TeamStatusIssue,
  type TeamStatusMember,
} from '@polaris/schema';
import {
  TEAM_SORT,
  type TeamView,
} from '@/features/issues/team/lib/team-search';

const NO_RECORD = '';

/** 그 사람 이슈들의 가장 최근 기록 시각(ISO). 기록이 없으면 빈 글자라 맨 뒤로 간다 */
function lastRecordAt({ issues }: TeamStatusMember): string {
  return issues.reduce((latest, { lastUpdate }) => {
    const at = lastUpdate?.createdAt ?? NO_RECORD;
    return at > latest ? at : latest;
  }, NO_RECORD);
}

/** 이름순은 서버가 준 순서 그대로, 최근 기록은 같은 시각이면 이름순 */
function sorted(members: TeamStatusMember[], sort: TeamView['sort']) {
  return sort === TEAM_SORT.name
    ? members
    : members.toSorted((a, b) =>
        lastRecordAt(b).localeCompare(lastRecordAt(a)),
      );
}

export interface ShownTeam {
  members: TeamStatusMember[];
  /** "담당 없음" 카드의 이슈. 카드를 그리지 않으면 null */
  unassigned: TeamStatusIssue[] | null;
}

/** 고른 담당 · 정렬로 보일 카드(E03). "담당 없음"은 늘 맨 아래, 골랐을 때는 이슈가 없어도 보인다 */
export function shownTeam(
  { members, unassigned }: TeamStatus,
  { assignees, sort }: TeamView,
  meId: string | null,
): ShownTeam {
  if (assignees.length === 0) {
    return {
      members: sorted(members, sort),
      unassigned: unassigned.length > 0 ? unassigned : null,
    };
  }
  const chosen = new Set(
    assignees.map((value) => (value === ISSUE_ASSIGNEE_ME ? meId : value)),
  );
  return {
    members: sorted(
      members.filter(({ user }) => chosen.has(user.userId)),
      sort,
    ),
    unassigned: chosen.has(ISSUE_ASSIGNEE_NONE) ? unassigned : null,
  };
}
