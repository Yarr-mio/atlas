import { Inject, Injectable } from '@nestjs/common';
import {
  type AddDevDocExternalLinkInput,
  type DevDocBacklink,
  type DevDocBacklinkList,
  type DevDocExternalLink,
  type DevDocExternalLinkList,
  type DevDocExternalLinkParam,
  type DevDocParam,
  DocumentVariant,
  parseGitHubLink,
  type ParsedGitHubLink,
  SseOp,
} from '@polaris/schema';
import { notFoundError } from '@/common/errors/app-error.ts';
import type { TenantClient } from '@/infra/prisma/index.ts';
import { devDocChanged, RealtimeBus } from '@/infra/realtime/index.ts';
import {
  type DevDocContext,
  DevDocScope,
} from '@/modules/dev-doc/dev-doc-scope.ts';
import { PullRequestReader } from '@/modules/github/pull-request-reader.service.ts';
import {
  type PullRequestSummaries,
  readPullRequests,
} from '@/modules/github/pull-request-view.ts';

const DEV_DOC_NOT_FOUND = '개발 문서를 찾을 수 없습니다.';
const LINK_NOT_FOUND = '링크를 찾을 수 없습니다.';
const REPOSITORY_SEPARATOR = '/';

interface DocRow {
  id: string;
  fileName: string;
  /** 문서 폴더 레포 `owner/name`. 없거나 해제됐으면 null */
  repository: string | null;
}

interface ExternalRow {
  id: string;
  kind: DevDocExternalLink['kind'];
  url: string;
  repository: string;
  number: number;
  title: string;
  createdAt: Date;
}

const EXTERNAL_SELECT = {
  id: true,
  kind: true,
  url: true,
  repository: true,
  number: true,
  title: true,
  createdAt: true,
} as const;

function repositoryOf({ owner, name }: { owner: string; name: string }) {
  return `${owner}${REPOSITORY_SEPARATOR}${name}`;
}

