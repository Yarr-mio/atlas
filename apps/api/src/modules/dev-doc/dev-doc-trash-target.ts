import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import { isFixedDevDocKind, TrashKind } from '@polaris/schema';
import { markDevDocAnchorDeleted } from '@/modules/dev-doc/dev-doc-anchor.ts';
import { fixedDevDoc } from '@/modules/dev-doc/dev-doc-errors.ts';
import { uniqueDevDocFileName } from '@/modules/dev-doc/dev-doc-file-name.ts';
import type {
  TrashClient,
  TrashTarget,
  TrashTargetRef,
} from '@/modules/trash/trash-target.ts';
import { TrashTargets } from '@/modules/trash/trash-targets.service.ts';

/**
 * 개발 문서 휴지통 대상(W11 결정 4, 저장 S-12). 문서와 본문 document(사람용 · AI용)를 함께 지운 상태로 둔다:
 * 트리 · 검색 · 백링크 · 위키링크 후보에서 빠지고 협업 연결이 거부되며, 그 문서를 가리키던 링크는 끊긴 링크가 된다.
 * 되살릴 때 같은 파일명이 이미 있으면 `-2` 접미사를 붙인다. 고정 문서 4종은 거부한다(CM-1). 권한은 기획 문서와 같다
 */
@Injectable()
export class DevDocTrashTarget implements TrashTarget, OnModuleInit {
  readonly kind = TrashKind.enum.dev_document;
  readonly trashAction = 'document.trash';
  readonly restoreAction = 'document.restore';
  private readonly targets: TrashTargets;

  constructor(@Inject(TrashTargets) targets: TrashTargets) {
    this.targets = targets;
  }

  onModuleInit(): void {
    this.targets.register(this);
  }

  async moveToTrash(
    tx: TrashClient,
    { projectId, targetId }: TrashTargetRef,
    at: Date,
  ): Promise<string | null> {
    const row = await tx.devDoc.findFirst({
      where: { id: targetId, projectId, deletedAt: null },
      select: { kind: true, fileName: true },
    });
    if (!row) {
      return null;
    }
    if (isFixedDevDocKind(row.kind)) {
      throw fixedDevDoc();
    }
    await tx.devDoc.update({
      where: { id: targetId },
      data: { deletedAt: at },
    });
    await tx.document.updateMany({
      where: { devDocId: targetId, deletedAt: null },
      data: { deletedAt: at },
    });
    await markDevDocAnchorDeleted(tx, targetId, true);
    return row.fileName;
  }

  async restore(
    tx: TrashClient,
    { projectId, targetId }: TrashTargetRef,
  ): Promise<void> {
    const row = await tx.devDoc.findFirst({
      where: { id: targetId, projectId, deletedAt: { not: null } },
      select: { fileName: true },
    });
    if (!row) {
      return;
    }
    const fileName = await uniqueDevDocFileName(
      tx,
      projectId,
      row.fileName,
      targetId,
    );
    await tx.devDoc.update({
      where: { id: targetId },
      data: { deletedAt: null, fileName },
    });
    await tx.document.updateMany({
      where: { devDocId: targetId },
      data: { deletedAt: null },
    });
    await markDevDocAnchorDeleted(tx, targetId, false);
  }

  /** 본문 document · 링크 · 댓글 · anchor는 외래키 CASCADE로 함께 지워진다. 기획 쪽 링크는 이름 사본으로 남는다(E-7) */
  async purge(
    tx: TrashClient,
    { projectId, targetId }: TrashTargetRef,
  ): Promise<string[]> {
    const { count } = await tx.devDoc.deleteMany({
      where: { id: targetId, projectId },
    });
    return count > 0 ? [targetId] : [];
  }
}
