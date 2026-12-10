import { FileText, Monitor, Network, Route, Shield } from 'lucide-react';
import type { ReactNode } from 'react';
import { PLANNING_KIND_LABEL } from '@/features/app-shell/areas';
import type { AppArea, PlanningKind } from '@/features/app-shell/areas';
import { NavItem } from '@/features/app-shell/NavItem';
import { planningLink } from '@/features/app-shell/project-links';
import type { ProjectParams } from '@/features/app-shell/project-links';
import { usePlanningDocuments } from '@/features/project';

const PLANNING_KIND_ICON: Record<PlanningKind, ReactNode> = {
  prd: <FileText aria-hidden />,
  ia: <Network aria-hidden />,
  policy: <Shield aria-hidden />,
  flow: <Route aria-hidden />,
  screens: <Monitor aria-hidden />,
};

/** 프로젝트를 만들 때 생긴 기획 문서 다섯 개(명세 C-1 · C-2). 만들기 · 지우기 버튼은 없다 */
function PlanningNav({ params }: { params: ProjectParams }) {
  const { data: documents = [] } = usePlanningDocuments(
    params.ws,
    params.projectKey,
  );
  return documents.map(({ id, kind }) => (
    <NavItem
      key={id}
      link={planningLink(params, kind)}
      icon={PLANNING_KIND_ICON[kind]}
    >
      {PLANNING_KIND_LABEL[kind]}
    </NavItem>
  ));
}

/** 개발 목록은 웨이브 11, QA 목록은 보류(IA-3)라 지금은 비어 있다 */
const AREA_LIST: Record<AppArea, (params: ProjectParams) => ReactNode> = {
  planning: (params) => <PlanningNav params={params} />,
  dev: () => null,
  qa: () => null,
};

export interface AreaNavProps {
  params: ProjectParams;
  area: AppArea;
}

export function AreaNav({ params, area }: AreaNavProps) {
  return (
    <nav
      aria-label="영역 목록"
      className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto"
    >
      {AREA_LIST[area](params)}
    </nav>
  );
}
