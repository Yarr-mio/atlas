import type { ScreenDescriptionView } from '@polaris/doc-model';
import { ScreenNodeType } from '@polaris/schema';
import { ImageRegionField } from '@/editors/design-canvas/panel/linked-spec/components/ImageRegionField';
import { useSpecWriter } from '@/editors/design-canvas/panel/linked-spec/hooks/use-spec-writer';
import {
  elementsBeside,
  nodeLabel,
} from '@/editors/design-canvas/panel/linked-spec/lib/spec-targets';
import { useDescriptionWriter } from '@/editors/design-canvas/panel/hooks/use-description-writer';
import { useScreenPanel } from '@/editors/design-canvas/panel/hooks/screen-panel-context';
import { Button, Input, Select, TextArea } from '@/ui';

/** `설명 다시 연결`(SP-4): 같은 화면 안 다른 요소로 옮긴다. 화면 디스크립션은 핀이 없어 보이지 않는다 */
function ReconnectField({
  description,
}: {
  description: ScreenDescriptionView;
}) {
  const { nodes } = useScreenPanel();
  const writer = useSpecWriter();
  const current = nodes.find((node) => node.id === description.target);
  if (!current || description.number === null) {
    return null;
  }
  const options = [
    current,
    ...elementsBeside(nodes, current.id, current.id),
  ].map((node) => ({ value: node.id, label: nodeLabel(node) }));
  return (
    <Select
      label="설명 다시 연결"
      value={current.id}
      options={options}
      onChange={(element) =>
        element !== current.id &&
        writer.reconnectDescription(description.id, element)
      }
    />
  );
}

export interface DescriptionLinkEditorProps {
  description: ScreenDescriptionView;
  onClose: () => void;
}

/** `설명 · 연결 편집`: 제목 · 내용(실시간) · 다시 연결 · 이미지 영역(이미지 요소일 때) */
export function DescriptionLinkEditor({
  description,
  onClose,
}: DescriptionLinkEditorProps) {
  const { nodes } = useScreenPanel();
  const writer = useDescriptionWriter();
  const target = nodes.find((node) => node.id === description.target);
  return (
    <div className="flex flex-col gap-2 rounded-control border border-border-subtle p-2">
      <Input
        label="설명 제목"
        value={description.title}
        onChange={(event) =>
          writer.update(description.id, {
            title: event.target.value,
            body: description.body,
          })
        }
      />
      <TextArea
        label="설명 내용"
        value={description.body}
        onChange={(event) =>
          writer.update(description.id, {
            title: description.title,
            body: event.target.value,
          })
        }
      />
      <ReconnectField description={description} />
      {target?.type === ScreenNodeType.enum.image && (
        <ImageRegionField description={description} image={target} />
      )}
      <Button variant="ghost" size="sm" className="self-end" onClick={onClose}>
        편집 닫기
      </Button>
    </div>
  );
}
