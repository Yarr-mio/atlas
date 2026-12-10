import type { Role } from '@polaris/policy';
import { Badge, type BadgeTone } from '@/ui';

/** 팀 역할 배지: owner 파랑 · admin 보라 · member 회색 (F04) */
const ROLE_TONE: Record<Role, BadgeTone> = {
  owner: 'info',
  admin: 'review',
  member: 'neutral',
};

export function RoleBadge({ role }: { role: Role }) {
  return <Badge tone={ROLE_TONE[role]}>{role}</Badge>;
}
