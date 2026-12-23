import { Injectable } from '@nestjs/common';

/**
 * 저장 사이에 업데이트를 보낸 사용자를 문서별로 모은다(L2, 저장 노트 "서버 측 쓰기 · 저장 규칙").
 * 저장 시작 때 꺼내 비우고, 저장이 끝내 실패하면 되돌려 다음 저장에 넘긴다
 */
@Injectable()
export class ChangeAuthors {
  private readonly pending = new Map<string, Set<string>>();

  add(documentId: string, userId: string): void {
    const authors = this.pending.get(documentId) ?? new Set<string>();
    authors.add(userId);
    this.pending.set(documentId, authors);
  }

  has(documentId: string): boolean {
    return this.pending.has(documentId);
  }

  take(documentId: string): string[] {
    const authors = [...(this.pending.get(documentId) ?? [])];
    this.pending.delete(documentId);
    return authors;
  }

  restore(documentId: string, userIds: readonly string[]): void {
    for (const userId of userIds) {
      this.add(documentId, userId);
    }
  }
}
