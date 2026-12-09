import { memo, useEffect, useMemo, useRef, useState } from 'react';
import type * as Y from 'yjs';
import { centerOf, type EngineHandle, type EngineProps } from '@/engine';
import type { Card, Link, Viewport } from '@/model';
import { cardRect, edgePath, fitViewport, intersects, portPoint, visibleWorldRect } from '@/engines/custom/geometry';
import { usePointerGestures } from '@/engines/custom/usePointerGestures';
import { useDocState } from '@/engines/custom/useDocState';
import { useWheelViewport } from '@/engines/custom/useWheelViewport';
import { setRowText } from '@/ydoc';

const INITIAL_VIEWPORT: Viewport = { x: 0, y: 0, zoom: 1 };

const CardView = memo(function CardView({ card, selected, doc }: { card: Card; selected: boolean; doc: Y.Doc }) {
  return (
    <div className={`card custom-card${selected ? ' selected' : ''}`} data-card={card.id} style={{ left: card.x, top: card.y }}>
      <div className="card-header">{card.title}</div>
      {card.rows.map((text, row) => (
        <div className="card-row" key={row}>
          <input data-row={row} value={text} onChange={(e) => setRowText(doc, card.id, row, e.target.value)} />
          <span className="port" data-port={row} />
        </div>
      ))}
    </div>
  );
});

const EdgeLayer = memo(function EdgeLayer({ links, cards }: { links: Link[]; cards: Map<string, Card> }) {
  return (
    <svg className="custom-edges">
      {links.map((l) => {
        const a = cards.get(l.from.card);
        const b = cards.get(l.to.card);
        return a && b ? <path key={l.id} d={edgePath(portPoint(a, l.from.row), portPoint(b, l.to.row))} /> : null;
      })}
    </svg>
  );
});

export default function CustomEngine({ doc, onReady }: EngineProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<Viewport>(INITIAL_VIEWPORT);
  const [viewport, setViewport] = useState<Viewport>(INITIAL_VIEWPORT);
  const [selection, setSelection] = useState<Set<string>>(new Set());
  const { cards, links } = useDocState(doc);
  viewportRef.current = viewport;

  useWheelViewport(rootRef, setViewport);
  const { onPointerDown, marquee, pending } = usePointerGestures({ doc, cards, viewportRef, setViewport, selection, setSelection });

  const visible = useMemo(() => {
    const area = visibleWorldRect(viewport, window.innerWidth, window.innerHeight);
    return [...cards.values()].filter((c) => intersects(area, cardRect(c)));
  }, [cards, viewport]);

  const selectionRef = useRef(selection);
  selectionRef.current = selection;
  const cardsRef = useRef(cards);
  cardsRef.current = cards;

  useEffect(() => {
    const cardEl = (id: string) => rootRef.current?.querySelector(`[data-card="${id}"]`) ?? null;
    const handle: EngineHandle = {
      setViewport: (v) => setViewport(v),
      getViewport: () => viewportRef.current,
      fitAll: () => setViewport(fitViewport(cardsRef.current.values(), window.innerWidth, window.innerHeight)),
      getSelection: () => [...selectionRef.current],
      cardElement: cardEl,
      rowPort: (id, row) => centerOf(cardEl(id)?.querySelector(`[data-port="${row}"]`) ?? null),
      rowInput: (id, row) => cardEl(id)?.querySelector<HTMLInputElement>(`input[data-row="${row}"]`) ?? null,
      beginConnect: () => undefined,
    };
    onReady(handle);
  }, [onReady]);

  return (
    <div ref={rootRef} className="custom-root" onPointerDown={onPointerDown}>
      <div className="custom-world" style={{ transform: `translate(${viewport.x}px, ${viewport.y}px) scale(${viewport.zoom})` }}>
        <EdgeLayer links={links} cards={cards} />
        {visible.map((card) => (
          <CardView key={card.id} card={card} selected={selection.has(card.id)} doc={doc} />
        ))}
        {pending && (
          <svg className="custom-edges">
            <path d={edgePath(pending.from, pending.to)} />
          </svg>
        )}
        {marquee && <div className="custom-marquee" style={{ left: marquee.x, top: marquee.y, width: marquee.w, height: marquee.h }} />}
      </div>
    </div>
  );
}
