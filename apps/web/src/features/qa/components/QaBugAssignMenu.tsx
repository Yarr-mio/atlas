import type { QaBugAssigneeOption } from '@polaris/schema';
import { UserRound } from 'lucide-react';
import { Avatar, Button, type ButtonProps, Popover } from '@/ui';

function optionLabel(item: QaBugAssigneeOption): string {
  return item.fixCount > 0
    ? `${item.name} 고칠 리포트 ${item.fixCount}`
    : item.name;
}

/** 담당 개발자 지정 메뉴, 파트 데이터가 없어 한 목록 */
export function QaBugAssignMenu({
  items,
  onPick,
  label = '지정',
  button = { size: 'sm', leadingIcon: <UserRound aria-hidden /> },
}: {
  items: readonly QaBugAssigneeOption[];
  onPick: (userId: string) => void;
  label?: string;
  button?: Pick<ButtonProps, 'size' | 'leadingIcon' | 'className' | 'disabled'>;
}) {
  return (
    <Popover
      role="menu"
      label="담당 개발자"
      trigger={(props) => (
        <Button variant="secondary" {...button} {...props}>
          {label}
        </Button>
      )}
    >
      {(close) => (
        <div className="flex w-60 flex-col p-1">
          {items.map((item) => (
            <button
              key={item.userId}
              type="button"
              role="menuitem"
              className="flex h-8 items-center gap-2 rounded-sm px-2 text-left text-body-sm hover:bg-surface-hover"
              onClick={() => {
                onPick(item.userId);
                close();
              }}
            >
              <Avatar aria-hidden name={item.name} size={20} />
              <span className="min-w-0 flex-1 truncate">{item.name}</span>
              {item.fixCount > 0 && (
                <span className="text-caption text-text-tertiary">
                  고칠 리포트 {item.fixCount}
                </span>
              )}
            </button>
          ))}
          {items.length === 0 && (
            <p className="px-2 py-1 text-caption text-text-tertiary">
              {optionLabel({ userId: '', name: '팀원 없음', fixCount: 0 })}
            </p>
          )}
        </div>
      )}
    </Popover>
  );
}
