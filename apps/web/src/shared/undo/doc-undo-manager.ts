import * as Y from 'yjs';

/** 내 편집 트랜잭션 표시. doc-model 명령의 origin으로 넘기면 ⌘Z 대상이 된다(C-10) */
export type UndoOrigin = object;

/** 자식 공유 타입(Y.Map · Y.Text …)을 담은 Item */
type TypeItem = Y.Item & { content: Y.ContentType };

function isTypeContent(item: Y.Item): item is TypeItem {
  return item.content instanceof Y.ContentType;
}

/** 지금 살아 있는 값 가운데 다른 클라이언트가 쓴 것이 있는지(자식 타입까지) */
function touchedByOthers(type: Y.AbstractType<unknown>, me: number): boolean {
  const items: Y.Item[] = [...type._map.values()];
  for (let item = type._start; item !== null; item = item.right) {
    items.push(item);
  }
  return items.some(
    (item) =>
      !item.deleted &&
      (item.id.client !== me ||
        (isTypeContent(item) && touchedByOthers(item.content.type, me))),
  );
}

/** 최상위 공유 타입 바로 아래 항목(항목 · 링크 하나)의 Item. 그 밖이면 null */
function enclosingEntry(item: Y.Item): TypeItem | null {
  let current: Y.Item | null = item;
  while (current !== null) {
    const parent = current.parent as Y.AbstractType<unknown>;
    if (parent._item === null) {
      return isTypeContent(current) ? current : null;
    }
    current = parent._item;
  }
  return null;
}

/** 내가 만든 항목을 그 뒤 팀원이 고쳤으면, 내 추가를 되돌려도 항목째 지우지 않는다 */
function keepsTeammateEdits(item: Y.Item, me: number): boolean {
  const entry = enclosingEntry(item);
  return (
    entry !== null &&
    entry.id.client === me &&
    touchedByOthers(entry.content.type, me)
  );
}

/** 항목 id → 그 항목이 없어지면 함께 숨거나 값이 비는 살아 있는 항목의 id */
type Dependents = ReadonlyMap<string, readonly string[]>;

/** 문서 종류마다 다르다. 문서 전체를 훑으므로 되돌리기마다 한 번만 부른다 */
export type DependentsOf = (doc: Y.Doc) => Dependents;

const NO_DEPENDENTS: DependentsOf = () => new Map();

/** 팀원이 만들었거나 고친 항목이 이 항목에 딸려 있는지(응답 → 필드처럼 여러 단계 포함) */
function holdsTeammateItems(
  entry: Y.Item,
  me: number,
  dependents: Dependents,
  seen = new Set<string>(),
): boolean {
  const id = entry.parentSub;
  if (id === null || seen.has(id)) {
    return false;
  }
  seen.add(id);
  const siblings = (entry.parent as Y.AbstractType<unknown>)._map;
  return (dependents.get(id) ?? []).some((dependent) => {
    const item = siblings.get(dependent);
    return (
      item !== undefined &&
      isTypeContent(item) &&
      (item.id.client !== me ||
        touchedByOthers(item.content.type, me) ||
        holdsTeammateItems(item, me, dependents, seen))
    );
  });
}

/** 어느 단계를 되돌리는지 아는 UndoManager. Yjs의 deleteFilter는 항목만 받는다 */
class StepUndoManager extends Y.UndoManager {
  /** 되돌리기 직전의 스택. 꺼낸 단계는 스택에 남지 않아 따로 둔다 */
  private steps: Y.UndoManager['undoStack'] = [];
  private readonly dependentsOf: DependentsOf;
  /** 이번 되돌리기에서 읽은 딸린 항목과 판정. 가져오기처럼 큰 단계도 문서를 한 번만 훑는다 */
  private dependents: Dependents | null = null;
  private readonly held = new Map<Y.Item, boolean>();

  constructor(
    doc: Y.Doc,
    dependentsOf: DependentsOf,
    options: ConstructorParameters<typeof Y.UndoManager>[1],
  ) {
    super(doc, options);
    this.dependentsOf = dependentsOf;
  }

  override undo() {
    this.begin(this.undoStack);
    return super.undo();
  }

  override redo() {
    this.begin(this.redoStack);
    return super.redo();
  }

  private begin(stack: Y.UndoManager['undoStack']) {
    this.steps = [...stack];
    this.dependents = null;
    this.held.clear();
  }

  /** 팀원의 항목이 딸려 있는지(deleteFilter 안에서만 부른다) */
  isHeldByTeammate(entry: Y.Item): boolean {
    const known = this.held.get(entry);
    if (known !== undefined) {
      return known;
    }
    this.dependents ??= this.dependentsOf(this.doc);
    const held = holdsTeammateItems(entry, this.doc.clientID, this.dependents);
    this.held.set(entry, held);
    return held;
  }

  /** 지금 되돌리는 단계가 이 항목을 만들었는지(deleteFilter 안에서만 부른다) */
  isUndoingCreationOf(entry: Y.Item): boolean {
    const rest = this.undoing ? this.undoStack : this.redoStack;
    const current = this.steps[rest.length];
    return current !== undefined && Y.isDeleted(current.insertions, entry.id);
  }
}

/**
 * 이번 편집 세션의 내 변경만 되돌리는 UndoManager(C-10).
 * 팀원이 그 뒤 고친 칸은 Yjs가 건너뛰고, 내가 만든 항목을 팀원이 고쳤으면 지우지 않는다(W01-05 2-14).
 * dependentsOf를 넘기면, 내가 만든 항목에 팀원의 항목이 딸려 있을 때도 그 추가를 되돌리지 않는다
 */
export function createDocUndoManager(
  doc: Y.Doc,
  origin: UndoOrigin,
  dependentsOf = NO_DEPENDENTS,
): Y.UndoManager {
  const me = doc.clientID;
  /**
   * 항목을 만든 단계를 되돌릴 때만, 그 항목의 칸을 모두 막는다. 그 뒤에 고친 칸이나 삭제는 되돌아간다.
   * 칸마다 정하면 안 된다: 고친 칸을 한 번 되돌리면 옛 값이 새 Item이 되어 만든 단계에 없다
   */
  const keepsTeammateItems = (item: Y.Item): boolean => {
    const entry = enclosingEntry(item);
    return (
      entry !== null &&
      entry.id.client === me &&
      manager.isUndoingCreationOf(entry) &&
      manager.isHeldByTeammate(entry)
    );
  };
  const manager: StepUndoManager = new StepUndoManager(doc, dependentsOf, {
    trackedOrigins: new Set([origin]),
    deleteFilter: (item) =>
      !keepsTeammateEdits(item, me) && !keepsTeammateItems(item),
  });
  return manager;
}
