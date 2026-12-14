import type { TrashKind } from '@polaris/schema';
import { CircleCheck, FileText, type LucideIcon } from 'lucide-react';

const KIND_ICON: Record<TrashKind, LucideIcon> = {
  dev_document: FileText,
  issue: CircleCheck,
};

/** 개발 문서 · 이슈 아이콘 (F10 종류 칸 · H05) */
export function KindIcon({ kind }: { kind: TrashKind }) {
  const Icon = KIND_ICON[kind];
  return <Icon aria-hidden />;
}
