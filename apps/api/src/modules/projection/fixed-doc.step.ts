import { Inject, Injectable } from '@nestjs/common';
import { markdownHeadingTitles, renderFixedDoc } from '@polaris/doc-model';
import { SseOp } from '@polaris/schema';
import { devDocChanged, RealtimeBus } from '@/infra/realtime/index.ts';
import type {
  DocumentStoreStep,
  StoreInput,
  StoreStepInput,
  StoreTx,
} from '@/modules/document/document-store-steps.ts';
import { syncFixedDocAnchors } from '@/modules/projection/fixed-doc-anchors.ts';

const headingsOf = (markdown: string) =>
  markdownHeadingTitles(markdown).join('\n');

/**
 * 공통 고정 문서의 저장 단계: 항목 anchor 투영(CM-4)과 AI용 Markdown 다시 계산(CM-3).
 * 항목 이름이나 설명 글의 제목이 바뀌었으면 커밋 뒤 dev_doc SSE로 위키링크 대상을 다시 읽게 한다
 */
@Injectable()
export class FixedDocStep implements DocumentStoreStep {
  readonly name = 'fixed-doc';
  private readonly bus: RealtimeBus;
  /** 문서 id → 링크할 이름이 바뀐 개발 문서(커밋 뒤 알릴 것) */
  private readonly renamed = new Map<string, string>();

  constructor(@Inject(RealtimeBus) bus: RealtimeBus) {
    this.bus = bus;
  }

  async run(input: StoreStepInput, tx: StoreTx): Promise<void> {
    const { target, content } = input;
    const { workspaceId, documentId, fixedKind } = target;
    if (!fixedKind) {
      return;
    }
    const namesChanged = await syncFixedDocAnchors(tx, input, fixedKind);
    const stored = await tx.documentContent.findUniqueOrThrow({
      where: { documentId },
      select: {
        updatedAt: true,
        document: { select: { devDocId: true } },
      },
    });
    const render = renderFixedDoc(content, fixedKind);
    const before = await tx.documentRender.findUnique({
      where: { documentId },
      select: { content: true },
    });
    const headingsChanged =
      headingsOf(before?.content ?? '') !== headingsOf(render.content);
    const row = {
      content: render.content,
      outline: render.outline.map((entry) => ({ ...entry })),
      sourceUpdatedAt: stored.updatedAt,
    };
    await tx.documentRender.upsert({
      where: { documentId },
      create: { workspaceId, documentId, ...row },
      update: row,
    });
    if ((namesChanged || headingsChanged) && stored.document.devDocId) {
      this.renamed.set(documentId, stored.document.devDocId);
    }
  }

  afterCommit({ target }: StoreInput): void {
    const devDocId = this.renamed.get(target.documentId);
    if (devDocId === undefined) {
      return;
    }
    this.renamed.delete(target.documentId);
    this.bus.publish(
      target.workspaceId,
      devDocChanged(target.projectId, devDocId, SseOp.enum.updated),
    );
  }
}
