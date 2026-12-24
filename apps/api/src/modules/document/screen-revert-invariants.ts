import { HttpStatus } from '@nestjs/common';
import { DocShare } from '@polaris/doc-model';
import {
  type DocumentInverseOp,
  ErrorCode,
  SCREEN_DESCRIPTION_TYPE,
  ScreenNodeType,
} from '@polaris/schema';
import type * as Y from 'yjs';
import { AppError } from '@/common/errors/app-error.ts';

const REVERT_CONFLICT = '현재 문서 상태와 충돌해 되돌릴 수 없습니다.';
const InverseKind = {
  Delete: 'ydoc_item_delete',
  Restore: 'ydoc_item_restore',
} as const;
const [DELETED_KEY, PARENT_KEY, START_KEY, TARGET_KEY, TYPE_KEY] = [
  'deleted',
  'parent',
  'start',
  'target',
  'type',
] as const;
const CONTAINER_TYPES: ReadonlySet<string> = new Set([
  ScreenNodeType.enum.frame,
  ScreenNodeType.enum.group,
]);
const MAX_START_FRAMES = 1;

const isLiveItem = (item: Y.Map<unknown> | undefined): item is Y.Map<unknown> =>
  item !== undefined && item.get(DELETED_KEY) !== true;

const isScreenType = (value: unknown): boolean =>
  ScreenNodeType.safeParse(value).success;

function conflict(detail?: string): AppError {
  return new AppError(
    ErrorCode.DocumentRevertConflict,
    HttpStatus.CONFLICT,
    detail ?? REVERT_CONFLICT,
  );
}

function collectDeletedScreenIds(
  items: Y.Map<Y.Map<unknown>>,
  ops: readonly DocumentInverseOp[],
): Set<string> {
  const deleted = new Set<string>();
  for (const op of ops) {
    if (
      op.kind === InverseKind.Delete &&
      (isScreenType(op.afterFields?.type) ||
        isScreenType(items.get(op.itemId)?.get(TYPE_KEY)))
    ) {
      deleted.add(op.itemId);
    }
  }
  return deleted;
}

function opTouchesScreenNode(
  items: Y.Map<Y.Map<unknown>>,
  ops: readonly DocumentInverseOp[],
): boolean {
  return ops.some((op) => {
    if (op.kind === InverseKind.Delete) {
      return (
        isScreenType(op.afterFields?.type) ||
        isScreenType(items.get(op.itemId)?.get(TYPE_KEY))
      );
    }
    if (op.kind === InverseKind.Restore) {
      return (
        isScreenType(op.previousFields.type) ||
        isScreenType(op.afterFields?.type) ||
        isScreenType(items.get(op.itemId)?.get(TYPE_KEY))
      );
    }
    return false;
  });
}

function assertNoOrphansOfDeleted(
  items: Y.Map<Y.Map<unknown>>,
  deletedIds: ReadonlySet<string>,
): void {
  if (deletedIds.size === 0) {
    return;
  }
  for (const item of items.values()) {
    if (!isLiveItem(item)) {
      continue;
    }
    const type = item.get(TYPE_KEY);
    const parent = item.get(PARENT_KEY);
    if (
      isScreenType(type) &&
      typeof parent === 'string' &&
      deletedIds.has(parent)
    ) {
      throw conflict('하위 노드가 남아 있어 프레임 추가를 되돌릴 수 없습니다.');
    }
    const target = item.get(TARGET_KEY);
    if (
      type === SCREEN_DESCRIPTION_TYPE &&
      typeof target === 'string' &&
      deletedIds.has(target)
    ) {
      throw conflict('연결된 디스크립션이 남아 있어 되돌릴 수 없습니다.');
    }
  }
}

function assertValidParentChain(
  items: Y.Map<Y.Map<unknown>>,
  startId: string,
): void {
  const visited = new Set<string>();
  let currentId: string | null = startId;
  while (currentId !== null) {
    if (visited.has(currentId)) {
      throw conflict('부모 계층에 순환이 생겨 되돌릴 수 없습니다.');
    }
    visited.add(currentId);
    const item = items.get(currentId);
    if (!isLiveItem(item)) {
      throw conflict('원래 부모 노드가 삭제되어 되돌릴 수 없습니다.');
    }
    if (currentId !== startId) {
      const type = item.get(TYPE_KEY);
      if (typeof type !== 'string' || !CONTAINER_TYPES.has(type)) {
        throw conflict(
          '원래 부모 노드가 컨테이너가 아니라 되돌릴 수 없습니다.',
        );
      }
    }
    const parent = item.get(PARENT_KEY);
    if (parent === null || parent === undefined) {
      return;
    }
    if (typeof parent !== 'string') {
      throw conflict('원래 부모 노드 정보가 올바르지 않아 되돌릴 수 없습니다.');
    }
    currentId = parent;
  }
}

function assertSingleStartFrame(items: Y.Map<Y.Map<unknown>>): void {
  let count = 0;
  for (const item of items.values()) {
    const parent = item.get(PARENT_KEY);
    const isStartTopFrame =
      isLiveItem(item) &&
      item.get(TYPE_KEY) === ScreenNodeType.enum.frame &&
      (parent === null || parent === undefined) &&
      item.get(START_KEY) === true;
    if (isStartTopFrame) {
      count += 1;
      if (count > MAX_START_FRAMES) {
        throw conflict(
          '다른 시작 화면이 이미 지정되어 있어 되돌릴 수 없습니다.',
        );
      }
    }
  }
}

/** 캔버스 역연산 적용 후 부모 · 하위 · 시작 화면 정합성을 검증한다(#29 #30 #33) */
export function assertScreenCanvasRevertInvariants(
  doc: Y.Doc,
  ops: readonly DocumentInverseOp[],
): void {
  const items = doc.getMap<Y.Map<unknown>>(DocShare.Items);
  if (!opTouchesScreenNode(items, ops)) {
    return;
  }
  assertNoOrphansOfDeleted(items, collectDeletedScreenIds(items, ops));
  for (const [id, item] of items.entries()) {
    if (isLiveItem(item) && isScreenType(item.get(TYPE_KEY))) {
      assertValidParentChain(items, id);
    }
  }
  assertSingleStartFrame(items);
}
