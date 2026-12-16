import type {
  FeatureSpecView,
  ScreenNodeView,
  ScreenSpecView,
} from '@polaris/doc-model';
import type { FeatureSpecFields } from '@polaris/schema';
import { CornerUpLeft } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { AcceptanceList } from '@/editors/design-canvas/panel/linked-spec/components/AcceptanceList';
import { FeatureTargets } from '@/editors/design-canvas/panel/linked-spec/components/FeatureTargets';
import {
  SpecFacts,
  SpecInputs,
} from '@/editors/design-canvas/panel/linked-spec/components/SpecFields';
import {
  SpecEmpty,
  SpecGroup,
} from '@/editors/design-canvas/panel/linked-spec/components/SpecGroup';
import { useSpecWriter } from '@/editors/design-canvas/panel/linked-spec/hooks/use-spec-writer';
import {
  FEATURE_CORE_FIELDS,
  FEATURE_CORE_LABEL,
  FEATURE_DETAIL_FIELDS,
  FEATURE_INTENT_FIELDS,
  FEATURE_INTENT_LABEL,
} from '@/editors/design-canvas/panel/linked-spec/lib/spec-labels';
import { Button } from '@/ui';

interface EditableProps<K extends keyof FeatureSpecFields> {
  feature: FeatureSpecView;
  title: string;
  editLabel: string;
  fields: readonly K[];
  editFields: readonly K[];
  labels: Readonly<Record<K, string>>;
  initialEditing?: boolean;
}

/** 읽기 ↔ 편집을 오가는 기능 명세 칸 묶음(`기능 편집` · `기획 의도 편집`). 편집은 칸마다 바로 쓴다 */
function EditableFields<K extends keyof FeatureSpecFields>({
  feature,
  title,
  editLabel,
  fields,
  editFields,
  labels,
  initialEditing = false,
}: EditableProps<K>) {
  const writer = useSpecWriter();
  const [editing, setEditing] = useState(initialEditing);
  return (
    <SpecGroup title={title}>
      {editing ? (
        <SpecInputs
          fields={editFields}
          labels={labels}
          values={feature}
          autoFocusFirst={initialEditing}
          onChange={(field, value) =>
            writer.updateFeature(feature.id, { [field]: value })
          }
        />
      ) : (
        <SpecFacts fields={fields} labels={labels} values={feature} />
      )}
      <Button
        variant="ghost"
        size="sm"
        className="self-start"
        onClick={() => setEditing(!editing)}
      >
        {editing ? '편집 끝' : editLabel}
      </Button>
    </SpecGroup>
  );
}

function Placeholder({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <SpecGroup title={title}>
      <SpecEmpty>{children}</SpecEmpty>
    </SpecGroup>
  );
}

export interface FeatureDetailProps {
  feature: FeatureSpecView;
  node: ScreenNodeView;
  spec: ScreenSpecView;
  /** 막 만든 기능이면 바로 `기능 편집` */
  fresh: boolean;
  /** `이전 위치`: 접고 목록의 그 기능으로 돌아간다 */
  onBack: () => void;
}

/**
 * 펼친 기능 명세(SP+2): `이전 위치` → 실행 조건 · 트리거 · 동작 · 결과 · 예외 · 설명(`기능 편집`) →
 * 기획 의도(`기획 의도 편집`) → 인수 기준 N개 → 적용 정책(W08) → 연결된 화면 · 요소 · 설명
 */
export function FeatureDetail({
  feature,
  node,
  spec,
  fresh,
  onBack,
}: FeatureDetailProps) {
  return (
    <div className="flex flex-col gap-3 rounded-control border border-border-subtle p-2">
      <Button
        variant="ghost"
        size="sm"
        leadingIcon={<CornerUpLeft />}
        className="self-start"
        onClick={onBack}
      >
        이전 위치
      </Button>
      <EditableFields
        feature={feature}
        title="기능 명세"
        editLabel="기능 편집"
        fields={FEATURE_DETAIL_FIELDS}
        editFields={FEATURE_CORE_FIELDS}
        labels={FEATURE_CORE_LABEL}
        initialEditing={fresh}
      />
      <EditableFields
        feature={feature}
        title="기획 의도"
        editLabel="기획 의도 편집"
        fields={FEATURE_INTENT_FIELDS}
        editFields={FEATURE_INTENT_FIELDS}
        labels={FEATURE_INTENT_LABEL}
      />
      <AcceptanceList feature={feature} />
      <Placeholder title="적용 정책">적용된 공통 정책이 없습니다.</Placeholder>
      <FeatureTargets feature={feature} node={node} spec={spec} />
    </div>
  );
}
