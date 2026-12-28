import { Inject, Injectable } from '@nestjs/common';
import {
  checkDocument,
  diffFixedDoc,
  diffItems,
  diffMarkdownSections,
  selectMarkdown,
  textWithoutNul,
} from '@polaris/doc-model';
import {
  AgentGrantType,
  type DocumentChangeSummary,
  type DocumentContent,
  type FixedDevDocKind,
} from '@polaris/schema';
import * as Y from 'yjs';
import type { Prisma } from '@/infra/prisma/index.ts';
import { devDocHistoryAdded, RealtimeBus } from '@/infra/realtime/index.ts';
import type {
  DocumentStoreStep,
  StoreInput,
  StoreStepInput,
  StoreTx,
} from '@/modules/document/document-store-steps.ts';
import {
  HISTORY_JUDGE,
  type HistoryJudge,
} from '@/modules/history/records-history.ts';

interface CombinedActor {
  userId: string;
  viaGrantId: string | null;
}

function viaNameOf(grant: {
  grantType: AgentGrantType;
  clientName: string | null;
  name: string;
}): string {
  return grant.grantType === AgentGrantType.enum.pat
    ? grant.name
    : (grant.clientName ?? grant.name);
}

async function resolveViaNames(
  tx: StoreTx,
  actors: readonly CombinedActor[],
): Promise<Map<string, string>> {
  const grantIds = [
    ...new Set(
      actors
        .map((actor) => actor.viaGrantId)
        .filter((id): id is string => id !== null),
    ),
  ];
  if (grantIds.length === 0) {
    return new Map();
  }
  const grants = await tx.agentGrant.findMany({
    where: { id: { in: grantIds } },
    select: { id: true, grantType: true, name: true, clientName: true },
  });
  return new Map(grants.map((grant) => [grant.id, viaNameOf(grant)]));
}

function combineActors(input: StoreStepInput): CombinedActor[] {
  const byUser = new Map<string, CombinedActor>();
  for (const userId of input.authors) {
    byUser.set(userId, { userId, viaGrantId: null });
  }
  const metaActor = input.meta?.actor;
  if (metaActor) {
    const existing = byUser.get(metaActor.userId);
    byUser.set(metaActor.userId, {
      userId: metaActor.userId,
      viaGrantId: metaActor.viaGrantId ?? existing?.viaGrantId ?? null,
    });
  }
  return [...byUser.values()];
}

function decoded<T>(state: Uint8Array, read: (doc: Y.Doc) => T): T {
  const doc = new Y.Doc();
  Y.applyUpdate(doc, state);
  const value = read(doc);
  doc.destroy();
  return value;
}

/** 직전에 저장된 상태의 JSON. 지금 구조로 읽을 수 없으면 처음 저장처럼 본다 */
function contentOf(state: Uint8Array | null): DocumentContent | null {
  if (!state) {
    return null;
  }
  const check = decoded(state, (doc) => checkDocument(doc));
  return check.ok ? check.content : null;
}

/** 미저장 사람 편집이 함께 커밋될 때는 라이브 스냅샷 대신 DB 직전 저장본과 비교해야 한다 */
function canReusePreviousContent(input: StoreInput): boolean {
  return (
    input.meta?.previousContent !== undefined && input.authors.length === 0
  );
}

/** 호출자가 미리 넘긴 직전 문서 내용이 있고 미저장 편집이 없을 때만 DB 바이트를 다시 풀지 않는다 */
function resolvePreviousContent(input: StoreStepInput): DocumentContent | null {
  if (canReusePreviousContent(input)) {
    return input.meta?.previousContent ?? null;
  }
  return contentOf(input.previousState);
}

function previousMarkdownOf(input: StoreStepInput): string | null {
  if (canReusePreviousContent(input)) {
    const previousContent = input.meta?.previousContent;
    return previousContent
      ? textWithoutNul(previousContent.markdown ?? '')
      : null;
  }
  return input.previousState
    ? textWithoutNul(decoded(input.previousState, selectMarkdown))
    : null;
}

/**
 * Markdown 개발 문서: 절(H2) 단위 비교(D-12).
 * 작성자 없는 첫 저장은 서버가 템플릿을 채운 시작점이라 이력으로 남기지 않는다(#268 덧붙임)
 */
