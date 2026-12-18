import { PlanningKind } from '@polaris/schema';
import { CanvasFocusKind } from '@/editors/design-canvas';
import { FollowLink } from '@/editors/links';
import { RequirementPicker } from '@/editors/storyboard/components/RequirementPicker';
import { useStoryboardContext } from '@/editors/storyboard/hooks/storyboard-context';
import type {
  CardFeature,
  CardRequirement,
} from '@/editors/storyboard/lib/storyboard-cards';
import { requirementLabel } from '@/editors/storyboard/lib/storyboard-types';
import { featureSpecLabel } from '@/shared/feature-spec-label';
import { Badge } from '@/ui';

export interface CardFooterProps {
  frameId: string;
  screenName: string;
  requirements: readonly CardRequirement[];
  features: readonly CardFeature[];
}

/** 기능 명세 칩: 누르면 디자인 캔버스에서 그 기능 명세를 단 화면 · 요소를 고르고 연결 명세를 펼친다 */
function FeatureChip({ feature, nodeId }: CardFeature) {
  const { openCanvas } = useStoryboardContext();
  return (
    <button
      type="button"
      className="rounded-full"
      onClick={() => openCanvas({ kind: CanvasFocusKind.Spec, nodeId })}
    >
      <Badge tone="neutral">{featureSpecLabel(feature)}</Badge>
    </button>
  );
}

/**
 * 카드 아래(SB-1): 이어진 요구사항 칩 · 기능 명세 칩 · `＋ 기능 연결`, 오른쪽에 개발 담당 · 개발 문서 상태 자리
 * (W12 전까지 "담당 없음 · 개발 문서 없음"). 요구사항 칩은 그 FR 주소로 가는 링크다(AC-PE-02 · TR-2)
 */
export function CardFooter({
  frameId,
  screenName,
  requirements,
  features,
}: CardFooterProps) {
  return (
    <footer className="flex flex-wrap items-center gap-2 border-t border-border-subtle pt-3">
      <ul
        aria-label="연결된 기능 · 요구사항"
        className="flex flex-1 flex-wrap gap-1"
      >
        {requirements.map(({ requirement }) => (
          <li key={requirement.id}>
            <FollowLink
              destination={{
                documentKind: PlanningKind.enum.prd,
                itemKey: requirement.id,
              }}
              className="rounded-full"
            >
              <Badge tone="neutral">{requirementLabel(requirement)}</Badge>
            </FollowLink>
          </li>
        ))}
        {features.map((linked) => (
          <li key={linked.feature.id}>
            <FeatureChip {...linked} />
          </li>
        ))}
      </ul>
      <p className="flex gap-2 text-caption text-text-tertiary">
        <span>개발</span>
        <span>담당 없음 · 개발 문서 없음</span>
      </p>
      <RequirementPicker
        frameId={frameId}
        screenName={screenName}
        linked={requirements}
        linkedFeatures={features}
      />
    </footer>
  );
}
