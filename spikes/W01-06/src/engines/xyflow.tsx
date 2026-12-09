import {
  ConnectionMode,
  Handle,
  type Edge,
  type Node,
  type NodeChangeset,
  type NodeProps,
  Position,
  ReactFlow,
  ReactFlowProvider,
  type Connection,
  useReactFlow,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { createContext, memo, useContext, useEffect, useMemo, useState } from 'react';
import type * as Y from 'yjs';
import { centerOf, type EngineHandle, type EngineProps } from '@/engine';
import { type Card, type Link, MAX_ZOOM, MIN_ZOOM } from '@/model';
import { addLink, moveCard, observeCards, observeLinks, readCard, readCards, readLinks, setRowText } from '@/ydoc';

type CardNode = Node<Card, 'card'>;

const DocContext = createContext<Y.Doc | null>(null);
const ROW_HANDLE_PREFIX = 'r';
const PAN_BUTTONS = [1, 2];

const toNode = (card: Card, selected = false): CardNode => ({
  id: card.id,
  type: 'card',
  position: { x: card.x, y: card.y },
  data: card,
  selected,
  dragHandle: '.card-header',
});

const toEdge = (link: Link): Edge => ({
  id: link.id,
  source: link.from.card,
  sourceHandle: `${ROW_HANDLE_PREFIX}${link.from.row}`,
  target: link.to.card,
  targetHandle: `${ROW_HANDLE_PREFIX}${link.to.row}`,
});

const rowOf = (handleId: string | null) => Number((handleId ?? '').slice(ROW_HANDLE_PREFIX.length));

const CardView = memo(function CardView({ id, data, selected }: NodeProps<CardNode>) {
  const doc = useContext(DocContext)!;
  return (
    <div className={`card${selected ? ' selected' : ''}`}>
      <div className="card-header">{data.title}</div>
      {data.rows.map((text, row) => (
        <div className="card-row" key={row}>
          <input
            className="nodrag"
            data-row={row}
            value={text}
            onChange={(e) => setRowText(doc, id, row, e.target.value)}
          />
          <Handle className="port" type="source" position={Position.Right} id={`${ROW_HANDLE_PREFIX}${row}`} />
        </div>
      ))}
    </div>
  );
});

const nodeTypes = { card: CardView };

function Canvas({ doc, onReady }: EngineProps) {
  const flow = useReactFlow<CardNode, Edge>();
  const [nodes, setNodes] = useState<CardNode[]>(() => readCards(doc).map((c) => toNode(c)));
  const [edges, setEdges] = useState<Edge[]>(() => readLinks(doc).map(toEdge));

  useEffect(
    () =>
      observeCards(doc, ({ ids, structural }) => {
        if (structural) {
          setNodes((prev) => {
            const selected = new Set(prev.filter((n) => n.selected).map((n) => n.id));
            return readCards(doc).map((c) => toNode(c, selected.has(c.id)));
          });
          return;
        }
        setNodes((prev) =>
          prev.map((n) => {
            const card = ids.has(n.id) ? readCard(doc, n.id) : null;
            return card ? { ...n, position: { x: card.x, y: card.y }, data: card } : n;
          }),
        );
      }),
    [doc],
  );
  useEffect(() => observeLinks(doc, () => setEdges(readLinks(doc).map(toEdge))), [doc]);

  useEffect(() => {
    const handle: EngineHandle = {
      setViewport: (v) => void flow.setViewport(v),
      getViewport: () => flow.getViewport(),
      fitAll: () => void flow.fitView({ minZoom: MIN_ZOOM }),
      getSelection: () => flow.getNodes().filter((n) => n.selected).map((n) => n.id),
      cardElement: (id) => document.querySelector(`.react-flow__node[data-id="${id}"]`),
      rowPort: (id, row) =>
        centerOf(
          document.querySelector(
            `.react-flow__node[data-id="${id}"] .react-flow__handle[data-handleid="${ROW_HANDLE_PREFIX}${row}"]`,
          ),
        ),
      rowInput: (id, row) => document.querySelector(`.react-flow__node[data-id="${id}"] input[data-row="${row}"]`),
      beginConnect: () => undefined,
    };
    onReady(handle);
  }, [flow, onReady]);

  const handlers = useMemo(
    () => ({
      onNodesChange: (changes: NodeChangeset<CardNode>) => {
        for (const change of changes.getByType('position')) {
          if (change.position) moveCard(doc, change.id, change.position.x, change.position.y);
        }
        const rest = changes.toArray().filter((c) => c.type !== 'position');
        if (rest.length) setNodes((prev) => changes.applyTo(prev));
      },
      onConnect: (c: Connection) =>
        void addLink(doc, { card: c.source, row: rowOf(c.sourceHandle) }, { card: c.target, row: rowOf(c.targetHandle) }),
    }),
    [doc],
  );

  return (
    <ReactFlow
      nodes={nodes}
      edges={edges}
      nodeTypes={nodeTypes}
      onNodesChange={handlers.onNodesChange}
      onConnect={handlers.onConnect}
      connectionMode={ConnectionMode.Loose}
      minZoom={MIN_ZOOM}
      maxZoom={MAX_ZOOM}
      onlyRenderVisibleElements
      selectionOnDrag
      panOnDrag={PAN_BUTTONS}
      panOnScroll
      defaultViewport={{ x: 0, y: 0, zoom: 1 }}
    />
  );
}

export default function XyflowEngine(props: EngineProps) {
  return (
    <DocContext.Provider value={props.doc}>
      <div style={{ position: 'fixed', inset: 0 }}>
        <ReactFlowProvider>
          <Canvas {...props} />
        </ReactFlowProvider>
      </div>
    </DocContext.Provider>
  );
}
