import { PlanningKind } from '@polaris/schema';
import { BlankCanvas } from '@/features/planning-document/components/BlankCanvas';
import { ScreensSkeleton } from '@/features/planning-document/components/ScreensSkeleton';
import { SlowLoading } from '@/features/planning-document/components/SlowLoading';

const CANVAS_KINDS: ReadonlySet<PlanningKind> = new Set([
  PlanningKind.enum.ia,
  PlanningKind.enum.policy,
  PlanningKind.enum.flow,
]);

/** 문서 내용 · 편집기를 받는 동안의 본문(C+10): 빈 문서 안내 대신 빈 바탕이나 스켈레톤 */
export function DocumentPlaceholder({ kind }: { kind: PlanningKind }) {
  if (kind === PlanningKind.enum.screens) {
    return <ScreensSkeleton />;
  }
  return CANVAS_KINDS.has(kind) ? (
    <BlankCanvas>
      <SlowLoading />
    </BlankCanvas>
  ) : (
    <SlowLoading />
  );
}
