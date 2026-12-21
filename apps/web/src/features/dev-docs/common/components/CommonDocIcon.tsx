import type { DevDocKind } from '@polaris/schema';
import {
  Database,
  FileText,
  Link2,
  type LucideIcon,
  Network,
  Settings,
} from 'lucide-react';

/** 공통 문서 종류 아이콘(D-14 사이드바 · 문서 머리). 자유 문서는 문서 아이콘 */
const KIND_ICON: Readonly<Record<DevDocKind, LucideIcon>> = {
  api_spec: Link2,
  erd: Database,
  architecture: Network,
  environment: Settings,
  markdown: FileText,
};

export function CommonDocIcon({ kind }: { kind: DevDocKind }) {
  const Icon = KIND_ICON[kind];
  return <Icon aria-hidden />;
}
