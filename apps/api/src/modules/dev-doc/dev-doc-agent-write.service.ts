import { Inject, Injectable } from '@nestjs/common';
import { markdownSections, selectMarkdown } from '@polaris/doc-model';
import {
  DEV_DOC_DOCUMENT_TYPE,
  DevDocKind,
  type DevDocParam,
  type DocumentInverseOp,
  DocumentVariant,
  type MarkdownVariant,
  type ProjectParam,
} from '@polaris/schema';
import * as Y from 'yjs';
import {
  applyUpsertEndpoint,
  applyUpsertSchema,
  type UpsertEndpointInput,
  type UpsertSchemaInput,
} from '@/modules/dev-doc/api-spec-agent-ops.ts';
import {
  commitApiSpecToLive,
  commitMarkdownToLive,
} from '@/modules/dev-doc/dev-doc-agent-commit.ts';
import {
  assertBaseRev,
  currentRevOf,
  ensureMarkdownChild,
  loadEditableDevDoc,
  replaceMarkdown,
  validateClone,
} from '@/modules/dev-doc/dev-doc-agent-write-helpers.ts';
import { DevDocScope } from '@/modules/dev-doc/dev-doc-scope.ts';
import { fillFixedDevDocs } from '@/modules/dev-doc/fixed-dev-docs.ts';
import {
  applyMarkdownEdit,
  type MarkdownEditOp,
} from '@/modules/dev-doc/markdown-edit.ts';
import { DocWriteMutex } from '@/modules/document/doc-write-mutex.ts';
import { LiveDocuments } from '@/modules/document/live-documents.ts';

export interface EditDevDocPayload extends MarkdownEditOp {
  variant?: MarkdownVariant;
  baseRev?: string;
}

/** 개발 · 공통 문서 에이전트 쓰기(사본 Y.Doc 검증 · H2 잠금 · viaGrantId · 역연산 저장, W14-04) */
@Injectable()
export class DevDocAgentWriteService {
  private readonly scope: DevDocScope;
  private readonly live: LiveDocuments;
  private readonly mutex: DocWriteMutex;

  constructor(
    @Inject(DevDocScope) scope: DevDocScope,
    @Inject(LiveDocuments) live: LiveDocuments,
    @Inject(DocWriteMutex) mutex: DocWriteMutex,
  ) {
    this.scope = scope;
    this.live = live;
    this.mutex = mutex;
  }

  async writeInitialMarkdown(
    userId: string,
    params: DevDocParam,
    input: { markdown: string; variant?: MarkdownVariant },
    viaGrantId: string,
  ) {
    const { actor, project, tenant } = await this.scope.resolve(
      userId,
      params,
      'document.edit',
    );
    const variant = input.variant ?? DocumentVariant.enum.human;
    const child = await ensureMarkdownChild(
      tenant,
      {
        workspaceId: actor.workspaceId,
        projectId: project.id,
        userId: actor.userId,
        devDocId: params.devDocId,
      },
      variant,
    );
    const written = await this.mutex.run(child.id, () =>
      commitMarkdownToLive(this.live, {
        workspaceId: actor.workspaceId,
        projectId: project.id,
        documentId: child.id,
        userId: actor.userId,
        viaGrantId,
        nextMarkdown: input.markdown,
        inverseOp: {
          kind: 'markdown_replace',
          before: '',
          after: input.markdown,
        },
      }),
    );
    return { documentId: child.id, variant, ...written };
  }

  async editMarkdown(
    userId: string,
    params: DevDocParam,
    input: EditDevDocPayload,
    viaGrantId: string,
  ) {
    const { actor, project, tenant } = await this.scope.resolve(
      userId,
      params,
      'document.edit',
    );
    const { devDocId, child } = await loadEditableDevDoc(
      tenant,
      project.id,
      params.devDocId,
      input.variant,
    );
    const variant = (child.variant ??
      DocumentVariant.enum.human) as MarkdownVariant;

    return this.mutex.run(child.id, async () => {
      const openDoc = this.live.open(child.id);
      const revNow = currentRevOf(
        openDoc,
        child.content?.contentHash ?? null,
        child.content?.state ?? null,
        DEV_DOC_DOCUMENT_TYPE,
      );
      assertBaseRev(input.baseRev, revNow);
      const currentMd = openDoc
        ? selectMarkdown(openDoc)
        : (child.content?.markdown ?? '');
      const { nextMarkdown, inverseOp } = applyMarkdownEdit(currentMd, input);
      const state = openDoc
        ? Y.encodeStateAsUpdate(openDoc)
        : child.content?.state;
      validateClone(state, DEV_DOC_DOCUMENT_TYPE, (clone) =>
        replaceMarkdown(clone, nextMarkdown),
      );
      const written = await commitMarkdownToLive(this.live, {
        workspaceId: actor.workspaceId,
        projectId: project.id,
        documentId: child.id,
        userId: actor.userId,
        viaGrantId,
        nextMarkdown,
        inverseOp,
      });
      return {
        devDocId,
        documentId: child.id,
        variant,
        ...written,
        sections: markdownSections(nextMarkdown).map((s, index) => ({
          index,
          title: s.title,
          heading: s.heading,
        })),
      };
    });
  }

  upsertEndpoint(
    userId: string,
    params: ProjectParam,
    input: UpsertEndpointInput & { baseRev?: string },
    viaGrantId: string,
  ) {
    return this.mutateApiSpec(
      { userId, params, baseRev: input.baseRev, viaGrantId },
      (doc) => {
        const res = applyUpsertEndpoint(doc, input);
        return {
          payload: { mode: res.mode, endpointId: res.endpointId },
          inverseOps: res.inverseOps,
        };
      },
    );
  }

  upsertSchema(
    userId: string,
    params: ProjectParam,
    input: UpsertSchemaInput & { baseRev?: string },
    viaGrantId: string,
  ) {
    return this.mutateApiSpec(
      { userId, params, baseRev: input.baseRev, viaGrantId },
      (doc) => {
        const res = applyUpsertSchema(doc, input);
        return {
          payload: { mode: res.mode, schemaId: res.schemaId },
          inverseOps: res.inverseOps,
        };
      },
    );
  }

  private async mutateApiSpec<T extends object>(
    req: {
      userId: string;
      params: ProjectParam;
      baseRev: string | undefined;
      viaGrantId: string;
    },
    mutate: (doc: Y.Doc) => { payload: T; inverseOps: DocumentInverseOp[] },
  ) {
    const { actor, project, tenant } = await this.scope.resolve(
      req.userId,
      req.params,
      'document.edit',
    );
    await fillFixedDevDocs(tenant, {
      workspaceId: actor.workspaceId,
      projectId: project.id,
    });
    const docRow = await tenant.document.findFirstOrThrow({
      where: {
        projectId: project.id,
        deletedAt: null,
        variant: DocumentVariant.enum.structured,
        devDoc: { kind: DevDocKind.enum.api_spec },
      },
      select: {
        id: true,
        content: { select: { state: true, contentHash: true } },
      },
    });
    return this.mutex.run(docRow.id, () =>
      commitApiSpecToLive(
        this.live,
        {
          workspaceId: actor.workspaceId,
          projectId: project.id,
          documentId: docRow.id,
          userId: actor.userId,
          viaGrantId: req.viaGrantId,
          baseRev: req.baseRev,
          dbState: docRow.content?.state ?? null,
          dbHash: docRow.content?.contentHash ?? null,
        },
        mutate,
      ),
    );
  }
}
