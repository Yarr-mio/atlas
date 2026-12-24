import { DocShare, ItemKey } from '@polaris/doc-model';
import * as Y from 'yjs';

type SharedType = Y.AbstractType<unknown>;
/** 공유 타입을 찾는 열쇠. 종류마다 이벤트 타입이 달라 하나로 못 적는다 */
type TypeKey = object;

/** `cell:<열 id>`처럼 다른 항목을 가리키는 칸 이름의 구분자 */
const KEY_SEPARATOR = ':';

const parentOf = (item: Y.Item) => item.parent as SharedType;

/** 어느 때부터 팀원이 쓰거나 지운 칸과, 그 칸을 담은 공유 타입들 */
export class TeammateTouches {
  private readonly cells = new Map<TypeKey, Set<string>>();
  private readonly types = new Set<TypeKey>();
  /** 다시 쓰면 팀원이 고친 항목이 숨어서 남기는 지금 값 */
  readonly left = new Set<Y.Item>();

  record({ changed }: Y.Transaction): void {
    for (const [type, keys] of changed) {
      for (const key of keys) {
        this.addCell(type, key);
      }
      this.addEnclosing(type, type._item);
    }
  }

  cellsOf(type: TypeKey): ReadonlySet<string> {
    return this.cells.get(type) ?? new Set();
  }

  hasCell(item: Y.Item): boolean {
    return (
      item.parentSub !== null &&
      this.cellsOf(parentOf(item)).has(item.parentSub)
    );
  }

  hasType(type: TypeKey): boolean {
    return this.types.has(type);
  }

  private addCell(type: TypeKey, key: string | null): void {
    if (key !== null) {
      const cells = this.cells.get(type) ?? new Set();
      this.cells.set(type, cells.add(key));
    }
  }

  private addEnclosing(type: TypeKey, holder: Y.Item | null): void {
    this.types.add(type);
    for (let item = holder; item; item = parentOf(item)._item) {
      this.addCell(parentOf(item), item.parentSub);
      this.types.add(parentOf(item));
    }
  }
}

/**
 * 다시 지우면 팀원이 고친 것이 사라지는 항목의 id: 팀원이 건드린 항목과, 그 항목이 가리키는 항목들
 * (컬럼 → 테이블, 관계선 → 두 컬럼, 셀을 고친 행 → 그 열). 가리키는 것이 없어지면 남긴 항목도 화면에서 숨는다
 */
export function itemsToKeep(
  doc: Y.Doc,
  touches: TeammateTouches,
): ReadonlySet<string> {
  const items = doc.getMap<unknown>(DocShare.Items);
  const kept = new Set<string>();
  const keep = (id: string): void => {
    const item = items.get(id);
    if (
      kept.has(id) ||
      !(item instanceof Y.Map) ||
      item.get(ItemKey.Deleted) === true
    ) {
      return;
    }
    kept.add(id);
    for (const value of item.values()) {
      if (typeof value === 'string') {
        keep(value);
      }
    }
    for (const key of touches.cellsOf(item)) {
      keep(key.slice(key.indexOf(KEY_SEPARATOR) + 1));
    }
  };
  touches.cellsOf(items).forEach(keep);
  return kept;
}

/** 항목이 지워졌거나, 가리키는 항목이 지워져 화면에서 숨는지 */
function isHidden(
  items: Y.Map<unknown>,
  id: unknown,
  seen = new Set<unknown>(),
): boolean {
  const item = typeof id === 'string' ? items.get(id) : undefined;
  if (!(item instanceof Y.Map) || seen.has(id)) {
    return false;
  }
  seen.add(id);
  return (
    item.get(ItemKey.Deleted) === true ||
    [...item.values()].some((value) => isHidden(items, value, seen))
  );
}

/** 팀원이 비웠거나 안쪽을 고친 칸인지. 팀원이 쓴 값은 Yjs가 덮지 않는다 */
function isEditedInPlace(touches: TeammateTouches, item: Y.Item): boolean {
  if (item.parentSub === null || !touches.hasCell(item)) {
    return false;
  }
  const current = parentOf(item)._map.get(item.parentSub);
  return (
    !current ||
    current.deleted ||
    (current.content instanceof Y.ContentType &&
      touches.hasType(current.content.type))
  );
}

/**
 * 다시 실행이 이 칸의 옛 값을 되살리면 안 되는지: 남길 항목의 지움 표시, 남길 항목을 숨기는 값(숨은 항목을 가리킴),
 * 되돌린 뒤 팀원이 고친 칸. 숨기는 값 대신 남길 지금 값은 touches.left에 담는다
 */
export function keepsTouchedCells(
  doc: Y.Doc,
  touches: TeammateTouches,
): (item: Y.Item) => boolean {
  const items = doc.getMap<unknown>(DocShare.Items);
  const kept = itemsToKeep(doc, touches);
  touches.left.clear();
  const isKept = ({ _item, parent }: SharedType) =>
    parent === items && kept.has(_item?.parentSub ?? '');
  const hides = (item: Y.Item) =>
    item.content.getContent().some((value) => isHidden(items, value));
  return (item) => {
    const parent = parentOf(item);
    if (!isKept(parent)) {
      return isEditedInPlace(touches, item);
    }
    if (item.parentSub === ItemKey.Deleted) {
      return true;
    }
    const current = parent._map.get(item.parentSub ?? '');
    if (current?.deleted === false && hides(item)) {
      touches.left.add(current);
      return true;
    }
    return isEditedInPlace(touches, item);
  };
}
