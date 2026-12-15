import {
  deletePolicyRelation,
  type PolicyRelationEnd,
  type PolicyRelationView,
  renamePolicyRelation,
  selectPolicyRelations,
} from '@polaris/doc-model';
import type { PolicyRelationKind } from '@polaris/schema';
import { ExternalLink, Trash2 } from 'lucide-react';
import { useCallback } from 'react';
import type * as Y from 'yjs';
import { useCanvasFocus } from '@/editors/canvas';
import { usePolicyEditor } from '@/editors/policy/hooks/policy-editor-context';
import {
  RELATION_KIND_LABEL,
  relationEndLabel,
} from '@/editors/policy/relations/lib/relation-labels';
import { useDocSelector } from '@/shared/collab';
import { RightPanel } from '@/shared/right-panel';
import { Badge, Button, IconButton, Input } from '@/ui';

const SECTION_TITLE = 'text-body-sm font-medium text-text';

function EndRow({
  title,
  kind,
  end,
}: {
  title: string;
  kind: PolicyRelationKind;
  end: PolicyRelationEnd;
}) {
  const { doc } = usePolicyEditor();
  const select = useCallback(
    (current: Y.Doc) => relationEndLabel(current, kind, end),
    [kind, end],
  );
  const label = useDocSelector(doc, select);
  const focus = useCanvasFocus();
  return (
    <section className="flex flex-col gap-1.5">
      <h3 className={SECTION_TITLE}>{title}</h3>
      <div className="flex items-center gap-2 rounded-control bg-surface-muted py-1 pr-1 pl-3">
        <span className="min-w-0 flex-1 truncate text-body-sm">{label}</span>
        <IconButton
          variant="ghost"
          size="sm"
          label={`${title}으로 이동`}
          icon={<ExternalLink aria-hidden />}
          onClick={() => focus(end.table)}
        />
      </div>
    </section>
  );
}

function RelationBody({
  relation,
  focusName,
  onDeleted,
}: {
  relation: PolicyRelationView;
  focusName: boolean;
  onDeleted: () => void;
}) {
  const { doc, undoOrigin } = usePolicyEditor();
  const kind = RELATION_KIND_LABEL[relation.kind];
  return (
    <div className="flex flex-col gap-5 p-4">
      <Input
        label="관계 이름"
        value={relation.title}
        autoFocus={focusName}
        placeholder="예: 저장 후 취소"
        onChange={(event) =>
          renamePolicyRelation(doc, relation.id, event.target.value, undoOrigin)
        }
      />
      <section className="flex flex-col gap-1.5">
        <h3 className={SECTION_TITLE}>종류</h3>
        <div className="flex items-center gap-2">
          <Badge tone="info" dot>
            {kind.name}
          </Badge>
          <span className="text-body-sm text-text-secondary">
            {kind.detail}
          </span>
        </div>
      </section>
      <EndRow title="시작" kind={relation.kind} end={relation.from} />
      <EndRow title="도착" kind={relation.kind} end={relation.to} />
      <div className="flex flex-col gap-2 border-t border-border-subtle pt-4">
        <Button
          variant="danger"
          leadingIcon={<Trash2 aria-hidden />}
          className="self-start"
          onClick={() => {
            if (deletePolicyRelation(doc, relation.id, undoOrigin)) {
              onDeleted();
            }
          }}
        >
          연결 삭제
        </Button>
        <p className="text-caption text-text-tertiary">
          Delete 키와 같다. 연결된 두 표 · 행은 그대로 남는다.
        </p>
      </div>
    </div>
  );
}

export interface RelationPanelProps {
  /** 캔버스에서 고른 것. 관계선이 아니면 아무것도 그리지 않는다 */
  selectedId: string | null;
  /** 방금 만든 관계선이면 이름 칸에 바로 쓴다 */
  focusName: boolean;
  onClose: () => void;
}

/** 관계선 속성 패널(POL-9, C08). 캔버스를 덮지 않고 폭을 줄인다 */
export function RelationPanel({
  selectedId,
  focusName,
  onClose,
}: RelationPanelProps) {
  const { doc } = usePolicyEditor();
  const relations = useDocSelector(doc, selectPolicyRelations);
  const relation = relations.find((item) => item.id === selectedId);
  if (!relation) {
    return null;
  }
  return (
    <RightPanel title="관계선 속성" onClose={onClose}>
      <RelationBody
        key={relation.id}
        relation={relation}
        focusName={focusName}
        onDeleted={onClose}
      />
    </RightPanel>
  );
}
