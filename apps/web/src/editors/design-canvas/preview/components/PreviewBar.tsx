import { ChevronLeft, History, MessageSquare, X } from 'lucide-react';
import { IconButton } from '@/ui';

export interface PreviewBarProps {
  /** 지금 화면 이름(화면 ID · 이름) */
  screenName: string;
  canGoBack: boolean;
  onBack: () => void;
  onRestart: () => void;
  onClose: () => void;
  /** `댓글`을 켰는지(PV-4). 켜면 요소를 눌러 댓글을 단다 */
  commenting: boolean;
  onComment: () => void;
}

/** 미리보기 위쪽 바(PV-3 · C18): 뒤로(‹) · "화면 흐름 · 지금 화면" · 처음부터(↺) · 댓글 · 닫기(×) */
export function PreviewBar({
  screenName,
  canGoBack,
  onBack,
  onRestart,
  onClose,
  commenting,
  onComment,
}: PreviewBarProps) {
  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b border-text-inverse/10 px-3">
      <IconButton
        variant="inverse"
        label="뒤로"
        icon={<ChevronLeft />}
        disabled={!canGoBack}
        onClick={onBack}
      />
      <h2 className="min-w-0 flex-1 truncate text-body font-medium">
        화면 흐름 · {screenName}
      </h2>
      <IconButton
        variant="inverse"
        label="처음부터"
        icon={<History />}
        onClick={onRestart}
      />
      <IconButton
        variant="inverse"
        label="댓글"
        icon={<MessageSquare />}
        aria-pressed={commenting}
        onClick={onComment}
      />
      <IconButton
        variant="inverse"
        label="닫기"
        icon={<X />}
        onClick={onClose}
      />
    </header>
  );
}
