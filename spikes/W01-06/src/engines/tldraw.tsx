import { useEffect, useState } from 'react';
import {
  type Editor,
  HTMLContainer,
  Rectangle2d,
  ShapeUtil,
  T,
  type TLArrowBinding,
  type TLEventInfo,
  type TLShape,
  type TLShapeId,
  type TLShapePartial,
  Tldraw,
  createShapeId,
  toRichText,
  useEditor,
} from 'tldraw';
import 'tldraw/tldraw.css';
import type * as Y from 'yjs';
import { centerOf, type EngineHandle, type EngineProps } from '@/engine';
import {
  CARD_WIDTH,
  type Card,
  cardHeight,
  type Link,
  MAX_ZOOM,
  MIN_ZOOM,
  PORT_WIDTH,
  rowAtOffsetY,
  rowCenterY,
} from '@/model';
import {
  addLink,
  LOCAL_ORIGIN,
  moveCard,
  observeCards,
  readCard,
  readCards,
  readLinks,
  setRowText,
} from '@/ydoc';

const CARD_TYPE = 'card';
const SHAPE_PREFIX = 'shape:';
const ARROW_PREFIX = 'link-';
const ZOOM_STEPS = [MIN_ZOOM, 0.05, 0.1, 0.25, 0.5, 1, 2, MAX_ZOOM];
const PORT_ANCHOR_X = 1 - PORT_WIDTH / 2 / CARD_WIDTH;

declare module 'tldraw' {
  export interface TLGlobalShapePropsMap {
    [CARD_TYPE]: { w: number; h: number; title: string; rows: string[] };
  }
}

type CardShape = TLShape<typeof CARD_TYPE>;

const cardShapeId = (cardId: string) => createShapeId(cardId);
const cardIdOf = (shapeId: string) => shapeId.slice(SHAPE_PREFIX.length);

function CardBody({ shape }: { shape: CardShape }) {
  const editor = useEditor();
  return (
    <HTMLContainer className="card" style={{ pointerEvents: 'all', width: shape.props.w, height: shape.props.h }}>
      <div className="card-header">{shape.props.title}</div>
      {shape.props.rows.map((text, row) => (
        <div className="card-row" key={row}>
          <input
            data-row={row}
            value={text}
            onPointerDown={(e) => e.stopPropagation()}
            onChange={(e) => {
              const rows = shape.props.rows.map((r, i) => (i === row ? e.target.value : r));
              editor.updateShape({ id: shape.id, type: CARD_TYPE, props: { rows } });
            }}
          />
          <span className="port" />
        </div>
      ))}
    </HTMLContainer>
  );
}

class CardShapeUtil extends ShapeUtil<CardShape> {
  static override type = CARD_TYPE;
  static override props = { w: T.number, h: T.number, title: T.string, rows: T.arrayOf(T.string) };

  getDefaultProps(): CardShape['props'] {
    return { w: CARD_WIDTH, h: cardHeight(0), title: '', rows: [] };
  }

  override canResize() {
    return false;
  }

  getGeometry(shape: CardShape) {
    return new Rectangle2d({ width: shape.props.w, height: shape.props.h, isFilled: true });
  }

  component(shape: CardShape) {
    return <CardBody shape={shape} />;
  }

  getIndicatorPath(shape: CardShape) {
    const path = new Path2D();
    path.rect(0, 0, shape.props.w, shape.props.h);
    return path;
  }
}

const shapeUtils = [CardShapeUtil];

const cardShape = (card: Card): TLShapePartial<CardShape> => ({
  id: cardShapeId(card.id),
  type: CARD_TYPE,
  x: card.x,
  y: card.y,
  props: { w: CARD_WIDTH, h: cardHeight(card.rows.length), title: card.title, rows: card.rows },
});

function anchorFor(card: Card | null, row: number) {
  const h = cardHeight(card?.rows.length ?? 0);
  return { x: PORT_ANCHOR_X, y: rowCenterY(row) / h };
}

function createLinkArrows(editor: Editor, doc: Y.Doc, links: Link[]) {
  editor.createShapes(
    links.map((l) => ({ id: createShapeId(`${ARROW_PREFIX}${l.id}`), type: 'arrow', x: 0, y: 0, props: { richText: toRichText('') } })),
  );
  editor.createBindings(
    links.flatMap((l) => {
      const fromId = createShapeId(`${ARROW_PREFIX}${l.id}`);
      return (['start', 'end'] as const).map((terminal) => {
        const ref = terminal === 'start' ? l.from : l.to;
        return {
          type: 'arrow' as const,
          fromId,
          toId: cardShapeId(ref.card),
          props: { terminal, normalizedAnchor: anchorFor(readCard(doc, ref.card), ref.row), isPrecise: true, isExact: false, snap: 'none' as const },
        };
      });
    }),
  );
}

