import { Inject, Injectable } from '@nestjs/common';
import {
  DevLinkItemKind,
  type DevLinkList,
  type ProjectParam,
} from '@polaris/schema';
import { DevDocScope } from '@/modules/dev-doc/dev-doc-scope.ts';
import { planningDocumentNotFound } from '@/modules/dev-link/dev-link-errors.ts';
import {
  DEV_LINK_ITEM_SELECT,
  toDevLinkItem,
} from '@/modules/dev-link/dev-link-view.ts';

/** 기획 문서의 FR · 화면마다 개발 담당과 연결된 개발 문서 · 상태(CD-3 · CD-5 · CD-6) */
@Injectable()
export class DevLinkService {
  private readonly scope: DevDocScope;

  constructor(@Inject(DevDocScope) scope: DevDocScope) {
    this.scope = scope;
  }

  async list(
    userId: string,
    params: ProjectParam,
    documentId: string,
  ): Promise<DevLinkList> {
    const { tenant, project } = await this.scope.resolve(userId, params);
    const document = await tenant.document.findFirst({
      where: { id: documentId, projectId: project.id, deletedAt: null },
      select: { id: true },
    });
    if (!document) {
      throw planningDocumentNotFound();
    }
    const rows = await tenant.anchor.findMany({
      where: {
        documentId,
        deleted: false,
        kind: { in: DevLinkItemKind.options },
      },
      orderBy: { id: 'asc' },
      select: DEV_LINK_ITEM_SELECT,
    });
    return { items: rows.map(toDevLinkItem) };
  }
}
