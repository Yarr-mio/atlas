import { OwnerName } from '@/editors/links/dev/components/OwnerName';
import { OwnerPicker } from '@/editors/links/dev/components/OwnerPicker';
import type { DevLinkAssignee } from '@/editors/links/dev/lib/dev-link-assignee';
import type { LinkScope } from '@/editors/links/hooks/link-scope';
import { Button, cx } from '@/ui';

export interface OwnerFieldProps {
  scope: LinkScope;
  itemKey: string;
  assignee: DevLinkAssignee | null | undefined;
  label: string;
  labelClass: string;
  className?: string;
}

/** 패널의 개발 담당 줄(C01-1 · C05-1): 이름표 · 담당 · `변경`. 받기 전 · 읽기 전용이면 `변경`이 없다 */
export function OwnerField({
  scope,
  itemKey,
  assignee,
  label,
  labelClass,
  className,
}: OwnerFieldProps) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cx('flex items-center gap-3 text-body-sm', className)}
    >
      <span className={cx('shrink-0 text-text-tertiary', labelClass)}>
        {label}
      </span>
      <span className="flex min-w-0 flex-1 text-text">
        <OwnerName assignee={assignee} />
      </span>
      {assignee !== undefined && !scope.readOnly && (
        <OwnerPicker
          scope={scope}
          itemKey={itemKey}
          assignee={assignee}
          trigger={(props) => (
            <Button
              variant="ghost"
              size="sm"
              aria-label={`${label} 변경`}
              {...props}
            >
              변경
            </Button>
          )}
        />
      )}
    </div>
  );
}