function toExternalLink(
  row: ExternalRow,
  doc: DocRow,
  pullRequests: PullRequestSummaries,
): DevDocExternalLink {
  return {
    id: row.id,
    kind: row.kind,
    url: row.url,
    repository: row.repository,
    number: row.number,
    title: row.title,
    otherRepository:
      doc.repository !== null && doc.repository !== row.repository,
    pullRequest: pullRequests.get(row.url) ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}

/** 백링크(D-5) · PR · 이슈 연결(D-6 1단계) */
@Injectable()
export class DevDocLinkService {
  private readonly scope: DevDocScope;
  private readonly events: RealtimeBus;
  private readonly pullRequests: PullRequestReader;

  constructor(
    @Inject(DevDocScope) scope: DevDocScope,
    @Inject(RealtimeBus) events: RealtimeBus,
    @Inject(PullRequestReader) pullRequests: PullRequestReader,
  ) {
    this.scope = scope;
    this.events = events;
    this.pullRequests = pullRequests;
  }

  /** 이 문서를 링크한 문서들. 두 버전(사람용 · AI용)의 링크를 문서 하나로 합친다 */
  async backlinks(
    userId: string,
    params: DevDocParam,
  ): Promise<DevDocBacklinkList> {
    const { project, tenant } = await this.scope.resolve(userId, params);
    const doc = await this.findDoc(tenant, project.id, params.devDocId);
    const rows = await tenant.devDocLink.findMany({
      where: {
        targetName: doc.fileName,
        source: {
          projectId: project.id,
          deletedAt: null,
          devDoc: { deletedAt: null, id: { not: doc.id } },
        },
      },
      select: {
        source: {
          select: {
            variant: true,
            devDoc: { select: { id: true, title: true, fileName: true } },
          },
        },
      },
    });
    const byDoc = new Map<string, DevDocBacklink>();
    for (const { source } of rows) {
      const { devDoc, variant } = source;
      if (devDoc === null || variant === null) {
        continue;
      }
      const item = byDoc.get(devDoc.id) ?? {
        devDocId: devDoc.id,
        title: devDoc.title,
        fileName: devDoc.fileName,
        variants: [] as DocumentVariant[],
      };
      if (!item.variants.includes(variant)) {
        item.variants.push(variant);
      }
      byDoc.set(devDoc.id, item);
    }
    const order = DocumentVariant.options;
    const items = [...byDoc.values()]
      .map((item) => ({
        ...item,
        variants: item.variants.sort(
          (a, b) => order.indexOf(a) - order.indexOf(b),
        ),
      }))
      .sort((a, b) => a.fileName.localeCompare(b.fileName));
    return { items };
  }

  async externalLinks(
    userId: string,
    params: DevDocParam,
  ): Promise<DevDocExternalLinkList> {
    const { project, tenant } = await this.scope.resolve(userId, params);
    const doc = await this.findDoc(tenant, project.id, params.devDocId);
    const rows = await tenant.devDocExternalLink.findMany({
      where: { devDocId: doc.id },
      select: EXTERNAL_SELECT,
      orderBy: { createdAt: 'asc' },
    });
    const pullRequests = await readPullRequests(
      tenant,
      project.id,
      rows.map(({ url }) => url),
    );
    return { items: rows.map((row) => toExternalLink(row, doc, pullRequests)) };
  }

  /** PR · 이슈 URL을 붙인다. 같은 URL이면 있는 것을 돌려준다. 다른 레포면 otherRepository로 경고만 한다 */
  async addExternalLink(
    userId: string,
    params: DevDocParam,
    input: AddDevDocExternalLinkInput,
  ): Promise<DevDocExternalLink> {
    const context = await this.scope.resolve(userId, params, 'document.edit');
    const { actor, project, tenant } = context;
    const doc = await this.findDoc(tenant, project.id, params.devDocId);
    const parsed = parseGitHubLink(input.url)!;
    const registered = await tenant.projectRepository.findFirst({
      where: {
        projectId: project.id,
        owner: parsed.owner,
        name: parsed.name,
        deletedAt: null,
      },
      select: { id: true },
    });
    const row = await tenant.devDocExternalLink.upsert({
      where: { devDocId_url: { devDocId: doc.id, url: parsed.url } },
      update: {},
      create: {
        workspaceId: actor.workspaceId,
        devDocId: doc.id,
        projectRepositoryId: registered?.id ?? null,
        createdBy: actor.userId,
        ...externalFields(parsed),
      },
      select: EXTERNAL_SELECT,
    });
    this.publish(context, doc.id);
    this.pullRequests.fillLater(
      {
        workspaceId: actor.workspaceId,
        projectId: project.id,
        urls: [row.url],
      },
      () => this.publish(context, doc.id),
    );
    return toExternalLink(
      row,
      doc,
      await readPullRequests(tenant, project.id, [row.url]),
    );
  }

  async removeExternalLink(
    userId: string,
    params: DevDocExternalLinkParam,
  ): Promise<void> {
    const context = await this.scope.resolve(userId, params, 'document.edit');
    const { project, tenant } = context;
    const doc = await this.findDoc(tenant, project.id, params.devDocId);
    const { count } = await tenant.devDocExternalLink.deleteMany({
      where: { id: params.linkId, devDocId: doc.id },
    });
    if (count === 0) {
      throw notFoundError(LINK_NOT_FOUND);
    }
    this.publish(context, doc.id);
  }

  /** 외부 링크를 붙이거나 떼면 속성 변경과 같은 dev_doc SSE로 패널을 다시 읽게 한다(W11 결정 2) */
  private publish({ actor, project }: DevDocContext, devDocId: string): void {
    this.events.publish(
      actor.workspaceId,
      devDocChanged(project.id, devDocId, SseOp.enum.updated),
    );
  }

  private async findDoc(
    tenant: TenantClient,
    projectId: string,
    devDocId: string,
  ): Promise<DocRow> {
    const row = await tenant.devDoc.findFirst({
      where: { id: devDocId, projectId, deletedAt: null },
      select: {
        id: true,
        fileName: true,
        branch: {
          select: {
            repository: {
              select: { owner: true, name: true, deletedAt: true },
            },
          },
        },
      },
    });
    if (!row) {
      throw notFoundError(DEV_DOC_NOT_FOUND);
    }
    const repository = row.branch?.repository;
    return {
      id: row.id,
      fileName: row.fileName,
      repository:
        repository && repository.deletedAt === null
          ? repositoryOf(repository)
          : null,
    };
  }
}

function externalFields(parsed: ParsedGitHubLink) {
  const repository = repositoryOf(parsed);
  return {
    kind: parsed.kind,
    url: parsed.url,
    repository,
    number: parsed.number,
    title: `${repository}#${parsed.number}`,
  };
}
