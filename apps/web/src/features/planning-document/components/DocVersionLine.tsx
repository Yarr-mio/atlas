import { GitBranch } from 'lucide-react';
import { ApprovalBadge } from '@/features/versions';

/** 문서 머리 2줄 버전 표시(C-4 · CD-11)와 현재 버전의 승인 배지(CD-30). 담당 알약(CD-2)은 머리가 이 줄 뒤에 붙인다 */
export function DocVersionLine({
  text,
  approved,
}: {
  text: string;
  approved: boolean;
}) {
  return (
    <p className="flex items-center gap-1.5 text-body-sm">
      <GitBranch aria-hidden className="size-3.5 text-icon-subtle" />
      <span className="font-semibold text-text">버전</span>
      <span className="text-text-secondary">{text}</span>
      <ApprovalBadge approved={approved} />
    </p>
  );
}
