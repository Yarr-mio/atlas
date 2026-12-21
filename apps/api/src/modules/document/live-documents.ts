import { Injectable } from '@nestjs/common';
import type * as Y from 'yjs';
import type { StoreTarget } from '@/modules/document/collab-context.ts';
import type { StoreResult } from '@/modules/document/document-store.service.ts';

const NOT_ATTACHED = '열린 문서에 쓰는 협업 서버가 붙지 않았습니다';

/** 서버가 문서 내용을 갈아 끼우는 요청 */
export interface ContentReplacement {
  target: StoreTarget;
  userId: string;
  write: (doc: Y.Doc) => void;
  /**
   * 열린 편집 세션의 실행 취소 스택을 그대로 둔다. 서버가 일부만 고칠 때(이름 변경 링크 수정) 쓴다.
   * 기본은 비운다(복원처럼 내용을 갈아 끼울 때)
   */
  keepUndo?: boolean;
}

export type ContentReplacer = (
  replacement: ContentReplacement,
) => Promise<StoreResult>;

/**
 * 모듈 서비스가 문서 내용을 갈아 끼우는 포트(저장 L3 복원). 협업 서버(collab)가 붙인다.
 * 열린 편집 세션에는 새 상태를 내려보내고 각자의 실행 취소(L1) 스택을 비우며, 저장까지 끝낸 결과를 돌려준다
 */
@Injectable()
export class LiveDocuments {
  private replacer: ContentReplacer | null = null;

  /** 돌려준 함수를 부르면 뗀다 */
  attach(replacer: ContentReplacer): () => void {
    this.replacer = replacer;
    return () => {
      if (this.replacer === replacer) {
        this.replacer = null;
      }
    };
  }

  replace(replacement: ContentReplacement): Promise<StoreResult> {
    if (!this.replacer) {
      return Promise.reject(new Error(NOT_ATTACHED));
    }
    return this.replacer(replacement);
  }
}
