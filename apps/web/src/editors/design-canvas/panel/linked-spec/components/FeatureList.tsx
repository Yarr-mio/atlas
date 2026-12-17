import {
  featuresOf,
  type FeatureSpecView,
  policiesOf,
  type PolicyUseView,
  reusableFeatures,
  type ScreenNodeView,
  type ScreenSpecView,
} from '@polaris/doc-model';
import { ChevronRight, Link2, Plus } from 'lucide-react';
import { useRef, useState } from 'react';
import { FeatureDetail } from '@/editors/design-canvas/panel/linked-spec/components/FeatureDetail';
import {
  SpecActions,
  SpecEmpty,
  SpecGroup,
} from '@/editors/design-canvas/panel/linked-spec/components/SpecGroup';
import { useSpecWriter } from '@/editors/design-canvas/panel/linked-spec/hooks/use-spec-writer';
import { UNNAMED_FEATURE } from '@/editors/design-canvas/panel/linked-spec/lib/spec-labels';
import { Button, cx, Menu, MenuItem } from '@/ui';

interface FeatureItemProps {
  feature: FeatureSpecView;
  node: ScreenNodeView;
  policies: readonly PolicyUseView[];
  expanded: boolean;
  fresh: boolean;
  onExpand: (expanded: boolean) => void;
}

/** 기능 한 줄. 이름을 누르면 그 자리에서 펼친다(SP+2) */
function FeatureItem({
  feature,
  node,
  policies,
  expanded,
  fresh,
  onExpand,
}: FeatureItemProps) {
  const nameRef = useRef<HTMLButtonElement>(null);
  const name = feature.name || UNNAMED_FEATURE;
  return (
    <li aria-label={`기능 ${name}`} className="flex flex-col gap-1">
      <button
        ref={nameRef}
        type="button"
        aria-expanded={expanded}
        className="flex items-center gap-1 rounded-control text-left text-body-sm font-medium text-text hover:text-text-accent"
        onClick={() => onExpand(!expanded)}
      >
        <ChevronRight
          aria-hidden
          className={cx(
            'size-3.5 shrink-0 text-icon transition-transform',
            expanded && 'rotate-90',
          )}
        />
        <span className="truncate">{name}</span>
      </button>
      {expanded && (
        <FeatureDetail
          feature={feature}
          node={node}
          policies={policies}
          fresh={fresh}
          onBack={() => {
            onExpand(false);
            nameRef.current?.scrollIntoView({ block: 'nearest' });
            nameRef.current?.focus();
          }}
        />
      )}
    </li>
  );
}

/** `기존 기능 연결`(SP-3): 다른 화면 · 요소에서 만든 기능 명세를 이 대상에도 잇는다 */
function ReuseFeatureMenu({
  node,
  spec,
}: {
  node: ScreenNodeView;
  spec: ScreenSpecView;
}) {
  const writer = useSpecWriter();
  const reusable = reusableFeatures(spec, node.id);
  return (
    <Menu
      label="기존 기능 연결"
      trigger={(props) => (
        <Button variant="ghost" size="sm" leadingIcon={<Link2 />} {...props}>
          기존 기능 연결
        </Button>
      )}
    >
      {reusable.length === 0 && (
        <MenuItem disabled onSelect={() => undefined}>
          연결할 기능이 없습니다
        </MenuItem>
      )}
      {reusable.map((feature) => (
        <MenuItem
          key={feature.id}
          onSelect={() => writer.linkFeature(feature.id, node.id)}
        >
          {feature.name || UNNAMED_FEATURE}
        </MenuItem>
      ))}
    </Menu>
  );
}

export interface FeatureListProps {
  node: ScreenNodeView;
  spec: ScreenSpecView;
}

/** 기능 명세(FSD) 목록 · `기능 추가` · `기존 기능 연결`(SP-1 · SP-3) */
export function FeatureList({ node, spec }: FeatureListProps) {
  const writer = useSpecWriter();
  const [expanded, setExpanded] = useState<string | null>(null);
  const [fresh, setFresh] = useState<string | null>(null);
  const features = featuresOf(spec, node.id);
  return (
    <SpecGroup title="기능 명세" count={String(features.length)}>
      {features.length > 0 ? (
        <ul className="flex flex-col gap-1">
          {features.map((feature) => (
            <FeatureItem
              key={feature.id}
              feature={feature}
              node={node}
              policies={policiesOf(spec, feature.id)}
              expanded={expanded === feature.id}
              fresh={fresh === feature.id}
              onExpand={(on) => setExpanded(on ? feature.id : null)}
            />
          ))}
        </ul>
      ) : (
        <SpecEmpty>기능 명세가 없습니다.</SpecEmpty>
      )}
      <SpecActions>
        <Button
          variant="ghost"
          size="sm"
          leadingIcon={<Plus />}
          onClick={() => {
            const id = writer.addFeature(node.id);
            setFresh(id);
            setExpanded(id);
          }}
        >
          기능 추가
        </Button>
        <ReuseFeatureMenu node={node} spec={spec} />
      </SpecActions>
    </SpecGroup>
  );
}
