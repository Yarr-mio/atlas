import { Plus } from 'lucide-react';
import { FeatureSpecGroups } from '@/editors/storyboard/components/FeatureSpecGroups';
import {
  LinkedElsewhere,
  PickerOption,
  PickerSection,
} from '@/editors/storyboard/components/PickerParts';
import { useStoryboardContext } from '@/editors/storyboard/hooks/storyboard-context';
import {
  type CardFeature,
  type CardRequirement,
  RequirementRoute,
} from '@/editors/storyboard/lib/storyboard-cards';
import { requirementLabel } from '@/editors/storyboard/lib/storyboard-types';
import { Button, Popover } from '@/ui';

interface RequirementGroupsProps {
  frameId: string;
  linked: readonly CardRequirement[];
}

/** PRD 요구사항 목록과 요소 · 흐름 · 다른 문서를 거쳐 이미 이어진 것(따로, SB-6) */
function RequirementGroups({ frameId, linked }: RequirementGroupsProps) {
  const { requirements, link, unlink } = useStoryboardContext();
  if (!requirements) {
    return (
      <p className="text-body-sm text-text-tertiary">
        PRD 요구사항을 불러오는 중입니다.
      </p>
    );
  }
  if (requirements.requirements.length === 0) {
    return (
      <p className="text-body-sm text-text-secondary">
        PRD에 요구사항이 없습니다. PRD 기능 요구사항 표에 요구사항을 추가하면
        여기서 연결할 수 있습니다.
      </p>
    );
  }
  const routed = (route: RequirementRoute) =>
    linked
      .filter((item) => item.route === route)
      .map(({ requirement }) => ({
        id: requirement.id,
        label: requirementLabel(requirement),
      }));
  const direct = new Set(routed(RequirementRoute.Direct).map(({ id }) => id));
  return (
    <>
      <ul aria-label="PRD 요구사항" className="flex flex-col">
        {requirements.requirements.map((requirement) => {
          const checked = direct.has(requirement.id);
          return (
            <PickerOption
              key={requirement.id}
              label={requirementLabel(requirement)}
              checked={checked}
              onToggle={() =>
                checked
                  ? unlink(frameId, requirement.id)
                  : link(frameId, requirement.id)
              }
            />
          );
        })}
      </ul>
      <LinkedElsewhere
        title="요소로 이미 연결됨"
        labels={routed(RequirementRoute.Element)}
      />
      <LinkedElsewhere
        title="흐름을 거쳐 연결됨"
        labels={routed(RequirementRoute.Flow)}
      />
      <LinkedElsewhere
        title="다른 문서에서 연결됨"
        labels={routed(RequirementRoute.Incoming)}
      />
    </>
  );
}

export interface RequirementPickerProps {
  frameId: string;
  screenName: string;
  linked: readonly CardRequirement[];
  linkedFeatures: readonly CardFeature[];
}

/**
 * `＋ 기능 연결`(SB-6): 이 화면과 이을 PRD 요구사항 · 기능 명세를 고른다. 요소 · 흐름 · 다른 문서를 거쳐 이미
 * 이어진 것은 따로 보이고, PRD 요구사항이나 기능 명세가 없으면 안내한다
 */
export function RequirementPicker({
  frameId,
  screenName,
  linked,
  linkedFeatures,
}: RequirementPickerProps) {
  return (
    <Popover
      role="dialog"
      label={`${screenName} 기능 연결`}
      className="max-h-96 w-72 overflow-y-auto p-3"
      trigger={(trigger) => (
        <Button
          variant="secondary"
          size="sm"
          leadingIcon={<Plus aria-hidden />}
          {...trigger}
        >
          기능 연결
        </Button>
      )}
    >
      <div className="flex flex-col gap-3">
        <PickerSection title="PRD 요구사항">
          <RequirementGroups frameId={frameId} linked={linked} />
        </PickerSection>
        <PickerSection title="기능 명세">
          <FeatureSpecGroups frameId={frameId} linked={linkedFeatures} />
        </PickerSection>
      </div>
    </Popover>
  );
}
