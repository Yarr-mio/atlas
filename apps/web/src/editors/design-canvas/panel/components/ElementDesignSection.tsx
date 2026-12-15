import type { ScreenNodeView } from '@polaris/doc-model';
import {
  DesignSection,
  DesignShapeFields,
  DesignTextFields,
} from '@/editors/canvas';
import { SizeFields } from '@/editors/design-canvas/panel/components/SizeFields';
import { useScreenWriter } from '@/editors/design-canvas/panel/hooks/use-screen-writer';
import {
  hasImageCategory,
  hasTextFields,
  SHAPE_FIELDS,
} from '@/editors/design-canvas/panel/lib/panel-fields';
import { Input } from '@/ui';

/** 디자인 속성(CV-30 · CV-14): 이름 · 크기 + 그 종류에 맞는 텍스트 · 모양 칸 · 이미지 분류 */
export function ElementDesignSection({ node }: { node: ScreenNodeView }) {
  const write = useScreenWriter(node.id);
  const shapeFields = SHAPE_FIELDS[node.type];
  return (
    <DesignSection hint="이름 · 크기 · 모양" open>
      <div className="flex flex-col gap-3">
        <Input
          label="이름"
          value={node.name}
          onChange={(event) => write.patch({ name: event.target.value })}
        />
        <SizeFields node={node} />
      </div>
      {hasTextFields(node.type) && (
        <DesignTextFields design={node.design} write={write.design} />
      )}
      {shapeFields.size > 0 && (
        <DesignShapeFields
          design={node.design}
          write={write.design}
          fields={shapeFields}
        />
      )}
      {hasImageCategory(node.type) && (
        <Input
          label="이미지 분류"
          placeholder="예: 사진"
          value={node.design.imageCategory ?? ''}
          onChange={(event) =>
            write.patch({ imageCategory: event.target.value || null })
          }
        />
      )}
    </DesignSection>
  );
}
