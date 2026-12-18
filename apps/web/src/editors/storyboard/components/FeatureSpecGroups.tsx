import { useStoryboardContext } from '@/editors/storyboard/hooks/storyboard-context';
import {
  LinkedElsewhere,
  PickerOption,
} from '@/editors/storyboard/components/PickerParts';
import {
  type CardFeature,
  RequirementRoute,
} from '@/editors/storyboard/lib/storyboard-cards';
import { featureSpecLabel } from '@/shared/feature-spec-label';

interface FeatureSpecGroupsProps {
  frameId: string;
  linked: readonly CardFeature[];
}

/**
 * 화면 설계 문서의 기능 명세 목록(체크하면 화면에 `feature_use`)과 요소에 이미 단 것(따로, SB-6 · W08 결정 6).
 * 기능 명세가 없으면 안내한다
 */
export function FeatureSpecGroups({ frameId, linked }: FeatureSpecGroupsProps) {
  const { features, linkFeature, unlinkFeature } = useStoryboardContext();
  if (features.length === 0) {
    return (
      <p className="text-body-sm text-text-secondary">
        기능 명세가 없습니다. 디자인 캔버스 연결 명세에서 기능을 추가하면 여기서
        연결할 수 있습니다.
      </p>
    );
  }
  const direct = new Set(
    linked
      .filter(({ route }) => route === RequirementRoute.Direct)
      .map(({ feature }) => feature.id),
  );
  const viaElements = linked
    .filter(({ route }) => route === RequirementRoute.Element)
    .map(({ feature }) => ({
      id: feature.id,
      label: featureSpecLabel(feature),
    }));
  return (
    <>
      <ul aria-label="기능 명세" className="flex flex-col">
        {features.map((feature) => {
          const checked = direct.has(feature.id);
          return (
            <PickerOption
              key={feature.id}
              label={featureSpecLabel(feature)}
              checked={checked}
              onToggle={() =>
                checked
                  ? unlinkFeature(frameId, feature.id)
                  : linkFeature(frameId, feature.id)
              }
            />
          );
        })}
      </ul>
      <LinkedElsewhere title="요소로 이미 연결됨" labels={viaElements} />
    </>
  );
}
