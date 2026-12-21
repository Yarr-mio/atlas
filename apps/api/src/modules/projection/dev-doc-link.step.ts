import { Inject, Injectable } from '@nestjs/common';
import { parseWikilinks } from '@polaris/doc-model';
import { DEV_DOC_DOCUMENT_TYPE, SseOp } from '@polaris/schema';
import { devDocChanged, RealtimeBus } from '@/infra/realtime/index.ts';
import type {
  DocumentStoreStep,
  StoreInput,
  StoreStepInput,
  StoreTx,
} from '@/modules/document/document-store-steps.ts';

const NO_HEADING = '';

interface LinkKey {
  targetName: string;
  heading: string;
}

const keyOf = ({ targetName, heading }: LinkKey): string =>
  JSON.stringify([targetName, heading]);

function linksIn(markdown: string): Map<string, LinkKey> {
  const links = new Map<string, LinkKey>();
  for (const link of parseWikilinks(markdown)) {
    const key = {
      targetName: link.target,
      heading: link.heading ?? NO_HEADING,
    };
    links.set(keyOf(key), key);
  }
  return links;
}

/**
 * 저장 트랜잭션의 위키링크 투영(D-5 · S-2): 개발 문서 본문의 `[[…]]`를 dev_doc_link로 다시 쓴다.
 * 링크가 바뀌었으면 커밋 뒤 dev_doc SSE로 백링크를 다시 읽게 한다
 */
@Injectable()
export class DevDocLinkStep implements DocumentStoreStep {
  readonly name = 'dev-doc-link';
  private readonly bus: RealtimeBus;
  /** 문서 id → 링크가 바뀐 개발 문서(커밋 뒤 알릴 것) */
  private readonly changed = new Map<string, string>();

  constructor(@Inject(RealtimeBus) bus: RealtimeBus) {
    this.bus = bus;
  }

  async run({ target, content }: StoreStepInput, tx: StoreTx): Promise<void> {
    if (target.documentType !== DEV_DOC_DOCUMENT_TYPE) {
      return;
    }
    const { workspaceId, documentId } = target;
    const next = linksIn(content.markdown ?? '');
    const stored = await tx.devDocLink.findMany({
      where: { sourceDocumentId: documentId },
      select: { id: true, targetName: true, heading: true },
    });
    const gone = stored.filter((row) => !next.delete(keyOf(row)));
    if (gone.length === 0 && next.size === 0) {
      return;
    }
    await tx.devDocLink.deleteMany({
      where: { id: { in: gone.map((row) => row.id) } },
    });
    await tx.devDocLink.createMany({
      data: [...next.values()].map((link) => ({
        workspaceId,
        sourceDocumentId: documentId,
        ...link,
      })),
    });
    const source = await tx.document.findUnique({
      where: { id: documentId },
      select: { devDocId: true },
    });
    if (source?.devDocId) {
      this.changed.set(documentId, source.devDocId);
    }
  }

  afterCommit({ target }: StoreInput): void {
    const devDocId = this.changed.get(target.documentId);
    if (devDocId === undefined) {
      return;
    }
    this.changed.delete(target.documentId);
    this.bus.publish(
      target.workspaceId,
      devDocChanged(target.projectId, devDocId, SseOp.enum.updated),
    );
  }
}
