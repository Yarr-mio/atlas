import { Inject, Injectable } from '@nestjs/common';
import { projectDocument } from '@polaris/doc-model';
import { PlanningKind } from '@polaris/schema';
import { projectionUpdated, RealtimeBus } from '@/infra/realtime/index.ts';
import type {
  DocumentStoreStep,
  StoreInput,
  StoreStepInput,
  StoreTx,
} from '@/modules/document/document-store-steps.ts';
import { syncAnchors } from '@/modules/projection/anchor-sync.ts';
import { syncDocumentAssets } from '@/modules/projection/asset-sync.ts';
import { syncLinks } from '@/modules/projection/link-sync.ts';

/** 저장 트랜잭션의 투영 단계(W03-04): anchor · link · content_hash · document_asset 갱신, 커밋 뒤 SSE projection. 기획 문서만 */
@Injectable()
export class ProjectionStep implements DocumentStoreStep {
  readonly name = 'projection';
  private readonly bus: RealtimeBus;

  constructor(@Inject(RealtimeBus) bus: RealtimeBus) {
    this.bus = bus;
  }

  async run({ target, content }: StoreStepInput, tx: StoreTx): Promise<void> {
    const kind = PlanningKind.safeParse(target.documentType);
    if (!kind.success) {
      return;
    }
    const projection = projectDocument(content, kind.data);
    const anchors = await syncAnchors(tx, target, projection.anchors);
    await syncLinks(tx, target, projection.links, anchors);
    await syncDocumentAssets(tx, target, projection.assets);
  }

  afterCommit({ target }: StoreInput): void {
    this.bus.publish(
      target.workspaceId,
      projectionUpdated(target.projectId, target.documentId),
    );
  }
}
