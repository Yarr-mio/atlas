import * as Y from 'yjs';
import { CARD_WIDTH, cardHeight, GRID_GAP, type Card, type Link, type RowRef, ROWS_PER_CARD } from '@/model';

export const LOCAL_ORIGIN = 'local';
export const REMOTE_ORIGIN = 'remote';

type CardMap = Y.Map<unknown>;

const cardsOf = (doc: Y.Doc) => doc.getMap<CardMap>('cards');
const linksOf = (doc: Y.Doc) => doc.getMap<Link>('links');
export const trackedTypes = (doc: Y.Doc) => [cardsOf(doc), linksOf(doc)];

export function seedDoc(doc: Y.Doc, count: number) {
  const columns = Math.ceil(Math.sqrt(count));
  const cellHeight = cardHeight(ROWS_PER_CARD) + GRID_GAP;
  doc.transact(() => {
    for (let i = 0; i < count; i++) {
      const card = new Y.Map<unknown>();
      card.set('x', (i % columns) * (CARD_WIDTH + GRID_GAP));
      card.set('y', Math.floor(i / columns) * cellHeight);
      card.set('title', `표 ${i}`);
      const rows = new Y.Array<string>();
      rows.push(Array.from({ length: ROWS_PER_CARD }, (_, r) => `정책 ${i}-${r}`));
      card.set('rows', rows);
      cardsOf(doc).set(`c${i}`, card);
    }
    for (let i = 0; i < count - 1; i++) {
      const from = { card: `c${i}`, row: i % ROWS_PER_CARD };
      const to = { card: `c${i + 1}`, row: (i + 1) % ROWS_PER_CARD };
      linksOf(doc).set(`l${i}`, { id: `l${i}`, from, to });
    }
  }, LOCAL_ORIGIN);
}

function toCard(id: string, map: CardMap): Card {
  const rows = map.get('rows');
  return {
    id,
    x: Number(map.get('x')),
    y: Number(map.get('y')),
    title: String(map.get('title')),
    rows: rows instanceof Y.Array ? rows.toArray().map(String) : [],
  };
}

export const readCards = (doc: Y.Doc): Card[] => [...cardsOf(doc).entries()].map(([id, map]) => toCard(id, map));

export function readCard(doc: Y.Doc, id: string): Card | null {
  const map = cardsOf(doc).get(id);
  return map ? toCard(id, map) : null;
}

export const readLinks = (doc: Y.Doc): Link[] => [...linksOf(doc).values()];

export function moveCard(doc: Y.Doc, id: string, x: number, y: number, origin: unknown = LOCAL_ORIGIN) {
  const map = cardsOf(doc).get(id);
  if (!map) return;
  doc.transact(() => {
    map.set('x', x);
    map.set('y', y);
  }, origin);
}

export function setRowText(doc: Y.Doc, id: string, row: number, text: string) {
  const rows = cardsOf(doc).get(id)?.get('rows');
  if (!(rows instanceof Y.Array) || rows.get(row) === text) return;
  doc.transact(() => {
    rows.delete(row, 1);
    rows.insert(row, [text]);
  }, LOCAL_ORIGIN);
}

const sameRow = (a: RowRef, b: RowRef) => a.card === b.card && a.row === b.row;

export function addLink(doc: Y.Doc, from: RowRef, to: RowRef): string | null {
  if (sameRow(from, to)) return null;
  const exists = readLinks(doc).some(
    (l) => (sameRow(l.from, from) && sameRow(l.to, to)) || (sameRow(l.from, to) && sameRow(l.to, from)),
  );
  if (exists) return null;
  const id = `l-${crypto.randomUUID()}`;
  doc.transact(() => linksOf(doc).set(id, { id, from, to }), LOCAL_ORIGIN);
  return id;
}

export type CardChange = { ids: Set<string>; structural: boolean; origin: unknown };

export function observeCards(doc: Y.Doc, onChange: (change: CardChange) => void) {
  const cards = cardsOf(doc);
  const handler = (events: Y.YEvent<Y.AbstractType<unknown>>[], tx: Y.Transaction) => {
    const ids = new Set<string>();
    let structural = false;
    for (const event of events) {
      if (event.target === cards) {
        structural = true;
        event.changes.keys.forEach((_change, key) => ids.add(key));
      } else {
        ids.add(String(event.path[0]));
      }
    }
    onChange({ ids, structural, origin: tx.origin });
  };
  cards.observeDeep(handler);
  return () => cards.unobserveDeep(handler);
}

export function observeLinks(doc: Y.Doc, onChange: (origin: unknown) => void) {
  const links = linksOf(doc);
  const handler = (_event: Y.YMapEvent<Link>, tx: Y.Transaction) => onChange(tx.origin);
  links.observe(handler);
  return () => links.unobserve(handler);
}

export function connectPeer(doc: Y.Doc): Y.Doc {
  const peer = new Y.Doc();
  Y.applyUpdate(peer, Y.encodeStateAsUpdate(doc));
  doc.on('update', (update: Uint8Array, origin: unknown) => {
    if (origin !== REMOTE_ORIGIN) Y.applyUpdate(peer, update, REMOTE_ORIGIN);
  });
  peer.on('update', (update: Uint8Array, origin: unknown) => {
    if (origin !== REMOTE_ORIGIN) Y.applyUpdate(doc, update, REMOTE_ORIGIN);
  });
  return peer;
}
