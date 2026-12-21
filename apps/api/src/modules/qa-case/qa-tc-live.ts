import { Injectable } from '@nestjs/common';
import type * as Y from 'yjs';
import type { QaTcStoreTarget } from '@/modules/qa-case/qa-tc-store.service.ts';

export interface QaTcLiveWrite {
  target: QaTcStoreTarget;
  context: Record<string, unknown>;
  /** 열린 Y.Doc에 변경 적용, 저장 결과 반환 전에 호출 */
  write(document: Y.Doc): boolean | Promise<boolean>;
}

type Handler = (write: QaTcLiveWrite) => Promise<boolean>;

/** 서버가 열려 있는 TC Y.Doc에 변경을 쓰는 포트, 협업 서버가 연결 */
@Injectable()
export class QaTcLiveDocuments {
  private handler: Handler | null = null;

  attach(handler: Handler): () => void {
    this.handler = handler;
    return () => {
      this.handler = null;
    };
  }

  async write(write: QaTcLiveWrite): Promise<boolean> {
    if (!this.handler) {
      throw new Error('TC 협업 서버가 준비되지 않았습니다.');
    }
    return this.handler(write);
  }
}
