import { PresenceColor, type PresenceUser } from '@polaris/schema';
import type { CollabContext } from '@/modules/document/collab-context.ts';

type PresenceHolder = Pick<CollabContext, 'userId' | 'presenceColor'>;

function hashIndex(value: string, size: number): number {
  let hash = 0;
  for (const char of value) {
    hash = (hash + char.charCodeAt(0)) % size;
  }
  return hash;
}

/**
 * 같은 문서의 다른 연결과 겹치지 않는 이름표 색을 고른다(C-13).
 * 같은 사람의 다른 탭은 같은 색, 색이 모자라면 사용자 id로 정한 색을 쓴다.
 */
export function pickPresenceColor(
  userId: string,
  others: readonly PresenceHolder[],
): PresenceColor {
  const colors = PresenceColor.options;
  const mine = others.find((other) => other.userId === userId)?.presenceColor;
  if (mine) {
    return mine;
  }
  const used = new Set(others.map((other) => other.presenceColor));
  return (
    colors.find((color) => !used.has(color)) ??
    colors[hashIndex(userId, colors.length)] ??
    PresenceColor.enum.green
  );
}

export function presenceUserOf(
  context: CollabContext & { presenceColor: PresenceColor },
): PresenceUser {
  return {
    id: context.userId,
    name: context.userName,
    color: context.presenceColor,
  };
}
