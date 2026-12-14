import { Inject, Injectable } from '@nestjs/common';
import { checkDocument, diffItems } from '@polaris/doc-model';
import type { DocumentChangeSummary, DocumentContent } from '@polaris/schema';
import * as Y from 'yjs';
import type {
  DocumentStoreStep,
  StoreStepInput,
  StoreTx,
} from '@/modules/document/document-store-steps.ts';
import {
  HISTORY_JUDGE,
  type HistoryJudge,
} from '@/modules/history/records-history.ts';

/** 직전에 저장된 상태의 JSON. 지금 구조로 읽을 수 없으면 처음 저장처럼 본다 */
function contentOf(state: Uint8Array | null): DocumentContent | null {
  if (!state) {
    return null;
  }
  const doc = new Y.Doc();
  Y.applyUpdate(doc, state);
  const check = checkDocument(doc);
  doc.destroy();
  return check.ok ? check.content : null;
}

/** 저장 트랜잭션의 L2 단계(W03-05): 직전 저장과 항목 단위로 비교한 요약 + 작성자 기록 */
@Injectable()
export class HistoryStep implements DocumentStoreStep {
  readonly name = 'history';
  private readonly judge: HistoryJudge;

  constructor(@Inject(HISTORY_JUDGE) judge: HistoryJudge) {
    this.judge = judge;
  }

  async run(input: StoreStepInput, tx: StoreTx): Promise<void> {
    const { target, content, previousState, authors } = input;
    if (!this.judge(target)) {
      return;
    }
    const items = diffItems(contentOf(previousState), content);
    if (items.length === 0) {
      return;
    }
    const { workspaceId, documentId } = target;
    const summary: DocumentChangeSummary = { items };
    const change = await tx.documentChange.create({
      data: { workspaceId, documentId, summary },
    });
    await tx.documentChangeActor.createMany({
      data: authors.map((userId) => ({
        workspaceId,
        changeId: change.id,
        userId,
      })),
    });
  }
}
