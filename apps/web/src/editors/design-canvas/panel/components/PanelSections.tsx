import { ChevronRight, Plus } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@/ui';

export const PANEL_SECTION =
  'flex flex-col gap-3 border-t border-border-subtle p-4';
export const PANEL_SECTION_TITLE = 'text-body font-semibold text-text';

/** 패널 제목 아래 한 줄(종류 · 놓인 곳, 화면 경로) */
export function PanelSummary({ children }: { children: ReactNode }) {
  return (
    <p className="truncate px-4 pt-3 pb-3 text-body-sm text-text-tertiary">
      {children}
    </p>
  );
}

export interface PendingSectionProps {
  title: string;
  note: string;
  /** 다음 작업이 켤 버튼(지금은 꺼 둠) */
  action?: string;
}

/** 다른 작업이 채울 절의 자리(디스크립션 · 관련 요구사항 · 정책 · 개발) */
export function PendingSection({ title, note, action }: PendingSectionProps) {
  return (
    <section aria-label={title} className={PANEL_SECTION}>
      <h3 className={PANEL_SECTION_TITLE}>{title}</h3>
      <p className="text-body-sm text-text-tertiary">{note}</p>
      {action && (
        <Button
          variant="ghost"
          size="sm"
          leadingIcon={<Plus />}
          disabled
          className="self-start"
        >
          {action}
        </Button>
      )}
    </section>
  );
}

/** 접힌 연결 명세 절의 자리(10절, W07-05가 채운다) */
export function PendingLinkSpec() {
  return (
    <details className="group border-t border-border-subtle">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 [&::-webkit-details-marker]:hidden">
        <ChevronRight
          aria-hidden
          className="size-4 text-icon transition-transform group-open:rotate-90"
        />
        <span className={PANEL_SECTION_TITLE}>연결 명세</span>
      </summary>
      <p className="px-4 pb-4 text-body-sm text-text-tertiary">
        연결 명세는 아직 준비 중입니다.
      </p>
    </details>
  );
}

/** 관련 요구사항 · 정책(9절) 자리. W08-03이 채운다 */
export function PendingRelated() {
  return (
    <PendingSection
      title="관련 요구사항 · 정책"
      note="연결된 요구사항 · 정책이 없습니다."
      action="연결 추가"
    />
  );
}
