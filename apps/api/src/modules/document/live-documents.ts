import { Injectable } from '@nestjs/common';
import type * as Y from 'yjs';
import { limitAgentWrite } from '@/modules/document/agent-document-size.ts';
import type { StoreTarget } from '@/modules/document/collab-context.ts';
import type { StoreMeta } from '@/modules/document/document-store-steps.ts';
import type {
  StoreRecord,
  StoreResult,
} from '@/modules/document/document-store.service.ts';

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
  /** 바꾼 내용의 저장과 같은 트랜잭션에 함께 쓸 일. 실패하면 내용도 남지 않는다 */
  record?: StoreRecord;
  /** 이력 작성자(viaGrantId) · 역연산 · 생성된 changeId 콜백(W14-04) */
  meta?: StoreMeta;
}

export type ContentReplacer = (
  replacement: ContentReplacement,
) => Promise<StoreResult>;

/** 협업 서버가 붙이는 구현 */
export interface LiveDocumentsServer {
  replace: ContentReplacer;
  open(documentId: string): Y.Doc | null;
  savePending(target: StoreTarget): Promise<StoreResult>;
}

/**
 * 모듈 서비스가 문서 내용을 갈아 끼우는 포트(저장 L3 복원). 협업 서버(collab)가 붙인다.
 * 열린 편집 세션에는 새 상태를 내려보내고 각자의 실행 취소(L1) 스택을 비우며, 저장까지 끝낸 결과를 돌려준다
 */
@Injectable()
export class LiveDocuments {
  private server: LiveDocumentsServer | null = null;

  /** 돌려준 함수를 부르면 뗀다 */
  attach(server: LiveDocumentsServer): () => void {
    this.server = server;
    return () => {
      if (this.server === server) {
        this.server = null;
      }
    };
  }

  /** 지금 열려 있는 문서. 아무도 열지 않았으면 null */
  open(documentId: string): Y.Doc | null {
    return this.server?.open(documentId) ?? null;
  }

  /**
   * 열린 문서에 저장을 기다리는 편집이 있으면 저장 지연을 기다리지 않고 지금 저장한다. 없으면 곧바로 끝난다.
   * 저장에 실패하면 던지거나 ok: false다
   */
  savePending(target: StoreTarget): Promise<StoreResult> {
    return this.server?.savePending(target) ?? Promise.resolve({ ok: true });
  }

  replace(replacement: ContentReplacement): Promise<StoreResult> {
    if (!this.server) {
      return Promise.reject(new Error(NOT_ATTACHED));
    }
    return this.server.replace(limitAgentWrite(replacement));
  }
}
