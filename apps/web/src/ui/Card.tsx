import type { ReactNode } from 'react';
import { cx } from '@/ui/cx';

export type CardTone = 'default' | 'danger';

const TONE_BORDER: Record<CardTone, string> = {
  default: 'border-border',
  danger: 'border-border-danger',
};

export interface CardProps {
  title: string;
  /** 제목 줄 오른쪽 버튼 */
  action?: ReactNode;
  /** danger: 되돌릴 수 없는 동작(프로젝트 삭제)의 빨간 테두리 */
  tone?: CardTone;
  children?: ReactNode;
}

/** 흰 카드(피그마 Card · Card/Header): 설정 묶음 한 덩어리. 제목은 구역 이름(aria-label)이 된다 */
export function Card({ title, action, tone = 'default', children }: CardProps) {
  return (
    <section
      aria-label={title}
      className={cx(
        'flex flex-col gap-3 rounded-card border bg-surface px-5 pt-4 pb-5',
        TONE_BORDER[tone],
      )}
    >
      <div className="flex items-center gap-2 pb-2">
        <h2 className="flex-1 text-h3 font-bold text-text">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
