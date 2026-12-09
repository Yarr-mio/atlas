import { type PointerEvent as ReactPointerEvent, type RefObject, useCallback, useState } from 'react';
import type * as Y from 'yjs';
import type { Card, RowRef, Viewport } from '@/model';
import { cardRect, intersects, normalizeRect, portPoint, type Rect, screenToWorld } from '@/engines/custom/geometry';
import { addLink, LOCAL_ORIGIN, moveCard } from '@/ydoc';

const MIDDLE_BUTTON = 1;

export interface PendingLink {
  from: { x: number; y: number };
  to: { x: number; y: number };
}

interface Options {
  doc: Y.Doc;
  cards: Map<string, Card>;
  viewportRef: RefObject<Viewport>;
  setViewport: (fn: (v: Viewport) => Viewport) => void;
  selection: Set<string>;
  setSelection: (next: Set<string>) => void;
}

function trackPointer(onMove: (e: PointerEvent) => void, onUp: (e: PointerEvent) => void) {
  const up = (e: PointerEvent) => {
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', up);
    onUp(e);
  };
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', up);
}

const portOf = (target: Element | null): RowRef | null => {
  const port = target?.closest<HTMLElement>('[data-port]');
  const card = port?.closest<HTMLElement>('[data-card]');
  return port && card ? { card: card.dataset.card!, row: Number(port.dataset.port) } : null;
};

export function usePointerGestures({ doc, cards, viewportRef, setViewport, selection, setSelection }: Options) {
  const [marquee, setMarquee] = useState<Rect | null>(null);
  const [pending, setPending] = useState<PendingLink | null>(null);
  const toWorld = (e: { clientX: number; clientY: number }) => screenToWorld(viewportRef.current, e.clientX, e.clientY);

  const startPan = (e: ReactPointerEvent) => {
    let last = { x: e.clientX, y: e.clientY };
    trackPointer(
      (m) => {
        setViewport((v) => ({ ...v, x: v.x + m.clientX - last.x, y: v.y + m.clientY - last.y }));
        last = { x: m.clientX, y: m.clientY };
      },
      () => undefined,
    );
  };

  const startConnect = (from: RowRef) => {
    const card = cards.get(from.card);
    if (!card) return;
    const start = portPoint(card, from.row);
    setPending({ from: start, to: start });
    trackPointer(
      (m) => setPending({ from: start, to: toWorld(m) }),
      (u) => {
        setPending(null);
        const to = portOf(document.elementFromPoint(u.clientX, u.clientY));
        if (to) addLink(doc, from, to);
      },
    );
  };

  const startDrag = (e: ReactPointerEvent, cardId: string) => {
    const ids = selection.has(cardId) ? selection : new Set([cardId]);
    setSelection(ids);
    const origin = toWorld(e);
    const starts = [...ids].map((id) => cards.get(id)).filter((c): c is Card => !!c);
    trackPointer(
      (m) => {
        const p = toWorld(m);
        doc.transact(() => starts.forEach((c) => moveCard(doc, c.id, c.x + p.x - origin.x, c.y + p.y - origin.y)), LOCAL_ORIGIN);
      },
      () => undefined,
    );
  };

  const startMarquee = (e: ReactPointerEvent) => {
    const origin = toWorld(e);
    const base = e.shiftKey ? selection : new Set<string>();
    setSelection(base);
    trackPointer(
      (m) => {
        const p = toWorld(m);
        setMarquee(normalizeRect(origin.x, origin.y, p.x, p.y));
      },
      (u) => {
        const p = toWorld(u);
        const area = normalizeRect(origin.x, origin.y, p.x, p.y);
        const hit = [...cards.values()].filter((c) => intersects(area, cardRect(c))).map((c) => c.id);
        setSelection(new Set([...base, ...hit]));
        setMarquee(null);
      },
    );
  };

  const onPointerDown = useCallback(
    (e: ReactPointerEvent) => {
      const target = e.target as Element;
      if (e.button === MIDDLE_BUTTON) return startPan(e);
      if (target.closest('input')) return;
      const port = portOf(target);
      if (port) return startConnect(port);
      const cardId = target.closest<HTMLElement>('[data-card]')?.dataset.card;
      if (!cardId) return startMarquee(e);
      if (e.shiftKey) {
        const next = new Set(selection);
        if (next.has(cardId)) next.delete(cardId);
        else next.add(cardId);
        return setSelection(next);
      }
      startDrag(e, cardId);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cards, selection, doc],
  );

  return { onPointerDown, marquee, pending };
}
