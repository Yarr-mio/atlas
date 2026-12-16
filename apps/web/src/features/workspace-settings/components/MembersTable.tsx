import {
  type InviteRole,
  InviteRole as InviteRoleEnum,
  type Member,
  WorkspaceRole,
} from '@polaris/schema';
import { MoreHorizontal } from 'lucide-react';
import {
  Avatar,
  IconButton,
  Menu,
  MenuItem,
  MenuSeparator,
  SettingsTable,
  type TableColumn,
} from '@/ui';
import { RoleBadge } from '@/features/workspace-settings/components/RoleBadge';

export interface MembersTableProps {
  members: Member[];
  /** member.role 권한이 있으면 줄 끝 ⋯ 메뉴를 보인다 */
  manageable: boolean;
  busy?: boolean;
  onChangeRole: (userId: string, role: InviteRole) => void;
  /** 확인 창을 띄울 멤버 */
  onRemove: (member: Member) => void;
}

/** 피그마 F04 너비: 이름 220 · 이메일 남는 폭 · 팀 역할 160 · 메뉴 64 */
const COLUMNS: TableColumn[] = [
  { label: '이름', width: 'w-55' },
  { label: '이메일' },
  { label: '팀 역할', width: 'w-40' },
  { label: '', width: 'w-16' },
];

interface RowMenuProps {
  member: Member;
  busy?: boolean;
  onChangeRole: MembersTableProps['onChangeRole'];
  onRemove: MembersTableProps['onRemove'];
}

/** 역할 변경 · 내보내기. owner는 소유권 이전으로만 바뀌어 항목이 모두 비활성이다 */
function RowMenu({ member, busy, onChangeRole, onRemove }: RowMenuProps) {
  const locked = member.role === WorkspaceRole.enum.owner;
  return (
    <Menu
      label={`${member.name} 관리`}
      className="w-44"
      trigger={(props) => (
        <IconButton
          variant="ghost"
          size="sm"
          label={`${member.name} 관리`}
          icon={<MoreHorizontal />}
          disabled={busy}
          {...props}
        />
      )}
    >
      {InviteRoleEnum.options.map((role) => (
        <MenuItem
          key={role}
          selected={member.role === role}
          disabled={locked}
          onSelect={() => onChangeRole(member.userId, role)}
        >
          {role}
        </MenuItem>
      ))}
      <MenuSeparator />
      <MenuItem
        tone="danger"
        disabled={locked}
        onSelect={() => onRemove(member)}
      >
        팀에서 내보내기
      </MenuItem>
    </Menu>
  );
}

/** F04 팀 설정 > 멤버 표 */
export function MembersTable({
  members,
  manageable,
  busy,
  onChangeRole,
  onRemove,
}: MembersTableProps) {
  return (
    <SettingsTable label="멤버" columns={COLUMNS}>
      {members.map((member) => (
        <tr key={member.userId}>
          <td>
            <span className="flex items-center gap-2 font-medium text-text">
              <Avatar name={member.name} size={24} aria-hidden />
              {member.name}
            </span>
          </td>
          <td className="text-text-secondary">{member.email}</td>
          <td>
            <RoleBadge role={member.role} />
          </td>
          <td className="w-12 text-right">
            {manageable && (
              <RowMenu
                member={member}
                busy={busy}
                onChangeRole={onChangeRole}
                onRemove={onRemove}
              />
            )}
          </td>
        </tr>
      ))}
    </SettingsTable>
  );
}