function markdownSummary(
  input: StoreStepInput,
  markdown: string,
): DocumentChangeSummary | null {
  const previous = previousMarkdownOf(input);
  const hasActor = input.authors.length > 0 || input.meta?.actor !== undefined;
  if (previous === null && !hasActor) {
    return null;
  }
  const sections = diffMarkdownSections(previous ?? '', markdown);
  return sections.length === 0 ? null : { items: [], sections };
}

/** 공통 고정 문서(CM-6): 바뀐 anchor + 설명 글(아키텍처 · 환경)의 바뀐 절 */
function fixedDocSummary(
  input: StoreStepInput,
  kind: FixedDevDocKind,
): DocumentChangeSummary | null {
  const { content } = input;
  const previous = resolvePreviousContent(input);
  const items = diffFixedDoc(previous, content, kind);
  const sections = diffMarkdownSections(
    previous?.markdown ?? '',
    content.markdown ?? '',
  );
  return items.length + sections.length === 0 ? null : { items, sections };
}

/** 구조화 문서: 항목(anchor) 단위 비교 */
function itemSummary(input: StoreStepInput): DocumentChangeSummary | null {
  const items = diffItems(resolvePreviousContent(input), input.content);
  return items.length === 0 ? null : { items, sections: [] };
}

function summaryOf(input: StoreStepInput): DocumentChangeSummary | null {
  const { target, content } = input;
  if (target.fixedKind) {
    return fixedDocSummary(input, target.fixedKind);
  }
  return content.markdown === undefined
    ? itemSummary(input)
    : markdownSummary(input, content.markdown);
}

/** 이력 대상이 아닌 문서라도 기록할 저장인지: 역연산이 있는 바로 반영 · 에이전트의 되돌리기 */
function mustRecord({ meta }: StoreInput): boolean {
  return meta?.inverseOps !== undefined || meta?.keepRecord === true;
}

/** 저장 트랜잭션의 L2 단계(W03-05 · W11-06): 직전 저장과 비교한 요약 + 작성자 기록, 커밋 뒤 SSE */
@Injectable()
export class HistoryStep implements DocumentStoreStep {
  readonly name = 'history';
  private readonly judge: HistoryJudge;
  private readonly bus: RealtimeBus;

  constructor(
    @Inject(HISTORY_JUDGE) judge: HistoryJudge,
    @Inject(RealtimeBus) bus: RealtimeBus,
  ) {
    this.judge = judge;
    this.bus = bus;
  }

  needsPreviousState(input: StoreInput): boolean {
    if (canReusePreviousContent(input)) {
      return false;
    }
    return this.judge(input.target) || mustRecord(input);
  }

  async run(input: StoreStepInput, tx: StoreTx): Promise<void> {
    const isHistoryDoc = this.judge(input.target);
    if (!isHistoryDoc && !mustRecord(input)) {
      return;
    }
    const summary = isHistoryDoc
      ? summaryOf(input)
      : (summaryOf(input) ?? { items: [], sections: [] });
    if (summary === null) {
      return;
    }
    await this.writeChangeRecord(input, summary, tx);
  }

  private async writeChangeRecord(
    input: StoreStepInput,
    summary: DocumentChangeSummary,
    tx: StoreTx,
  ): Promise<void> {
    const { workspaceId, documentId } = input.target;
    const actors = combineActors(input);
    const change = await tx.documentChange.create({
      data: { workspaceId, documentId, summary },
    });
    if (actors.length > 0) {
      const viaNames = await resolveViaNames(tx, actors);
      await tx.documentChangeActor.createMany({
        data: actors.map((actor) => ({
          workspaceId,
          changeId: change.id,
          userId: actor.userId,
          viaGrantId: actor.viaGrantId,
          viaClientName: actor.viaGrantId
            ? (viaNames.get(actor.viaGrantId) ?? null)
            : null,
        })),
      });
    }
    if (input.meta?.inverseOps) {
      await tx.documentChangeInverse.create({
        data: {
          workspaceId,
          documentId,
          changeId: change.id,
          inverseOpsJson: input.meta.inverseOps as Prisma.InputJsonValue,
        },
      });
    }
    input.meta?.onChangeCreated?.(change.id);
  }

  /** 이력을 남기는 문서의 저장마다 알린다. 받는 쪽은 그 문서의 이력만 다시 읽는다 */
  afterCommit({ target }: StoreInput): void {
    if (this.judge(target)) {
      this.bus.publish(
        target.workspaceId,
        devDocHistoryAdded(target.projectId, target.documentId),
      );
    }
  }
}
