import { ChevronLeft, History, MessageSquare, X } from 'lucide-react';
import { IconButton } from '@/ui';

export interface PreviewBarProps {
  /** 지금 화면 이름(화면 ID · 이름) */
  screenName: string;
  canGoBack: boolean;
  onBack: () => void;
  onRestart: () => void;
  onClose: () => void;
}

/**
 * 미리보기 위쪽 바(PV-3 · C18): 뒤로(‹) · "화면 흐름 · 지금 화면" · 처음부터(↺) · 댓글 · 닫기(×).
 * 댓글은 W10이라 자리만 꺼 둔다(PV-4)
 */
export function PreviewBar({
  screenName,
  canGoBack,
  onBack,
  onRestart,
  onClose,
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
        disabled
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
