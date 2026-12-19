import { GitBranch } from 'lucide-react';

/** 문서 머리 2줄 버전 표시(C-4 · CD-11). 승인 배지(W09-05) · 담당 알약(W12)은 이 줄 뒤에 붙는다 */
export function DocVersionLine({ text }: { text: string }) {
  return (
    <p className="flex items-center gap-1.5 text-body-sm">
      <GitBranch aria-hidden className="size-3.5 text-icon-subtle" />
      <span className="font-semibold text-text">버전</span>
      <span className="text-text-secondary">{text}</span>
    </p>
  );
}
