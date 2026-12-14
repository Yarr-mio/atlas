import { useNavigate } from '@tanstack/react-router';
import { ChevronLeft, Shield } from 'lucide-react';
import { useHideRouteScope } from '@/features/app-shell';
import { Button } from '@/ui';

/**
 * I05: 다른 팀 · 지운 · 없는 문서. 서버가 404로만 답해 이유는 나누지 않는다.
 * 돌아가기는 첫 화면(`/` → 내 팀의 프로젝트 목록)이다
 */
export function UnviewableDocument() {
  useHideRouteScope();
  const navigate = useNavigate();
  return (
    <section
      aria-labelledby="unviewable-document-title"
      className="flex h-full flex-col items-center justify-center gap-4 px-8 py-6 text-center"
    >
      <div className="rounded-card bg-surface-muted p-3">
        <Shield aria-hidden className="size-6 text-icon" />
      </div>
      <h1
        id="unviewable-document-title"
        className="text-h2 font-bold text-text"
      >
        이 문서를 볼 수 없습니다
      </h1>
      <Button
        variant="secondary"
        leadingIcon={<ChevronLeft aria-hidden />}
        onClick={() => void navigate({ to: '/' })}
      >
        프로젝트 목록으로 돌아가기
      </Button>
    </section>
  );
}
