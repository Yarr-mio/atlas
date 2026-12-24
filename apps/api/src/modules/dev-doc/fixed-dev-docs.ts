import {
  devDocTitleSlug,
  FIXED_DEV_DOC_KINDS,
  FIXED_DEV_DOC_NAME,
} from '@polaris/schema';
import type { TenantClient } from '@/infra/prisma/index.ts';
import { createDevDocAnchors } from '@/modules/dev-doc/dev-doc-anchor.ts';

export type FixedDevDocTx = Pick<
  TenantClient,
  'devDoc' | 'document' | 'anchor'
>;

export interface FixedDevDocScope {
  workspaceId: string;
  projectId: string;
}

/**
 * 고정 문서 4종(CM-1 · D-14)을 빈 문서로 준비한다: dev_doc 행 + 구조화 본문(document `structured`) + anchor.
 * 이미 있으면 건너뛴다(종류마다 하나인 유일 제약). 프로젝트를 만들 때와, 그 전에 만든 프로젝트의 트리를 처음 읽을 때 부른다
 */
export async function ensureFixedDevDocs(
  tx: FixedDevDocTx,
  { workspaceId, projectId }: FixedDevDocScope,
): Promise<void> {
  await tx.devDoc.createMany({
    data: FIXED_DEV_DOC_KINDS.map((kind) => {
      const name = FIXED_DEV_DOC_NAME[kind];
      return {
        workspaceId,
        projectId,
        kind,
        slug: devDocTitleSlug(name),
        fileName: name,
        title: name,
      };
    }),
    skipDuplicates: true,
  });
  const bare = await tx.devDoc.findMany({
    where: {
      projectId,
      kind: { in: [...FIXED_DEV_DOC_KINDS] },
      documents: { none: {} },
    },
    select: { id: true, title: true },
  });
  if (bare.length === 0) {
    return;
  }
  await tx.document.createMany({
    data: bare.map((doc) => ({
      workspaceId,
      projectId,
      type: 'dev_doc' as const,
      title: doc.title,
      devDocId: doc.id,
      variant: 'structured' as const,
    })),
    skipDuplicates: true,
  });
  await createDevDocAnchors(tx, workspaceId, bare);
}

/** 고정 문서가 다 있으면 쓰지 않고, 빠진 것이 있을 때만 채운다(첫 조회) */
export async function fillFixedDevDocs(
  tenant: TenantClient,
  scope: FixedDevDocScope,
): Promise<void> {
  const count = await tenant.devDoc.count({
    where: {
      projectId: scope.projectId,
      kind: { in: [...FIXED_DEV_DOC_KINDS] },
      documents: { some: {} },
    },
  });
  if (count < FIXED_DEV_DOC_KINDS.length) {
    await tenant.$transaction((tx) => ensureFixedDevDocs(tx, scope));
  }
}
