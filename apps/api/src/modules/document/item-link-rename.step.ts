import { Inject, Injectable, Logger } from '@nestjs/common';
import { renameWikilinkItems } from '@polaris/doc-model';
import { FIXED_DEV_DOC_NAME, type FixedDevDocKind } from '@polaris/schema';
import { Database } from '@/infra/prisma/index.ts';
import type { StoreTarget } from '@/modules/document/collab-context.ts';
import type {
  DocumentStoreStep,
  StoreInput,
} from '@/modules/document/document-store-steps.ts';
import { LiveDocuments } from '@/modules/document/live-documents.ts';
import { rewriteLinkSources } from '@/modules/document/rewrite-link-sources.ts';

interface RenamedItem {
  id: string;
  label: string;
  pendingNames: string[];
}

interface Flush {
  target: StoreTarget;
  kind: FixedDevDocKind;
  userId: string;
}

/**
 * 고정 문서 항목의 이름이 바뀌면 `[[문서#옛 이름]]` 링크를 새 이름으로 고친다(CM-4 · AC-CM-04).
 * 옛 이름은 투영이 anchor.pending_names에 남기고, 커밋 뒤 여기서 고친 이름만 지운다. 실패한 이름은 남아
 * 그 문서의 다음 저장이 다시 고친다. 옛 이름을 다른 살아 있는 항목이 쓰면 그 항목의 링크라 고치지 않는다
 */
@Injectable()
export class ItemLinkRenameStep implements DocumentStoreStep {
  readonly name = 'item-link-rename';
  private readonly logger = new Logger(ItemLinkRenameStep.name);
  private readonly db: Database;
  private readonly live: LiveDocuments;
  /** 문서마다 하나씩 차례로 고친다. 겹치면 앞의 것이 더 옛 이름으로 되돌릴 수 있다 */
  private readonly running = new Map<string, Promise<void>>();

  constructor(
    @Inject(Database) db: Database,
    @Inject(LiveDocuments) live: LiveDocuments,
  ) {
    this.db = db;
    this.live = live;
  }

  run(): Promise<void> {
    return Promise.resolve();
  }

  afterCommit({ target, authors }: StoreInput): void {
    const [userId] = authors;
    const { documentId, fixedKind } = target;
    if (!fixedKind || userId === undefined) {
      return;
    }
    const before = this.running.get(documentId) ?? Promise.resolve();
    const next = before
      .then(() => this.flush({ target, kind: fixedKind, userId }))
      .catch(() => this.warn(documentId))
      .finally(() => {
        if (this.running.get(documentId) === next) {
          this.running.delete(documentId);
        }
      });
    this.running.set(documentId, next);
  }

  private warn(documentId: string): void {
    this.logger.warn(
      { documentId },
      '항목 이름 변경 뒤 링크 수정 실패, 다음 저장에서 다시 시도',
    );
  }

  private async flush(flush: Flush): Promise<void> {
    const { workspaceId, documentId } = flush.target;
    const anchors = this.db.tenant(workspaceId).anchor;
    const renamed = await anchors.findMany({
      where: { documentId, pendingNames: { isEmpty: false } },
      select: { id: true, label: true, pendingNames: true },
    });
    if (renamed.length === 0) {
      return;
    }
    const alive = await anchors.findMany({
      where: { documentId, deleted: false },
      select: { label: true },
    });
    const claimed = new Set(alive.map(({ label }) => label));
    for (const item of renamed) {
      await this.rewrite(flush, item, claimed);
      // 그 사이 이름이 또 바뀌었으면 남은 목록을 지우지 않는다. 뒤이은 저장이 다시 고친다
      await anchors.updateMany({
        where: { id: item.id, pendingNames: { equals: item.pendingNames } },
        data: { pendingNames: [] },
      });
    }
  }

  private async rewrite(
    { target, kind, userId }: Flush,
    { label, pendingNames }: RenamedItem,
    claimed: ReadonlySet<string>,
  ): Promise<void> {
    const { workspaceId, projectId } = target;
    const targetName = FIXED_DEV_DOC_NAME[kind];
    for (const from of pendingNames.filter((name) => !claimed.has(name))) {
      await rewriteLinkSources(this.db, this.live, {
        workspaceId,
        projectId,
        userId,
        link: { targetName, heading: from },
        write: (doc) =>
          renameWikilinkItems(doc, targetName, { from, to: label }),
      });
    }
  }
}
