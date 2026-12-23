import {
  type ArchitectureNodeView,
  deleteFixedItem,
  updateArchitectureNode,
} from '@polaris/doc-model';
import { ArchitectureNodeKind } from '@polaris/schema';
import { Trash2 } from 'lucide-react';
import { useArchitectureEditor } from '@/editors/architecture/hooks/architecture-context';
import { editMessage } from '@/editors/architecture/lib/edit-message';
import { NODE_KIND_LABEL } from '@/editors/architecture/lib/node-kinds';
import { PANEL_SECTION } from '@/editors/canvas';
import { DraftField, DraftTextArea } from '@/shared/draft';
import { RightPanel } from '@/shared/right-panel';
import { asUndoStep } from '@/shared/undo';
import { Button, Select } from '@/ui';

const NO_REPO = '';
const NO_REPO_LABEL = '레포 없음';
const DUPLICATE_NOTE =
  '같은 이름의 노드가 있습니다. 위키링크는 먼저 만든 노드로 이어집니다.';

const KIND_OPTIONS = ArchitectureNodeKind.options.map((value) => ({
  value,
  label: NODE_KIND_LABEL[value],
}));

/** 연결된 레포와, 프로젝트에서 지웠어도 이 노드가 쓰는 별칭 */
function useRepoOptions(current: string | null) {
  const { repos } = useArchitectureEditor();
  const aliases = new Set(repos.map(({ alias }) => alias));
  if (current !== null) {
    aliases.add(current);
  }
  return [
    { value: NO_REPO, label: NO_REPO_LABEL },
    ...[...aliases].map((alias) => ({ value: alias, label: alias })),
  ];
}

export interface NodePanelProps {
  node: ArchitectureNodeView;
  onClose: () => void;
}

/** 고른 노드의 속성 패널: 이름 · 종류 · 레포 · 설명 */
export function NodePanel({ node, onClose }: NodePanelProps) {
  const { doc, undoOrigin, duplicates } = useArchitectureEditor();
  const repoOptions = useRepoOptions(node.repoAlias);
  const update = (patch: Parameters<typeof updateArchitectureNode>[2]) =>
    updateArchitectureNode(doc, node.id, patch, undoOrigin);
  const save = (field: 'name' | 'description') => (text: string) =>
    editMessage(update({ [field]: text }), text);
  return (
    <RightPanel title="노드 속성" onClose={onClose}>
      <section className={PANEL_SECTION}>
        <DraftField label="이름" value={node.name} commit={save('name')} />
        {duplicates.has(node.id) && (
          <p className="text-caption text-status-warning-fg">
            {DUPLICATE_NOTE}
          </p>
        )}
        <Select
          label="종류"
          options={KIND_OPTIONS}
          value={node.kind}
          onChange={(kind) => update({ kind })}
        />
        <Select
          label="레포"
          options={repoOptions}
          value={node.repoAlias ?? NO_REPO}
          onChange={(alias) =>
            update({ repoAlias: alias === NO_REPO ? null : alias })
          }
        />
        <DraftTextArea
          label="설명"
          value={node.description}
          commit={save('description')}
        />
      </section>
      <section className={PANEL_SECTION}>
        <Button
          variant="danger"
          leadingIcon={<Trash2 aria-hidden />}
          className="self-start"
          onClick={() =>
            asUndoStep(undoOrigin, () =>
              deleteFixedItem(doc, node.id, undoOrigin),
            )
          }
        >
          노드 삭제
        </Button>
        <p className="text-caption text-text-tertiary">
          이 노드에 붙은 화살표도 함께 지워집니다.
        </p>
      </section>
    </RightPanel>
  );
}
