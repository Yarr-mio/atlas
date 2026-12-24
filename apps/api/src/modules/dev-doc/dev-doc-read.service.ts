import { Inject, Injectable } from '@nestjs/common';
import { checkDocument, markdownSections } from '@polaris/doc-model';
import {
  DEV_DOC_DOCUMENT_TYPE,
  type DevDocKind,
  type DevDocParam,
  DocumentVariant,
  type FixedDevDocKind,
  type FixedDocFilter,
  isFixedDevDocKind,
  type MarkdownVariant,
} from '@polaris/schema';
import { notFoundError } from '@/common/errors/app-error.ts';
import { devDocFrontmatter } from '@/modules/dev-doc/dev-doc-frontmatter.ts';
import { toProperties } from '@/modules/dev-doc/dev-doc-properties.service.ts';
import {
  devDocNotFound,
  DevDocScope,
} from '@/modules/dev-doc/dev-doc-scope.ts';
import {
  BRANCH_INCLUDE,
  PERSON_SELECT,
  toDevDocHead,
} from '@/modules/dev-doc/dev-doc-view.ts';
import { FixedDocReadService } from '@/modules/dev-doc/fixed-doc-read.service.ts';
import { documentHash } from '@/modules/document/document-hash.ts';
import { LiveDocuments } from '@/modules/document/live-documents.ts';

const VARIANT_NOT_FOUND = '이 문서에는 고른 본문이 없습니다.';

const READ_INCLUDE = {
  branch: { include: BRANCH_INCLUDE },
  assignees: { select: PERSON_SELECT, orderBy: { userId: 'asc' as const } },
  documents: {
    where: { deletedAt: null },
    select: {
      id: true,
      variant: true,
      updatedAt: true,
      content: {
        select: { markdown: true, contentHash: true, updatedAt: true },
      },
    },
  },
} as const;

type ReadDevDocRow = NonNullable<
  Awaited<ReturnType<DevDocReadService['loadRow']>>
>;
type ChildDoc = ReadDevDocRow['documents'][number];

export interface DevDocReadOptions {
  variant?: MarkdownVariant;
  filter?: FixedDocFilter;
}

export interface DevDocSectionSummary {
  index: number;
  title: string;
  heading: boolean;
}

export interface DevDocReading {
  devDocId: string;
  documentId: string | null;
  kind: DevDocKind;
  title: string;
  path: string;
  variant: DocumentVariant;
  rev: string | null;
  updatedAt: string | null;
  frontmatter: string | null;
  markdown: string;
  outlineOnly: boolean;
  sections: DevDocSectionSummary[];
}

function docUpdatedAt(doc: ChildDoc | undefined): string | null {
  const value = doc?.content?.updatedAt ?? doc?.updatedAt;
  return value ? value.toISOString() : null;
}

function resolveChildMarkdown(
  live: LiveDocuments,
  child: ChildDoc,
): { markdown: string; rev: string | null } {
  const openDoc = live.open(child.id);
  const checked = openDoc
    ? checkDocument(openDoc, DEV_DOC_DOCUMENT_TYPE)
    : null;
  if (checked?.ok && checked.content.markdown !== undefined) {
    return {
      markdown: checked.content.markdown,
      rev: documentHash(checked.content),
    };
  }
  return {
    markdown: child.content?.markdown ?? '',
    rev: child.content?.contentHash ?? null,
  };
}

function pickMarkdownChild(
  docs: readonly ChildDoc[],
  requested: MarkdownVariant | undefined,
): ChildDoc {
  if (requested !== undefined) {
    const exact = docs.find((doc) => doc.variant === requested);
    if (!exact) {
      throw notFoundError(VARIANT_NOT_FOUND);
    }
    return exact;
  }
  const preferred =
    docs.find((doc) => doc.variant === DocumentVariant.enum.agent) ??
    docs.find((doc) => doc.variant === DocumentVariant.enum.human);
  if (!preferred) {
    throw notFoundError(VARIANT_NOT_FOUND);
  }
  return preferred;
}

/** 개발/공통 문서 읽기(브랜치 Markdown · 공통 자유 · 공통 고정 문서 통합, MCP W14-03용) */
@Injectable()
export class DevDocReadService {
  private readonly scope: DevDocScope;
  private readonly live: LiveDocuments;
  private readonly fixedDocs: FixedDocReadService;

  constructor(
    @Inject(DevDocScope) scope: DevDocScope,
    @Inject(LiveDocuments) live: LiveDocuments,
    @Inject(FixedDocReadService) fixedDocs: FixedDocReadService,
  ) {
    this.scope = scope;
    this.live = live;
    this.fixedDocs = fixedDocs;
  }

  async readDevDoc(
    userId: string,
    params: DevDocParam,
    options: DevDocReadOptions = {},
  ): Promise<DevDocReading> {
    const { project, tenant } = await this.scope.resolve(userId, params);
    const row = await this.loadRow(tenant, project.id, params.devDocId);
    if (!row) {
      throw devDocNotFound();
    }
    if (isFixedDevDocKind(row.kind)) {
      return this.readFixed(userId, params, {
        row,
        kind: row.kind,
        filter: options.filter,
      });
    }
    return this.readMarkdown(project.key, row, options.variant);
  }

  private loadRow(
    tenant: Awaited<ReturnType<DevDocScope['resolve']>>['tenant'],
    projectId: string,
    devDocId: string,
  ) {
    return tenant.devDoc.findFirst({
      where: { id: devDocId, projectId, deletedAt: null },
      include: READ_INCLUDE,
    });
  }

  private async readFixed(
    userId: string,
    params: DevDocParam,
    target: {
      row: ReadDevDocRow;
      kind: FixedDevDocKind;
      filter?: FixedDocFilter;
    },
  ): Promise<DevDocReading> {
    const head = toDevDocHead(target.row);
    const reading = await this.fixedDocs.read(
      userId,
      { ws: params.ws, projectKey: params.projectKey },
      target.kind,
      target.filter,
    );
    const structured = target.row.documents.find(
      (doc) => doc.variant === DocumentVariant.enum.structured,
    );
    return {
      devDocId: target.row.id,
      documentId: structured?.id ?? null,
      kind: target.kind,
      title: head.title,
      path: head.path,
      variant: DocumentVariant.enum.structured,
      rev: structured?.content?.contentHash ?? null,
      updatedAt: docUpdatedAt(structured),
      frontmatter: null,
      markdown: reading.markdown,
      outlineOnly: reading.outlineOnly,
      sections: [],
    };
  }

  private readMarkdown(
    projectKey: string,
    row: ReadDevDocRow,
    requestedVariant?: MarkdownVariant,
  ): DevDocReading {
    const head = toDevDocHead(row);
    const child = pickMarkdownChild(row.documents, requestedVariant);
    const { markdown, rev } = resolveChildMarkdown(this.live, child);
    const sections = markdownSections(markdown).map((section, index) => ({
      index,
      title: section.title,
      heading: section.heading,
    }));
    return {
      devDocId: row.id,
      documentId: child.id,
      kind: row.kind,
      title: head.title,
      path: head.path,
      variant: child.variant ?? DocumentVariant.enum.human,
      rev,
      updatedAt: docUpdatedAt(child),
      frontmatter: devDocFrontmatter(projectKey, toProperties(row)),
      markdown,
      outlineOnly: false,
      sections,
    };
  }
}
