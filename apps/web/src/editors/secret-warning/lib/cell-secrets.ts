import {
  type CellTextChange,
  type ItemFields,
  onCellTextChange,
  selectItem,
} from '@polaris/doc-model';
import {
  ArchitectureItemType,
  EnvironmentItemType,
  exampleSecretRanges,
  secretRanges,
} from '@polaris/schema';
import type * as Y from 'yjs';
import {
  isSameList,
  type SpottedSecret,
} from '@/editors/secret-warning/lib/spotted-secret';
import type { CellSelection } from '@/shared/draft';

const { environment, env_var } = EnvironmentItemType.enum;
const { node, arrow } = ArchitectureItemType.enum;
const EXAMPLE = 'example';

/** 사람이 글을 적는 칸 */
const TEXT_CELLS: Readonly<Record<string, readonly string[]>> = {
  [environment]: ['name', 'url', 'deployMethod'],
  [env_var]: ['name', 'description', EXAMPLE],
  [node]: ['name', 'description'],
  [arrow]: ['label'],
};

interface CellSecret {
  readonly id: string;
  readonly itemId: string;
  readonly key: string;
  readonly text: string;
}

const textIn = (value: unknown): string =>
  typeof value === 'string' ? value : '';

/** 지금 화면에 보이는 칸의 글. 지운 항목과 비밀 변수의 예시는 없다 */
function shownText(doc: Y.Doc, itemId: string, key: string): string {
  const item = selectItem(doc, itemId);
  const hidden = !item || (key === EXAMPLE && item.fields['secret'] === true);
  return hidden ? '' : textIn(item.fields[key]);
}

interface FoundText {
  readonly text: string;
  readonly from: number;
  readonly to: number;
}

function secretsIn(fields: ItemFields, key: string, text: string): FoundText[] {
  const ranges =
    key === EXAMPLE
      ? exampleSecretRanges(textIn(fields['name']), text)
      : secretRanges(text);
  return ranges.map(({ index, length }) => ({
    text: text.slice(index, index + length),
    from: index,
    to: index + length,
  }));
}

/** 그 칸에 지금 있는 비밀. 같은 글이 비밀이 아닌 자리에도 있을 수 있어 글자로 찾지 않는다 */
const secretsNow = (doc: Y.Doc, itemId: string, key: string): FoundText[] =>
  secretsIn(
    selectItem(doc, itemId)?.fields ?? {},
    key,
    shownText(doc, itemId, key),
  );

/** 바뀐 칸에 새로 들어온 비밀. 그 칸에 전부터 있던 것은 뺀다 */
function added(
  doc: Y.Doc,
  { itemId, key, before }: CellTextChange,
): CellSecret[] {
  const fields = selectItem(doc, itemId)?.fields ?? {};
  if (!TEXT_CELLS[textIn(fields['type'])]?.includes(key)) {
    return [];
  }
  const had = new Set(secretsIn(fields, key, before).map(({ text }) => text));
  const now = new Set(secretsNow(doc, itemId, key).map(({ text }) => text));
  return [...now]
    .filter((text) => !had.has(text))
    .map((text) => ({ id: [itemId, key, text].join(), itemId, key, text }));
}

export interface CellWatch {
  doc: Y.Doc;
  /** 내 편집의 origin. 팀원의 편집과 ⌘Z는 다른 origin으로 온다 */
  origin: unknown;
  report: (secrets: readonly SpottedSecret[]) => void;
  reveal: (cell: CellSelection) => void;
}

/** 표 · 구성도 칸에서 내가 넣은 비밀을 찾아 알린다. 돌려준 함수는 보기를 멈춘다 */
export function watchCellSecrets({
  doc,
  origin,
  report,
  reveal,
}: CellWatch): () => void {
  let found: readonly CellSecret[] = [];
  const locate = ({ itemId, key, text }: CellSecret): FoundText | undefined =>
    secretsNow(doc, itemId, key).find((each) => each.text === text);
  const spotted = (secret: CellSecret): SpottedSecret => ({
    id: secret.id,
    text: secret.text,
    reveal: () => {
      const place = locate(secret);
      if (place) {
        const { itemId, key } = secret;
        reveal({ itemId, key, from: place.from, to: place.to });
      }
    },
  });
  const stop = onCellTextChange(doc, origin, (mine) => {
    const kept = found.filter((secret) => locate(secret) !== undefined);
    const fresh = mine
      .flatMap((change) => added(doc, change))
      .filter(({ id }) => !kept.some((each) => each.id === id));
    const next = [...kept, ...fresh];
    if (!isSameList(next, found)) {
      found = next;
      report(found.map(spotted));
    }
  });
  return () => {
    stop();
    report([]);
  };
}
