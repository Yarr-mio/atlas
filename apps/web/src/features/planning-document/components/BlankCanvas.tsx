import '@/features/planning-document/components/document-placeholder.css';
import type { ReactNode } from 'react';

/** 내용 없는 캔버스 바탕(점 배경) */
export function BlankCanvas({ children }: { children?: ReactNode }) {
  return (
    <div className="document-blank-canvas h-full min-h-0 flex-1">
      {children}
    </div>
  );
}
