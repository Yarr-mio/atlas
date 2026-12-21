import type { ReactNode } from 'react';
import { PLANNING_KIND_LABEL } from '@/features/app-shell/lib/areas';
import type { AppArea } from '@/features/app-shell/lib/areas';
import { NavItem } from '@/features/app-shell/components/NavItem';
import { PLANNING_KIND_ICON } from '@/features/app-shell/components/planning-kind-icon';
import { planningLink } from '@/features/app-shell/lib/project-links';
import type { ProjectParams } from '@/features/app-shell/lib/project-links';
import { DevDocsSidebar } from '@/features/dev-docs';
import { usePlanningDocuments } from '@/features/project';
import { QaSidebar } from '@/features/qa';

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

const AREA_LIST: Record<AppArea, (params: ProjectParams) => ReactNode> = {
  planning: (params) => <PlanningNav params={params} />,
  dev: (params) => (
    <DevDocsSidebar ws={params.ws} projectKey={params.projectKey} />
  ),
  qa: (params) => <QaSidebar ws={params.ws} projectKey={params.projectKey} />,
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
