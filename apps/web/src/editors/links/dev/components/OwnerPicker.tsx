import { type ReactNode, useState } from 'react';
import { createPortal } from 'react-dom';
import { MemberList } from '@/editors/links/dev/components/MemberList';
import { useAssignDev } from '@/editors/links/dev/hooks/use-dev-link-list';
import type { DevLinkAssignee } from '@/editors/links/dev/lib/dev-link-assignee';
import type { LinkScope } from '@/editors/links/hooks/link-scope';
import { errorMessage } from '@/shared/api-client';
import { Popover, type PopoverTriggerProps, Toast } from '@/ui';
import { moveMenuFocus } from '@/ui/menu-navigation';

const ASSIGN_FAILED = '개발 담당을 바꾸지 못했습니다';
const OPTION_SELECTOR = '[role="option"]';

export interface OwnerPickerProps {
  scope: LinkScope;
  itemKey: string;
  assignee: DevLinkAssignee | null;
  trigger: (props: PopoverTriggerProps) => ReactNode;
}

/** 개발 담당 고르기(C01-1): 고르면 바로 지정한다. 내용은 열 때마다 새로 그린다(검색어 비움) */
export function OwnerPicker({
  scope,
  itemKey,
  assignee,
  trigger,
}: OwnerPickerProps) {
  const [opened, setOpened] = useState(0);
  const assign = useAssignDev(scope, itemKey);
  return (
    <>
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
              ws={scope.ws}
              assigneeId={assignee?.id ?? null}
              onPick={(picked) => {
                assign.mutate(picked);
                close();
                setOpened(0);
              }}
            />
          )
        }
      </Popover>
      {assign.isError &&
        createPortal(
          <div className="fixed bottom-8 left-1/2 -translate-x-1/2">
            <Toast tone="danger" onDismiss={assign.reset}>
              {errorMessage(assign.error, ASSIGN_FAILED)}
            </Toast>
          </div>,
          document.body,
        )}
    </>
  );
}
