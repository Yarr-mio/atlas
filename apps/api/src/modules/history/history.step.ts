import { Inject, Injectable } from '@nestjs/common';
import {
  checkDocument,
  diffFixedDoc,
  diffItems,
  diffMarkdownSections,
  selectMarkdown,
  textWithoutNul,
} from '@polaris/doc-model';
import type {
  DocumentChangeSummary,
  DocumentContent,
  FixedDevDocKind,
} from '@polaris/schema';
import * as Y from 'yjs';
import { devDocHistoryAdded, RealtimeBus } from '@/infra/realtime/index.ts';
import type {
  DocumentStoreStep,
  StoreInput,
  StoreStepInput,
  StoreTx,
} from '@/modules/document/document-store-steps.ts';
import {
  HISTORY_JUDGE,
  type HistoryJudge,
} from '@/modules/history/records-history.ts';

function decoded<T>(state: Uint8Array, read: (doc: Y.Doc) => T): T {
  const doc = new Y.Doc();
  Y.applyUpdate(doc, state);
  const value = read(doc);
  doc.destroy();
  return value;
}

/** 직전에 저장된 상태의 JSON. 지금 구조로 읽을 수 없으면 처음 저장처럼 본다 */
function contentOf(state: Uint8Array | null): DocumentContent | null {
  if (!state) {
    return null;
  }
  const check = decoded(state, (doc) => checkDocument(doc));
  return check.ok ? check.content : null;
}

/**
 * Markdown 개발 문서: 절(H2) 단위 비교(D-12).
 * 작성자 없는 첫 저장은 서버가 템플릿을 채운 시작점이라 이력으로 남기지 않는다(#268 덧붙임)
 */
function markdownSummary(
  { previousState, authors }: StoreStepInput,
  markdown: string,
): DocumentChangeSummary | null {
  if (previousState === null && authors.length === 0) {
    return null;
  }
  const previous = previousState
    ? textWithoutNul(decoded(previousState, selectMarkdown))
    : '';
  const sections = diffMarkdownSections(previous, markdown);
  return sections.length === 0 ? null : { items: [], sections };
}

/** 공통 고정 문서(CM-6): 바뀐 anchor + 설명 글(아키텍처 · 환경)의 바뀐 절 */
function fixedDocSummary(
  { previousState, content }: StoreStepInput,
  kind: FixedDevDocKind,
): DocumentChangeSummary | null {
  const previous = contentOf(previousState);
  const items = diffFixedDoc(previous, content, kind);
  const sections = diffMarkdownSections(
    previous?.markdown ?? '',
    content.markdown ?? '',
  );
  return items.length + sections.length === 0 ? null : { items, sections };
}

/** 구조화 문서: 항목(anchor) 단위 비교 */
function itemSummary(input: StoreStepInput): DocumentChangeSummary | null {
  const items = diffItems(contentOf(input.previousState), input.content);
  return items.length === 0 ? null : { items, sections: [] };
}

function summaryOf(input: StoreStepInput): DocumentChangeSummary | null {
  const { target, content } = input;
  if (target.fixedKind) {
    return fixedDocSummary(input, target.fixedKind);
  }
  return content.markdown === undefined
    ? itemSummary(input)
    : markdownSummary(input, content.markdown);
}

/** 저장 트랜잭션의 L2 단계(W03-05 · W11-06): 직전 저장과 비교한 요약 + 작성자 기록, 커밋 뒤 SSE */
@Injectable()
export class HistoryStep implements DocumentStoreStep {
  readonly name = 'history';
  private readonly judge: HistoryJudge;
  private readonly bus: RealtimeBus;

  constructor(
    @Inject(HISTORY_JUDGE) judge: HistoryJudge,
    @Inject(RealtimeBus) bus: RealtimeBus,
  ) {
    this.judge = judge;
    this.bus = bus;
  }

  async run(input: StoreStepInput, tx: StoreTx): Promise<void> {
    const { target, authors } = input;
    if (!this.judge(target)) {
      return;
    }
    const summary = summaryOf(input);
    if (summary === null) {
      return;
    }
    const { workspaceId, documentId } = target;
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

  /** 이력을 남기는 문서의 저장마다 알린다. 받는 쪽은 그 문서의 이력만 다시 읽는다 */
  afterCommit({ target }: StoreInput): void {
    if (this.judge(target)) {
      this.bus.publish(
        target.workspaceId,
        devDocHistoryAdded(target.projectId, target.documentId),
      );
    }
  }
}
