import {
  type ArchitectureNodeView,
  updateArchitectureNode,
} from '@polaris/doc-model';
import { ArchitectureNodeKind } from '@polaris/schema';
import { NODE_KIND_ICON } from '@/editors/architecture/components/node-kind-icon';
import { RepoChip } from '@/editors/architecture/components/RepoChip';
import { useArchitectureEditor } from '@/editors/architecture/hooks/architecture-context';
import { editMessage } from '@/editors/architecture/lib/edit-message';
import { NODE_KIND_LABEL } from '@/editors/architecture/lib/node-kinds';
import {
  CANVAS_DRAG_HANDLE_CLASS,
  CanvasDropZone,
  CanvasHandle,
  CanvasHandleSide,
  CanvasInlineInput,
  LinkPickButton,
} from '@/editors/canvas';
import { cx } from '@/ui';

const SIDE_LABEL: Readonly<Record<CanvasHandleSide, string>> = {
  [CanvasHandleSide.Top]: '위',
  [CanvasHandleSide.Right]: '오른쪽',
  [CanvasHandleSide.Bottom]: '아래',
  [CanvasHandleSide.Left]: '왼쪽',
};
const SIDES = Object.values(CanvasHandleSide);
/** 노드 전체를 덮는 놓는 자리. 화살표는 두 노드 id만 남기므로 끝으로 읽지 않는다 */
const DROP_HANDLE = 'drop';

const { service } = ArchitectureNodeKind.enum;

/** 서비스는 네모, 그 밖은 알약(D14) */
const shapeClass = (kind: ArchitectureNodeKind) =>
  kind === service ? 'rounded-control' : 'rounded-full';

/** 종류 아이콘(서비스는 모양으로 구분된다) · 이름. 더블클릭하면 그 자리에서 이름을 고친다 */
function NodeName({ node }: { node: ArchitectureNodeView }) {
  const { doc, undoOrigin, renamingId, rename } = useArchitectureEditor();
  const { id, kind, name } = node;
  const Icon = NODE_KIND_ICON[kind];
  if (renamingId === id) {
    return (
      <CanvasInlineInput
        label="노드 이름"
        value={name}
        commit={(text) =>
          editMessage(
            updateArchitectureNode(doc, id, { name: text }, undoOrigin),
            text,
          )
        }
        onDone={() => rename(null)}
      />
    );
  }
  return (
    <>
      {kind !== service && (
        <Icon aria-hidden className="size-3.5 shrink-0 text-icon" />
      )}
      <span className="max-w-60 truncate">{name}</span>
    </>
  );
}

/** 구성도 노드 하나(D14): 이름 + 레포 칩 + 네 변 연결점. 지워졌으면 아무것도 그리지 않는다 */
export function ArchitectureNodeCard({ nodeId }: { nodeId: string }) {
  const { nodes, rename, linking } = useArchitectureEditor();
  const node = nodes.get(nodeId);
  if (!node) {
    return null;
  }
  const { id, kind, name, repoAlias } = node;
  return (
    <div
      role="group"
      aria-label={`${name} ${NODE_KIND_LABEL[kind]}`}
      onDoubleClick={() => rename(id)}
      className={cx(
        CANVAS_DRAG_HANDLE_CLASS,
        shapeClass(kind),
        'architecture-node relative flex h-11 min-w-37.5 items-center justify-center gap-1.5 border-[1.5px] border-border-strong bg-surface px-4 text-body-sm font-medium text-text',
      )}
    >
      <NodeName node={node} />
      {repoAlias !== null && <RepoChip alias={repoAlias} />}
      <CanvasDropZone id={DROP_HANDLE} />
      {SIDES.map((side) => (
        <CanvasHandle
          key={side}
          id={side}
          side={side}
          label={`${name} ${SIDE_LABEL[side]} 연결점`}
        />
      ))}
      {linking && (
        <LinkPickButton
          linking={linking}
          targetId={id}
          name={name}
          className={shapeClass(kind)}
        />
      )}
    </div>
  );
}
