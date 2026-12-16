import {
  descriptionsOfFrame,
  featureUseOf,
  type FeatureSpecView,
  type ScreenNodeView,
  type ScreenSpecView,
} from '@polaris/doc-model';
import { Link2 } from 'lucide-react';
import { useDescriptionsContext } from '@/editors/design-canvas/descriptions';
import { SpecGroup } from '@/editors/design-canvas/panel/linked-spec/components/SpecGroup';
import { useSpecWriter } from '@/editors/design-canvas/panel/linked-spec/hooks/use-spec-writer';
import {
  descriptionLabel,
  targetLabel,
  topFrameOf,
} from '@/editors/design-canvas/panel/linked-spec/lib/spec-targets';
import { useScreenPanel } from '@/editors/design-canvas/panel/hooks/screen-panel-context';
import { Button, Menu, MenuItem } from '@/ui';

export interface FeatureTargetsProps {
  feature: FeatureSpecView;
  node: ScreenNodeView;
  spec: ScreenSpecView;
}

/** 이 기능에 이을 수 있는 같은 화면의 설명(아직 잇지 않은 것) */
function useLinkableDescriptions(
  feature: FeatureSpecView,
  node: ScreenNodeView,
) {
  const { nodes } = useScreenPanel();
  const { descriptions } = useDescriptionsContext();
  const frame = topFrameOf(
    new Map(nodes.map((each) => [each.id, each])),
    node.id,
  );
  const inScreen =
    frame === null
      ? descriptions.filter((description) => description.target === node.id)
      : descriptionsOfFrame(descriptions, frame);
  return inScreen.filter(
    (description) => !feature.targets.includes(description.id),
  );
}

/** `설명 연결`: 같은 화면의 설명에 이 기능을 잇는다 */
function DescriptionLinkMenu({
  feature,
  node,
}: Omit<FeatureTargetsProps, 'spec'>) {
  const writer = useSpecWriter();
  const linkable = useLinkableDescriptions(feature, node);
  return (
    <Menu
      label="설명 연결"
      trigger={(props) => (
        <Button variant="ghost" size="sm" leadingIcon={<Link2 />} {...props}>
          설명 연결
        </Button>
      )}
    >
      {linkable.length === 0 && (
        <MenuItem disabled onSelect={() => undefined}>
          연결할 설명이 없습니다
        </MenuItem>
      )}
      {linkable.map((description) => (
        <MenuItem
          key={description.id}
          onSelect={() => writer.linkFeature(feature.id, description.id)}
        >
          {descriptionLabel(description)}
        </MenuItem>
      ))}
    </Menu>
  );
}

/** 연결된 화면 · 요소 · 설명(SP+2) · `설명 연결` · 이 대상에서 `연결 해제` */
export function FeatureTargets({ feature, node, spec }: FeatureTargetsProps) {
  const { nodes } = useScreenPanel();
  const { descriptions } = useDescriptionsContext();
  const writer = useSpecWriter();
  const byId = new Map(nodes.map((each) => [each.id, each]));
  const use = featureUseOf(spec, feature.id, node.id);
  return (
    <SpecGroup
      title="연결된 화면 · 요소 · 설명"
      count={String(feature.targets.length)}
    >
      <ul className="flex flex-col gap-0.5 text-body-sm text-text">
        {feature.targets.map((target) => (
          <li key={target} className="truncate">
            {targetLabel(target, byId, descriptions)}
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-1">
        <DescriptionLinkMenu feature={feature} node={node} />
        {use && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => writer.unlinkFeature(use.id)}
          >
            연결 해제
          </Button>
        )}
      </div>
    </SpecGroup>
  );
}
