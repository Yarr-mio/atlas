import type { AcceptanceView, FeatureSpecView } from '@polaris/doc-model';
import { ACCEPTANCE_FIELDS } from '@polaris/schema';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import {
  SpecFacts,
  SpecInputs,
} from '@/editors/design-canvas/panel/linked-spec/components/SpecFields';
import {
  SpecActions,
  SpecEmpty,
  SpecGroup,
} from '@/editors/design-canvas/panel/linked-spec/components/SpecGroup';
import { useSpecWriter } from '@/editors/design-canvas/panel/linked-spec/hooks/use-spec-writer';
import { ACCEPTANCE_LABEL } from '@/editors/design-canvas/panel/linked-spec/lib/spec-labels';
import { Button } from '@/ui';

interface CriterionProps {
  criterion: AcceptanceView;
  index: number;
  editing: boolean;
  onEdit: (editing: boolean) => void;
}

/** 인수 기준 한 개: 조건 · 행동 · 기대 결과. `기준 편집`으로 그 자리에서 고친다 */
function Criterion({ criterion, index, editing, onEdit }: CriterionProps) {
  const writer = useSpecWriter();
  const label = `인수 기준 ${index + 1}`;
  return (
    <li aria-label={label} className="flex flex-col gap-1">
      {editing ? (
        <SpecInputs
          fields={ACCEPTANCE_FIELDS}
          labels={ACCEPTANCE_LABEL}
          values={criterion}
          prefix={label}
          autoFocusFirst
          onChange={(field, value) =>
            writer.updateCriterion(criterion.id, { [field]: value })
          }
        />
      ) : (
        <SpecFacts
          fields={ACCEPTANCE_FIELDS}
          labels={ACCEPTANCE_LABEL}
          values={criterion}
        />
      )}
      <div className="flex gap-1">
        <Button variant="ghost" size="sm" onClick={() => onEdit(!editing)}>
          {editing ? '편집 끝' : '기준 편집'}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => writer.removeCriterion(criterion.id)}
        >
          기준 삭제
        </Button>
      </div>
    </li>
  );
}

/** 인수 기준 N개(SP-7) · `기준 추가` */
export function AcceptanceList({ feature }: { feature: FeatureSpecView }) {
  const writer = useSpecWriter();
  const [editing, setEditing] = useState<string | null>(null);
  return (
    <SpecGroup title="인수 기준" count={`${feature.criteria.length}개`}>
      {feature.criteria.length > 0 ? (
        <ol className="flex flex-col gap-2">
          {feature.criteria.map((criterion, index) => (
            <Criterion
              key={criterion.id}
              criterion={criterion}
              index={index}
              editing={editing === criterion.id}
              onEdit={(on) => setEditing(on ? criterion.id : null)}
            />
          ))}
        </ol>
      ) : (
        <SpecEmpty>인수 기준이 없습니다.</SpecEmpty>
      )}
      <SpecActions>
        <Button
          variant="ghost"
          size="sm"
          leadingIcon={<Plus />}
          onClick={() => setEditing(writer.addCriterion(feature.id))}
        >
          기준 추가
        </Button>
      </SpecActions>
    </SpecGroup>
  );
}
