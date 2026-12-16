import {
  descriptionsOfFrame,
  descriptionsOfNode,
  isScreenNode,
  type ScreenDescriptionView,
  type ScreenNodeView,
} from '@polaris/doc-model';
import { Link2, PenLine } from 'lucide-react';
import { useState } from 'react';
import { useDescriptionsContext } from '@/editors/design-canvas/descriptions';
import { DescriptionForm } from '@/editors/design-canvas/panel/components/DescriptionForm';
import { DescriptionLinkEditor } from '@/editors/design-canvas/panel/linked-spec/components/DescriptionLinkEditor';
import {
  SpecActions,
  SpecEmpty,
  SpecGroup,
} from '@/editors/design-canvas/panel/linked-spec/components/SpecGroup';
import { useLinkedSpecContext } from '@/editors/design-canvas/panel/linked-spec/hooks/linked-spec-context';
import { useSpecWriter } from '@/editors/design-canvas/panel/linked-spec/hooks/use-spec-writer';
import {
  descriptionLabel,
  topFrameOf,
} from '@/editors/design-canvas/panel/linked-spec/lib/spec-targets';
import { useDescriptionWriter } from '@/editors/design-canvas/panel/hooks/use-description-writer';
import { useScreenPanel } from '@/editors/design-canvas/panel/hooks/screen-panel-context';
import { Button, Menu, MenuItem } from '@/ui';

/** 설명 한 줄: 이름 · `요소 보기` · `설명 · 연결 편집` */
function DescriptionLinkItem({
  description,
}: {
  description: ScreenDescriptionView;
}) {
  const { show } = useDescriptionsContext();
  const { reveal } = useLinkedSpecContext();
  const [editing, setEditing] = useState(false);
  const label = descriptionLabel(description);
  return (
    <li aria-label={label} className="flex flex-col gap-1">
      <p className="truncate text-body-sm text-text">{label}</p>
      <div className="flex flex-wrap gap-1">
        <Button
          variant="ghost"
          size="sm"
          onClick={() =>
            description.number === null
              ? reveal(description.target)
              : show(description)
          }
        >
          요소 보기
        </Button>
        <Button variant="ghost" size="sm" onClick={() => setEditing(!editing)}>
          설명 · 연결 편집
        </Button>
      </div>
      {editing && (
        <DescriptionLinkEditor
          description={description}
          onClose={() => setEditing(false)}
        />
      )}
    </li>
  );
}

/** `기존 설명 연결`(SP-4): 같은 화면의 화면 디스크립션을 이 요소에 잇는다. 이미 요소에 이어진 설명은 꺼져 있다 */
function ExistingDescriptionMenu({ node }: { node: ScreenNodeView }) {
  const { nodes } = useScreenPanel();
  const { descriptions } = useDescriptionsContext();
  const writer = useSpecWriter();
  const frame = topFrameOf(
    new Map(nodes.map((each) => [each.id, each])),
    node.id,
  );
  const candidates = (
    frame === null
      ? descriptions.filter((description) => description.frame === null)
      : descriptionsOfFrame(descriptions, frame)
  ).filter((description) => description.target !== node.id);
  return (
    <Menu
      label="기존 설명 연결"
      trigger={(props) => (
        <Button variant="ghost" size="sm" leadingIcon={<Link2 />} {...props}>
          기존 설명 연결
        </Button>
      )}
    >
      {candidates.length === 0 && (
        <MenuItem disabled onSelect={() => undefined}>
          연결할 설명이 없습니다
        </MenuItem>
      )}
      {candidates.map((description) => (
        <MenuItem
          key={description.id}
          disabled={description.number !== null}
          onSelect={() => writer.connectDescription(description.id, node.id)}
        >
          {descriptionLabel(description)}
          {description.number !== null && ' · 이미 연결됨'}
        </MenuItem>
      ))}
    </Menu>
  );
}

/**
 * 요소 설명(SP-1 · SP-4): 이 요소(화면이면 화면 안 모든) 설명 목록 → `요소 보기` · `설명 · 연결 편집`,
 * 아래 `설명 작성` · `기존 설명 연결`(요소만)
 */
export function DescriptionLinks({ node }: { node: ScreenNodeView }) {
  const { descriptions } = useDescriptionsContext();
  const writer = useDescriptionWriter();
  const [writing, setWriting] = useState(false);
  const screen = isScreenNode(node);
  const items = screen
    ? descriptionsOfFrame(descriptions, node.id)
    : descriptionsOfNode(descriptions, node.id);
  return (
    <SpecGroup title="요소 설명" count={String(items.length)}>
      {items.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {items.map((description) => (
            <DescriptionLinkItem
              key={description.id}
              description={description}
            />
          ))}
        </ul>
      ) : (
        <SpecEmpty>연결된 설명이 없습니다.</SpecEmpty>
      )}
      {writing && (
        <DescriptionForm
          submitLabel="작성"
          autoFocus
          onSubmit={(text) => {
            writer.add(node.id, text);
            setWriting(false);
          }}
          onCancel={() => setWriting(false)}
        />
      )}
      <SpecActions>
        <Button
          variant="ghost"
          size="sm"
          leadingIcon={<PenLine />}
          onClick={() => setWriting(true)}
        >
          설명 작성
        </Button>
        {!screen && <ExistingDescriptionMenu node={node} />}
      </SpecActions>
    </SpecGroup>
  );
}
