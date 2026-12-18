import { Plus } from 'lucide-react';
import { useStoryboardContext } from '@/editors/storyboard/hooks/storyboard-context';
import {
  type CardRequirement,
  RequirementRoute,
} from '@/editors/storyboard/lib/storyboard-cards';
import {
  requirementLabel,
  type StoryboardRequirement,
} from '@/editors/storyboard/lib/storyboard-types';
import { Button, Popover } from '@/ui';

const GROUP_TITLE = 'text-caption font-medium text-text-secondary';

interface RequirementOptionProps {
  requirement: StoryboardRequirement;
  /** 화면에 바로 단 연결이 있는지 */
  linked: boolean;
  frameId: string;
}

/** 요구사항 하나: 체크하면 화면에 연결을 달고, 풀면 그 연결을 지운다 */
function RequirementOption({
  requirement,
  linked,
  frameId,
}: RequirementOptionProps) {
  const { link, unlink } = useStoryboardContext();
  return (
    <li>
      <label className="flex cursor-pointer items-center gap-2 rounded-control px-2 py-1.5 text-body-sm text-text hover:bg-surface-hover">
        <input
          type="checkbox"
          className="accent-accent"
          checked={linked}
          onChange={() =>
            linked
              ? unlink(frameId, requirement.id)
              : link(frameId, requirement.id)
          }
        />
        {requirementLabel(requirement)}
      </label>
    </li>
  );
}

interface RequirementGroupsProps {
  frameId: string;
  linked: readonly CardRequirement[];
}

/** 요소 · 흐름 · 다른 문서를 거쳐 이미 이어진 요구사항 묶음(체크 없이 보이기만) */
function IndirectGroup({
  title,
  items,
}: {
  title: string;
  items: readonly CardRequirement[];
}) {
  if (items.length === 0) {
    return null;
  }
  return (
    <div className="flex flex-col gap-1">
      <p className={GROUP_TITLE}>{title}</p>
      <ul aria-label={title} className="flex flex-col">
        {items.map(({ requirement }) => (
          <li
            key={requirement.id}
            className="px-2 py-1 text-body-sm text-text-secondary"
          >
            {requirementLabel(requirement)}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** PRD 요구사항 목록과 요소 · 흐름 · 다른 문서를 거쳐 이미 이어진 것(따로, SB-6) */
function RequirementGroups({ frameId, linked }: RequirementGroupsProps) {
  const { requirements } = useStoryboardContext();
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
    linked.filter((item) => item.route === route);
  const direct = new Set(
    routed(RequirementRoute.Direct).map((item) => item.requirement.id),
  );
  return (
    <>
      <ul aria-label="PRD 요구사항" className="flex flex-col">
        {requirements.requirements.map((requirement) => (
          <RequirementOption
            key={requirement.id}
            requirement={requirement}
            linked={direct.has(requirement.id)}
            frameId={frameId}
          />
        ))}
      </ul>
      <IndirectGroup
        title="요소로 이미 연결됨"
        items={routed(RequirementRoute.Element)}
      />
      <IndirectGroup
        title="흐름을 거쳐 연결됨"
        items={routed(RequirementRoute.Flow)}
      />
      <IndirectGroup
        title="다른 문서에서 연결됨"
        items={routed(RequirementRoute.Incoming)}
      />
    </>
  );
}

export interface RequirementPickerProps {
  frameId: string;
  screenName: string;
  linked: readonly CardRequirement[];
}

/**
 * `＋ 기능 연결`(SB-6): 이 화면과 이을 PRD 요구사항을 고른다. 요소 · 흐름 · 다른 문서를 거쳐 이미 이어진 것은 따로 보이고,
 * PRD에 요구사항이 없으면 안내한다. 기능 명세는 자리만
 */
export function RequirementPicker({
  frameId,
  screenName,
  linked,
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
        <div className="flex flex-col gap-1">
          <p className={GROUP_TITLE}>PRD 요구사항</p>
          <RequirementGroups frameId={frameId} linked={linked} />
        </div>
        <div className="flex flex-col gap-1">
          <p className={GROUP_TITLE}>기능 명세</p>
          <p className="text-body-sm text-text-tertiary">
            기능 명세 연결은 아직 준비 중입니다.
          </p>
        </div>
      </div>
    </Popover>
  );
}
