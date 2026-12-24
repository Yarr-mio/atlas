import type { EnvironmentMember } from '@/editors/environment/hooks/environment-context';

const EVERYONE = '전원';
const SEPARATOR = ', ';
const FORMER_MEMBER = '나간 팀원';

/** 담당 칸에 보이는 글. 둘 이상인 팀의 모두가 담당이면 `전원`, 없으면 null */
export function ownerNames(
  owners: readonly string[],
  members: readonly EnvironmentMember[],
): string | null {
  if (owners.length === 0) {
    return null;
  }
  const names = new Map(members.map(({ userId, name }) => [userId, name]));
  if (
    members.length > 1 &&
    members.every(({ userId }) => owners.includes(userId))
  ) {
    return EVERYONE;
  }
  return owners.map((id) => names.get(id) ?? FORMER_MEMBER).join(SEPARATOR);
}
