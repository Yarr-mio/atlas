import { useEffect, useState } from 'react';
import type * as Y from 'yjs';
import type { Card, Link } from '@/model';
import { observeCards, observeLinks, readCard, readCards, readLinks } from '@/ydoc';

const toMap = (cards: Card[]) => new Map(cards.map((c) => [c.id, c]));

export function useDocState(doc: Y.Doc) {
  const [cards, setCards] = useState(() => toMap(readCards(doc)));
  const [links, setLinks] = useState<Link[]>(() => readLinks(doc));

  useEffect(
    () =>
      observeCards(doc, ({ ids, structural }) => {
        if (structural) return setCards(toMap(readCards(doc)));
        setCards((prev) => {
          const next = new Map(prev);
          ids.forEach((id) => {
            const card = readCard(doc, id);
            if (card) next.set(id, card);
          });
          return next;
        });
      }),
    [doc],
  );
  useEffect(() => observeLinks(doc, () => setLinks(readLinks(doc))), [doc]);

  return { cards, links };
}
