import { Link } from '@tanstack/react-router';
import { FileText, Plus } from 'lucide-react';
import {
  type DevDocsParams,
  newDevDocLink,
} from '@/features/dev-docs/lib/links';
import { cx } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';

/** 개발 문서 영역에서 문서를 고르기 전 화면 */
export function DevDocsHome(params: DevDocsParams) {
  return (
    <div className="flex min-h-full flex-col items-center justify-center gap-3 bg-surface-subtle p-8 text-center [&_svg]:size-5">
      <FileText aria-hidden className="text-icon" />
      <p className="text-body text-text-secondary">
        사이드바에서 문서를 고르거나 새 문서를 만드세요.
      </p>
      <Link
        {...newDevDocLink(params)}
        className={cx(
          FOCUS_RING,
          'inline-flex h-8 items-center gap-1.5 rounded-control border border-border px-3 text-body-sm text-text hover:bg-surface-hover [&_svg]:size-4',
        )}
      >
        <Plus aria-hidden />새 문서
      </Link>
    </div>
  );
}
