import {
  deleteFixedItem,
  erdColumnName,
  type ErdRelationView,
  updateErdRelation,
} from '@polaris/doc-model';
import {
  ERD_CARDINALITY_LABEL,
  ErdCardinality,
  ErdOnDelete,
} from '@polaris/schema';
import { ArrowUpDown, Trash2 } from 'lucide-react';
import { PANEL_SECTION } from '@/editors/canvas';
import { useErdEditor } from '@/editors/erd/hooks/erd-editor-context';
import type { ErdModel } from '@/editors/erd/lib/erd-model';
import { RightPanel } from '@/shared/right-panel';
import { Button, Select } from '@/ui';

const UNSET = 'unset';
type OnDeleteChoice = ErdOnDelete | typeof UNSET;

const ON_DELETE_LABEL: Readonly<Record<OnDeleteChoice, string>> = {
  unset: '정하지 않음',
  cascade: 'CASCADE',
  restrict: 'RESTRICT',
  set_null: 'SET NULL',
  set_default: 'SET DEFAULT',
  no_action: 'NO ACTION',
};
const ON_DELETE_OPTIONS = ([UNSET, ...ErdOnDelete.options] as const).map(
  (value) => ({ value, label: ON_DELETE_LABEL[value] }),
);
const CARDINALITY_OPTIONS = ErdCardinality.options.map((value) => ({
  value,
  label: ERD_CARDINALITY_LABEL[value],
}));

/** 두 끝의 이름. 1:N만 어느 쪽이 1인지가 뜻을 갖는다 */
const END_TITLES: Readonly<Record<ErdCardinality, readonly [string, string]>> =
  {
    one_to_one: ['참조되는 컬럼', '외래키 컬럼'],
    one_to_many: ['1 쪽', 'N 쪽 (외래키)'],
    many_to_many: ['한쪽', '다른 쪽'],
  };

function columnName(model: ErdModel, columnId: string): string {
  const card = model.cards.get(model.tableOf.get(columnId) ?? '');
  const column = card?.columns.find(({ id }) => id === columnId);
  return card && column ? erdColumnName(card.name, column.name) : '';
}

function RelationEndsList({ relation }: { relation: ErdRelationView }) {
  const { doc, undoOrigin, model } = useErdEditor();
  const [fromTitle, toTitle] = END_TITLES[relation.cardinality];
  const ends = [
    { title: fromTitle, id: relation.from },
    { title: toTitle, id: relation.to },
  ];
  return (
    <section className={PANEL_SECTION}>
      <dl className="flex flex-col gap-2">
        {ends.map(({ title, id }) => (
          <div key={id} className="flex flex-col gap-1">
            <dt className="text-body-sm font-medium text-text">{title}</dt>
            <dd className="truncate rounded-control bg-surface-muted px-3 py-1.5 text-body-sm">
              {columnName(model, id)}
            </dd>
          </div>
        ))}
      </dl>
      <Button
        variant="secondary"
        size="sm"
        leadingIcon={<ArrowUpDown aria-hidden />}
        className="self-start"
        onClick={() =>
          updateErdRelation(
            doc,
            relation.id,
            { from: relation.to, to: relation.from },
            undoOrigin,
          )
        }
      >
        방향 바꾸기
      </Button>
    </section>
  );
}

export interface RelationPanelProps {
  relation: ErdRelationView;
  onClose: () => void;
}

/** 고른 관계선의 속성 패널: 관계 · 삭제될 때 · 두 끝 */
export function RelationPanel({ relation, onClose }: RelationPanelProps) {
  const { doc, undoOrigin } = useErdEditor();
  const update = (patch: Parameters<typeof updateErdRelation>[2]) =>
    updateErdRelation(doc, relation.id, patch, undoOrigin);
  return (
    <RightPanel title="관계선 속성" onClose={onClose}>
      <section className={PANEL_SECTION}>
        <Select
          label="관계"
          options={CARDINALITY_OPTIONS}
          value={relation.cardinality}
          onChange={(cardinality) => update({ cardinality })}
        />
        <Select<OnDeleteChoice>
          label="삭제될 때 (on_delete)"
          options={ON_DELETE_OPTIONS}
          value={relation.onDelete ?? UNSET}
          onChange={(choice) =>
            update({ onDelete: choice === UNSET ? null : choice })
          }
        />
      </section>
      <RelationEndsList relation={relation} />
      <section className={PANEL_SECTION}>
        <Button
          variant="danger"
          leadingIcon={<Trash2 aria-hidden />}
          className="self-start"
          onClick={() => deleteFixedItem(doc, relation.id, undoOrigin)}
        >
          관계 삭제
        </Button>
        <p className="text-caption text-text-tertiary">
          Delete 키와 같습니다. 두 컬럼은 그대로 남습니다.
        </p>
      </section>
    </RightPanel>
  );
}
