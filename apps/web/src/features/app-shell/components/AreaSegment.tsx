import { Link } from '@tanstack/react-router';
import { APP_AREAS, AREA_LABEL } from '@/features/app-shell/lib/areas';
import type { AppArea } from '@/features/app-shell/lib/areas';
import { areaLink } from '@/features/app-shell/lib/project-links';
import type { ProjectParams } from '@/features/app-shell/lib/project-links';

const SEGMENT_CLASS =
  'flex h-7 flex-1 items-center justify-center rounded-control text-body-sm text-text-secondary outline-none focus-visible:shadow-focus [&:not([aria-current=page])]:hover:text-text aria-[current=page]:bg-surface aria-[current=page]:font-medium aria-[current=page]:text-text aria-[current=page]:shadow-card';

export interface AreaSegmentProps {
  params: ProjectParams;
  current: AppArea;
}

export function AreaSegment({ params, current }: AreaSegmentProps) {
  return (
    <nav
      aria-label="영역"
      className="flex h-8 gap-0.5 rounded-control bg-surface-muted p-0.5"
    >
      {APP_AREAS.map((area) => (
        <Link
          key={area}
          {...areaLink(params, area)}
          aria-current={area === current ? 'page' : undefined}
          className={SEGMENT_CLASS}
        >
          {AREA_LABEL[area]}
        </Link>
      ))}
    </nav>
  );
}
