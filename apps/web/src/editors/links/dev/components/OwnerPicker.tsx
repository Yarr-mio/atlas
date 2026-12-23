import { type ReactNode, useState } from 'react';
import { MemberList } from '@/editors/links/dev/components/MemberList';
import type { DevLinkAssignee } from '@/editors/links/dev/lib/dev-link-assignee';
import { Popover, type PopoverTriggerProps } from '@/ui';
import { moveMenuFocus } from '@/ui/menu-navigation';

const OPTION_SELECTOR = '[role="option"]';

export interface OwnerPickerProps {
  ws: string;
  assignee: DevLinkAssignee | null;
  /** null이면 담당 해제 */
  onPick: (assignee: DevLinkAssignee | null) => void;
  trigger: (props: PopoverTriggerProps) => ReactNode;
}

/** 개발 담당 고르기(C01-1): 고르면 바로 지정한다. 내용은 열 때마다 새로 그린다(검색어 비움) */
export function OwnerPicker({
  ws,
  assignee,
  onPick,
  trigger,
}: OwnerPickerProps) {
  const [opened, setOpened] = useState(0);
  return (
    <Popover
      role="listbox"
      label="개발 담당 고르기"
      trigger={trigger}
      onOpen={() => setOpened((count) => count + 1)}
      onKeyDown={(event) => moveMenuFocus(event, OPTION_SELECTOR)}
    >
      {(close) =>
        opened > 0 && (
          <MemberList
            key={opened}
            ws={ws}
            assigneeId={assignee?.id ?? null}
            onPick={(picked) => {
              onPick(picked);
              close();
              setOpened(0);
            }}
          />
        )
      }
    </Popover>
  );
}
