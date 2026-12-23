import * as Y from 'yjs';

/** 내 편집 트랜잭션 표시. doc-model 명령의 origin으로 넘기면 ⌘Z 대상이 된다(C-10) */
export type UndoOrigin = object;

/** 자식 공유 타입(Y.Map · Y.Text …)을 담은 Item */
type TypeItem = Y.Item & { content: Y.ContentType };

function isTypeContent(item: Y.Item): item is TypeItem {
  return item.content instanceof Y.ContentType;
}

type ItemTest = (item: Y.Item) => boolean;

/** 지금 살아 있는 값 가운데 팀원이 쓴 것이 있는지(자식 타입까지) */
function hasTeammateValue(
  type: Y.AbstractType<unknown>,
  isTeammates: ItemTest,
): boolean {
  const items: Y.Item[] = [...type._map.values()];
  for (let item = type._start; item !== null; item = item.right) {
    items.push(item);
  }
  return items.some(
    (item) =>
      !item.deleted &&
      (isTeammates(item) ||
        (isTypeContent(item) &&
          hasTeammateValue(item.content.type, isTeammates))),
  );
}

/** 글 · 숫자처럼 통째로 바뀌는 칸. 공유 타입인 칸은 안쪽 내용이 되살릴 때 자취를 따라가야 해서 뺀다 */
function isPlainCell(item: Y.Item): boolean {
  return item.parentSub !== null && !isTypeContent(item);
}

/** 자기와 그것을 담은 공유 타입들의 Item. 안쪽부터, 마지막이 최상위 공유 타입 바로 아래 항목 */
function enclosingTypes(item: Y.Item): TypeItem[] {
  const types: TypeItem[] = [];
  let current: Y.Item | null = item;
  while (current !== null) {
    if (isTypeContent(current)) {
      types.push(current);
    }
    current = (current.parent as Y.AbstractType<unknown>)._item;
  }
  return types;
}

/** 항목 id → 그 항목이 없어지면 함께 숨거나 값이 비는 살아 있는 항목의 id */
type Dependents = ReadonlyMap<string, readonly string[]>;

/** 문서 종류마다 다르다. 문서 전체를 훑으므로 되돌리기마다 한 번만 부른다 */
export type DependentsOf = (doc: Y.Doc) => Dependents;

const NO_DEPENDENTS: DependentsOf = () => new Map();

/** 팀원이 만들었거나 고친 항목이 이 항목에 딸려 있는지(응답 → 필드처럼 여러 단계 포함) */
function holdsTeammateItems(
  entry: Y.Item,
  isTeammates: ItemTest,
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
      (isTeammates(item) ||
        hasTeammateValue(item.content.type, isTeammates) ||
        holdsTeammateItems(item, isTeammates, dependents, seen))
    );
  });
}

type Steps = Y.UndoManager['undoStack'];

/**
 * 어느 단계를 되돌리는지, 되살린 내용이 누구 것인지 아는 UndoManager. Yjs의 deleteFilter는 Item만 받고,
 * Yjs는 되살린 내용을 내가 쓴 새 Item으로 만든다
 */
class StepUndoManager extends Y.UndoManager {
  /** 되돌리기 직전의 스택. 꺼낸 단계는 스택에 남지 않아 따로 둔다 */
  private steps: Steps = [];
  /** 되살린 Item의 clock → 그 전 Item */
  private readonly restoredFrom = new Map<number, Y.ID>();
  /** 되살린 것 가운데 팀원의 내용(clock 범위) */
  private readonly restoredTeammates: { clock: number; len: number }[] = [];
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
    return this.pop(this.undoStack, () => super.undo());
  }

  override redo() {
    return this.pop(this.redoStack, () => super.redo());
  }

  private pop(stack: Steps, run: () => ReturnType<Y.UndoManager['undo']>) {
    this.steps = [...stack];
    this.dependents = null;
    this.held.clear();
    const popped = run();
    this.rememberRestored(this.steps.slice(stack.length));
    return popped;
  }

  private rememberRestored(steps: Steps): void {
    this.doc.transact((transaction) => {
      for (const { deletions } of steps) {
        Y.iterateDeletedStructs(transaction, deletions, (struct) => {
          if (!(struct instanceof Y.Item) || struct.redone === null) {
            return;
          }
          const { clock } = struct.redone;
          this.restoredFrom.set(clock, struct.id);
          if (!this.isMine(struct) || this.isRestoredTeammates(struct)) {
            this.restoredTeammates.push({ clock, len: struct.length });
            if (isPlainCell(struct)) {
              // Yjs는 되살린 적 있는 값을 지나쳐 더 앞의 내 값으로 덮는다. 자취를 지워 팀원이 고친 칸으로 남긴다
              struct.redone = null;
            }
          }
        });
      }
    });
  }

  /** 지금 되돌리는 단계가 이 Item(되살렸으면 그 전 Item)을 만들었는지. deleteFilter 안에서만 부른다 */
  isUndoingCreationOf(item: Y.Item): boolean {
    const rest = this.undoing ? this.undoStack : this.redoStack;
    const insertions = this.steps[rest.length]?.insertions;
    let id: Y.ID | undefined = item.id;
    while (insertions !== undefined && id?.client === this.doc.clientID) {
      if (Y.isDeleted(insertions, id)) {
        return true;
      }
      id = this.restoredFrom.get(id.clock);
    }
    return false;
  }

  /** 팀원이 쓴 내용이나 팀원의 항목이 이 항목(본문)에 딸려 있는지. deleteFilter 안에서만 부른다 */
  holdsTeammateWork(type: TypeItem): boolean {
    const known = this.held.get(type);
    if (known !== undefined) {
      return known;
    }
    this.dependents ??= this.dependentsOf(this.doc);
    const isTeammates = (item: Y.Item) => this.isTeammates(item);
    const held =
      hasTeammateValue(type.content.type, isTeammates) ||
      holdsTeammateItems(type, isTeammates, this.dependents);
    this.held.set(type, held);
    return held;
  }

  /**
   * 팀원이 쓴 내용인지. 내 되돌리기가 되살린 팀원의 내용도 팀원 것이다.
   * 다시 실행에서는 되살린 것을 치지 않는다: 내가 지웠던 것을 다시 지우는 일이다
   */
  private isTeammates(item: Y.Item): boolean {
    return (
      !this.isMine(item) || (this.undoing && this.isRestoredTeammates(item))
    );
  }

  private isMine({ id }: Y.Item): boolean {
    return id.client === this.doc.clientID;
  }

  private isRestoredTeammates({ id, length }: Y.Item): boolean {
    return this.restoredTeammates.some(
      ({ clock, len }) => clock < id.clock + length && id.clock < clock + len,
    );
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
  const manager: StepUndoManager = new StepUndoManager(doc, dependentsOf, {
    trackedOrigins: new Set([origin]),
    deleteFilter: (item) =>
      !enclosingTypes(item).some(
        (type) =>
          manager.isUndoingCreationOf(type) && manager.holdsTeammateWork(type),
      ),
  });
  return manager;
}
