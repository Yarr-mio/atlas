import { Monitor, Plus } from 'lucide-react';
import { CanvasHandle, CanvasHandleSide } from '@/editors/canvas';
import { connectorPath } from '@/editors/ia/lib/ia-connector';
import {
  IA_HANDLES,
  IA_NODE_HEIGHT,
  IA_NODE_WIDTH,
} from '@/editors/ia/lib/ia-config';
import { useIaEditor } from '@/editors/ia/hooks/ia-editor-context';
import { useIaScreenImport } from '@/editors/ia/hooks/use-ia-screen-import';
import { iaNodeClass } from '@/editors/ia/lib/ia-kinds';
import { cx } from '@/ui';

const EMPTY_HINT = '서비스의 메뉴와 화면 구조를 항목으로 추가하세요';
const EMPTY_TITLE = '이름 없음';
/** 캔버스가 더블클릭 이벤트를 막으므로 두 번째 클릭으로 안다 */
const DOUBLE_CLICK = 2;

function Connector({ id }: { id: string }) {
  const { nodeById, boxById } = useIaEditor();
  const node = nodeById.get(id);
  const own = boxById.get(id);
  const parent = node?.parent ? boxById.get(node.parent) : undefined;
  const parentNode = node?.parent ? nodeById.get(node.parent) : undefined;
  if (!own || !parent || !parentNode) {
    return null;
  }
  return (
    <svg
      aria-hidden
      className="pointer-events-none absolute top-0 left-0 overflow-visible"
      width={IA_NODE_WIDTH}
      height={IA_NODE_HEIGHT}
    >
      <path
        d={connectorPath(own, parent, parentNode.depth === 0)}
        className="fill-none stroke-border-strong"
      />
    </svg>
  );
}

const EMPTY_BUTTON =
  'nodrag nopan flex h-8 items-center justify-center gap-1 rounded-control border border-dashed border-border-accent px-3 text-body-sm font-medium whitespace-nowrap text-text-accent hover:bg-accent-subtle';

/** 빈 IA(C22): 최상위 아래 점선 `＋ 하위 항목` · `화면에서 가져오기`(IA-2, 화면 설계를 읽었을 때)와 안내 */
function EmptyStart({ id }: { id: string }) {
  const { doc, undoOrigin, screens, actions } = useIaEditor();
  const importScreens = useIaScreenImport(doc, undoOrigin, screens);
  return (
    <div className="absolute top-full left-1/2 mt-8 flex -translate-x-1/2 flex-col items-center gap-4">
      <span aria-hidden className="absolute -top-8 h-8 w-px bg-border-strong" />
      <div className="flex gap-2">
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            actions.addChild(id);
          }}
          className={EMPTY_BUTTON}
        >
          <Plus aria-hidden className="size-3.5" />
          하위 항목
        </button>
        {importScreens && (
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              importScreens();
            }}
            className={EMPTY_BUTTON}
          >
            <Monitor aria-hidden className="size-3.5" />
            화면에서 가져오기
          </button>
        )}
      </div>
      <p className="text-body-sm whitespace-nowrap text-text-secondary">
        {EMPTY_HINT}
      </p>
    </div>
  );
}

/** 계층도 항목(IA-3): 흰 상자 · 상위와 잇는 선 · 이동 연결 연결점. 더블클릭은 이름 고치기(IA-5) */
export function IaNode({ id }: { id: string }) {
  const { nodeById, empty, actions } = useIaEditor();
  const node = nodeById.get(id);
  if (!node) {
    return null;
  }
  return (
    <div
      role="group"
      aria-label={`${node.title} 항목`}
      onClick={(event) => {
        if (event.detail === DOUBLE_CLICK) {
          actions.focusName(id);
        }
      }}
      style={{ width: IA_NODE_WIDTH, height: IA_NODE_HEIGHT }}
      className={cx(
        'ia-node relative flex items-center rounded-card border px-3 text-body-sm font-medium',
        iaNodeClass(node.kind),
      )}
    >
      <Connector id={id} />
      <span className="truncate">{node.title || EMPTY_TITLE}</span>
      <CanvasHandle
        id={IA_HANDLES.left}
        side={CanvasHandleSide.Left}
        label={`${node.title} 왼쪽 연결점`}
      />
      <CanvasHandle
        id={IA_HANDLES.right}
        side={CanvasHandleSide.Right}
        label={`${node.title} 오른쪽 연결점`}
      />
      {empty && node.depth === 0 && <EmptyStart id={id} />}
    </div>
  );
}
