import { X } from 'lucide-react';
import { FollowLink } from '@/editors/links/components/FollowLink';
import { ANCHOR_KIND_LABEL, targetName } from '@/editors/links/lib/link-labels';
import { LinkRowState, type LinkRowView } from '@/editors/links/lib/link-rows';
import { Button, IconButton } from '@/ui';

const DELETED = '삭제된 항목';
const UNKNOWN_KIND = '항목';

export interface LinkRowProps {
  row: LinkRowView;
  onUnlink: () => void;
  onRetarget: () => void;
}

/**
 * 연결 한 줄(C01-2): 유형 · "코드 · 이름" · ×. 누르면 그 항목으로 간다(TR-2).
 * 대상이 지워졌으면 "삭제된 항목" + 마지막 이름 · 코드와 `대상 바꾸기`(TR-5)
 */
export function LinkRow({ row, onUnlink, onRetarget }: LinkRowProps) {
  const { target, state } = row;
  const kind = target ? ANCHOR_KIND_LABEL[target.kind] : UNKNOWN_KIND;
  const name = target ? targetName(target) : '';
  return (
    <li className="flex items-start gap-3 border-b border-border-subtle px-4 py-3">
      <span className="w-20 shrink-0 text-body-sm text-text-tertiary">
        {kind}
      </span>
      <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
        {state === LinkRowState.Live && target && (
          <FollowLink
            destination={target}
            className="text-body-sm text-text hover:underline"
          >
            {name}
          </FollowLink>
        )}
        {state === LinkRowState.Deleted && (
          <>
            <p className="text-body-sm text-text-tertiary">{DELETED}</p>
            {name !== '' && (
              <p className="text-caption text-text-tertiary">{name}</p>
            )}
            <Button variant="ghost" size="sm" onClick={onRetarget}>
              대상 바꾸기
            </Button>
          </>
        )}
        {state === LinkRowState.Loading && (
          <p className="text-body-sm text-text-tertiary">불러오는 중</p>
        )}
      </div>
      <IconButton
        label={`${name || DELETED} 연결 해제`}
        icon={<X aria-hidden />}
        variant="ghost"
        size="sm"
        onClick={onUnlink}
      />
    </li>
  );
}
