import { FileText, Monitor, Network, Route, Shield } from 'lucide-react';
import type { ReactNode } from 'react';
import type { PlanningKind } from '@/features/app-shell/lib/areas';

/** 사이드바 목록과 문서 머리가 함께 쓰는 기획 문서 종류 아이콘 */
export const PLANNING_KIND_ICON: Record<PlanningKind, ReactNode> = {
  prd: <FileText aria-hidden />,
  ia: <Network aria-hidden />,
  policy: <Shield aria-hidden />,
  flow: <Route aria-hidden />,
  screens: <Monitor aria-hidden />,
};
