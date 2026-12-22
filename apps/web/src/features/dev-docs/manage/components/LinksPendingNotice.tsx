import {
  type DevDocTarget,
  useRenameDevDoc,
} from '@/features/dev-docs/manage/hooks/use-rename-dev-doc';
import { Button } from '@/ui';

const NOTICE =
  '이름을 바꾼 뒤 이 문서를 가리키는 링크 일부를 고치지 못했습니다.';

export interface LinksPendingNoticeProps {
  target: DevDocTarget;
  /** 지금 이름. 같은 이름으로 다시 바꾸면 남은 링크를 고친다(W11 결정 3) */
  title: string;
}

/** 이름 바꾸기 실패의 흔적: 옛 이름으로 남은 링크가 있는 문서의 머리에 안내와 `다시 시도`. 다 고치면 사라진다 */
export function LinksPendingNotice({ target, title }: LinksPendingNoticeProps) {
  const { rename, busy, message } = useRenameDevDoc(target);
  return (
    <div
      role="status"
      className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-control bg-status-warning-bg px-3 py-1.5 text-body-sm text-status-warning-fg"
    >
      <span>{message ?? NOTICE}</span>
      <Button
        variant="ghost"
        size="sm"
        disabled={busy}
        onClick={() => void rename(title)}
      >
        다시 시도
      </Button>
    </div>
  );
}
