import { useNavigate } from '@tanstack/react-router';
import { Bot, Settings } from 'lucide-react';
import { useShellData } from '@/features/app-shell/shell-data';
import { Avatar, cx, Menu, MenuItem, MenuSeparator } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';

/** 개인 설정 화면(W02-02)의 경로. 그 라우트가 머지되면 타입이 있는 to로 바꾼다 */
const ACCOUNT_SETTINGS_HREF = '/me/settings';

/** G05 계정 메뉴. 연결된 앱은 웨이브 15, 로그아웃은 W02-02에서 연결한다 */
export function AccountMenu() {
  const { me } = useShellData();
  const navigate = useNavigate();

  return (
    <Menu
      label="계정 메뉴"
      className="w-60"
      trigger={(props) => (
        <button
          type="button"
          className={cx(
            'flex h-7 min-w-0 flex-1 items-center gap-2 rounded-control pr-2 pl-1 text-left hover:bg-surface-hover',
            FOCUS_RING,
          )}
          {...props}
        >
          <Avatar name={me.name} size={24} aria-hidden />
          <span className="truncate text-body font-medium text-text">
            {me.name}
          </span>
        </button>
      )}
    >
      <div className="flex items-center gap-2 px-2 py-1.5">
        <Avatar name={me.name} size={32} aria-hidden />
        <div className="min-w-0">
          <p className="truncate text-body-sm font-medium text-text">
            {me.name}
          </p>
          <p className="truncate text-caption text-text-tertiary">{me.email}</p>
        </div>
      </div>
      <MenuSeparator />
      <MenuItem
        icon={<Settings />}
        onSelect={() => void navigate({ href: ACCOUNT_SETTINGS_HREF })}
      >
        개인 설정
      </MenuItem>
      <MenuItem icon={<Bot />} disabled onSelect={() => undefined}>
        연결된 앱
      </MenuItem>
      <MenuSeparator />
      <MenuItem disabled onSelect={() => undefined}>
        로그아웃
      </MenuItem>
    </Menu>
  );
}