function rowFromBinding(editor: Editor, binding: TLArrowBinding) {
  const target = editor.getShape<CardShape>(binding.toId);
  if (!target || target.type !== CARD_TYPE) return null;
  const row = rowAtOffsetY(binding.props.normalizedAnchor.y * target.props.h);
  return { card: cardIdOf(target.id), row };
}

function syncUserArrows(editor: Editor, doc: Y.Doc, known: Set<TLShapeId>) {
  for (const shape of editor.getCurrentPageShapes()) {
    if (shape.type !== 'arrow' || known.has(shape.id)) continue;
    const bindings = editor.getBindingsFromShape<TLArrowBinding>(shape.id, 'arrow');
    const start = bindings.find((b) => b.props.terminal === 'start');
    const end = bindings.find((b) => b.props.terminal === 'end');
    if (!start || !end) continue;
    const from = rowFromBinding(editor, start);
    const to = rowFromBinding(editor, end);
    if (!from || !to) continue;
    known.add(shape.id);
    addLink(doc, { card: from.card, row: from.row }, { card: to.card, row: to.row });
  }
}

function attachSync(editor: Editor, doc: Y.Doc) {
  editor.setCameraOptions({ zoomSteps: ZOOM_STEPS });
  editor.run(() => {
    editor.createShapes(readCards(doc).map(cardShape));
    createLinkArrows(editor, doc, readLinks(doc));
  });
  const known = new Set(editor.getCurrentPageShapes().filter((s) => s.type === 'arrow').map((s) => s.id));

  const stopStore = editor.store.listen(
    ({ changes }) => {
      for (const [from, to] of Object.values(changes.updated)) {
        if (to.typeName !== 'shape' || to.type !== CARD_TYPE || from.typeName !== 'shape' || from.type !== CARD_TYPE) continue;
        const cardId = cardIdOf(to.id);
        if (from.x !== to.x || from.y !== to.y) moveCard(doc, cardId, to.x, to.y);
        to.props.rows.forEach((text, row) => {
          if (from.props.rows[row] !== text) setRowText(doc, cardId, row, text);
        });
      }
    },
    { source: 'user', scope: 'document' },
  );

  const stopDoc = observeCards(doc, ({ ids, origin }) => {
    if (origin === LOCAL_ORIGIN) return;
    const cards = [...ids].map((id) => readCard(doc, id)).filter((c): c is Card => c !== null);
    editor.store.mergeRemoteChanges(() => editor.updateShapes(cards.map(cardShape)));
  });

  const onEvent = (info: TLEventInfo) => {
    if (info.name === 'pointer_up') requestAnimationFrame(() => syncUserArrows(editor, doc, known));
  };
  editor.on('event', onEvent);

  return () => {
    editor.off('event', onEvent);
    stopStore();
    stopDoc();
  };
}

function rowElement(cardId: string, row: number) {
  return document.querySelector<HTMLInputElement>(`[data-shape-id="${cardShapeId(cardId)}"] input[data-row="${row}"]`);
}

function makeHandle(editor: Editor): EngineHandle {
  return {
    setViewport: ({ x, y, zoom }) => void editor.setCamera({ x: x / zoom, y: y / zoom, z: zoom }),
    getViewport: () => {
      const { x, y, z } = editor.getCamera();
      return { x: x * z, y: y * z, zoom: z };
    },
    fitAll: () => void editor.zoomToFit(),
    getSelection: () => editor.getSelectedShapeIds().map(cardIdOf),
    cardElement: (id) => document.querySelector(`[data-shape-id="${cardShapeId(id)}"]`),
    rowPort: (id, row) => centerOf(rowElement(id, row)?.nextElementSibling ?? null),
    rowInput: rowElement,
    beginConnect: () => void editor.setCurrentTool('arrow'),
  };
}

export default function TldrawEngine({ doc, onReady }: EngineProps) {
  const [editor, setEditor] = useState<Editor | null>(null);
  useEffect(() => {
    if (!editor) return;
    const detach = attachSync(editor, doc);
    Object.assign(window, { __tldrawEditor: editor });
    onReady(makeHandle(editor));
    return detach;
  }, [editor, doc, onReady]);
  return (
    <div style={{ position: 'fixed', inset: 0 }}>
      <Tldraw shapeUtils={shapeUtils} onMount={setEditor} hideUi />
    </div>
  );
}
