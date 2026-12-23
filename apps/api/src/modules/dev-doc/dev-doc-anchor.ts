import { AnchorKind } from '@polaris/schema';
import type { TenantClient } from '@/infra/prisma/index.ts';

type AnchorTx = Pick<TenantClient, 'anchor'>;

export interface DevDocAnchorSource {
  id: string;
  title: string;
}

/**
 * 개발 문서 자체를 가리키는 anchor(알림 노트 6절). 본문 버전과 무관하게 문서마다 하나이고, 문서를 만드는 트랜잭션에서 함께 만든다.
 * item_key도 개발 문서 id라 Y.Doc 링크가 두 칸에 같은 id를 넣어 가리킨다. content_hash가 없어 "재검토 필요"가 뜨지 않는다
 */
export async function createDevDocAnchors(
  tx: AnchorTx,
  workspaceId: string,
  docs: readonly DevDocAnchorSource[],
): Promise<void> {
  await tx.anchor.createMany({
    data: docs.map((doc) => ({
      workspaceId,
      devDocId: doc.id,
      itemKey: doc.id,
      kind: AnchorKind.enum.dev_doc,
      label: doc.title,
    })),
    skipDuplicates: true,
  });
}

/** 이름 사본(link.target_label)도 고쳐, 바로 영구 삭제돼도 끊긴 링크에 마지막 이름이 남는다(E-7) */
export async function renameDevDocAnchor(
  tx: AnchorTx & Pick<TenantClient, 'link'>,
  devDocId: string,
  title: string,
): Promise<void> {
  await tx.anchor.updateMany({ where: { devDocId }, data: { label: title } });
  await tx.link.updateMany({
    where: { target: { devDocId } },
    data: { targetLabel: title },
  });
}

/** 휴지통에 가면 deleted, 되살리면 되돌린다 */
export async function markDevDocAnchorDeleted(
  tx: AnchorTx,
  devDocId: string,
  deleted: boolean,
): Promise<void> {
  await tx.anchor.updateMany({ where: { devDocId }, data: { deleted } });
}
