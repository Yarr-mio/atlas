import { type VersionItem, versionName } from '@polaris/schema';
import { Button } from '@/ui';

export interface VersionRowActionsProps {
  version: VersionItem;
  /** 노트를 고치는 중이면 노트 수정 버튼을 숨긴다 */
  editing: boolean;
  onEditNote: () => void;
}

/**
 * 버전 행의 동작 버튼 자리(C13). 노트 수정(CD-26)은 행에 마우스를 올리거나 초점이 오면 보인다.
 * 비교(W09-03) · 이 버전으로 복원(W09-04) · 승인(W09-05)이 이 자리에 버튼을 더한다
 */
export function VersionRowActions({
  version,
  editing,
  onEditNote,
}: VersionRowActionsProps) {
  return (
    <div className="ml-auto flex shrink-0 items-center gap-1">
      {!editing && (
        <Button
          variant="ghost"
          size="sm"
          aria-label={`${versionName(version.label)} 노트 수정`}
          className="opacity-0 group-focus-within:opacity-100 group-hover:opacity-100"
          onClick={onEditNote}
        >
          노트 수정
        </Button>
      )}
    </div>
  );
}
