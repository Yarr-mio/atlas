import {
  ISSUE_ASSIGNEE_ME,
  ISSUE_ASSIGNEE_NONE,
  type Member,
} from '@polaris/schema';

const ME = '나';
const NONE = '담당 없음';
const NONE_SHORT = '없음';
const FORMER_MEMBER = '나간 팀원';
const ALL = '전체';
const PREFIX = '담당: ';

type Person = Pick<Member, 'userId' | 'name'>;

/** 담당 고르기의 한 줄 */
export interface AssigneeOption {
  /** 고르면 필터에 넣는 값: `me` · `none` · 팀원 id */
  value: string;
  label: string;
  /** 머리 칸(`담당: 나`)에 쓰는 짧은 이름 */
  shortLabel: string;
  checked: boolean;
}

export interface AssigneePeople {
  /** 아직 못 읽었으면 undefined */
  members: readonly Person[] | undefined;
  meId: string | null;
}

/** 나 → 팀원(이름 순, 서버 순서) → 담당 없음. 팀을 나갔는데 주소에 남은 id는 끌 수 있게 맨 아래에 둔다 */
export function assigneeOptions(
  chosen: readonly string[],
  { members, meId }: AssigneePeople,
): AssigneeOption[] {
  const has = (value: string) => chosen.includes(value);
  const known = members ?? [];
  const me = known.find(({ userId }) => userId === meId);
  const option = (value: string, label: string): AssigneeOption => ({
    value,
    label,
    shortLabel: label,
    checked: has(value),
  });
  const former = members
    ? chosen.filter(
        (value) =>
          value !== ISSUE_ASSIGNEE_ME &&
          value !== ISSUE_ASSIGNEE_NONE &&
          value !== meId &&
          !members.some(({ userId }) => userId === value),
      )
    : [];
  return [
    {
      value: ISSUE_ASSIGNEE_ME,
      label: me ? `${me.name} (${ME})` : ME,
      shortLabel: ME,
      checked: has(ISSUE_ASSIGNEE_ME) || (meId !== null && has(meId)),
    },
    ...known
      .filter(({ userId }) => userId !== meId)
      .map(({ userId, name }) => option(userId, name)),
    { ...option(ISSUE_ASSIGNEE_NONE, NONE), shortLabel: NONE_SHORT },
    ...former.map((value) => option(value, FORMER_MEMBER)),
  ];
}

/** 한 줄을 켜고 끈다. "나"를 끄면 내 id로 고른 것(남이 공유한 주소)도 함께 뺀다 */
export function toggleAssignee(
  chosen: readonly string[],
  { value, checked }: Pick<AssigneeOption, 'value' | 'checked'>,
  meId: string | null,
): string[] {
  if (!checked) {
    return [...chosen, value];
  }
  return chosen.filter(
    (item) => item !== value && !(value === ISSUE_ASSIGNEE_ME && item === meId),
  );
}

/** 머리 칸 글: `담당: 전체` · `담당: 나` · `담당: 민석 외 1` */
export function assigneeSummary(options: readonly AssigneeOption[]): string {
  const [first, ...rest] = options.filter(({ checked }) => checked);
  if (!first) {
    return `${PREFIX}${ALL}`;
  }
  const more = rest.length > 0 ? ` 외 ${rest.length}` : '';
  return `${PREFIX}${first.shortLabel}${more}`;
}
