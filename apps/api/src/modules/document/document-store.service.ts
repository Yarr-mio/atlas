import { Inject, Injectable, Logger } from '@nestjs/common';
import { checkDocument, projectFixedDoc } from '@polaris/doc-model';
import { setTimeout as sleep } from 'node:timers/promises';
import * as Y from 'yjs';
import { Database } from '@/infra/prisma/index.ts';
import type { StoreTarget } from '@/modules/document/collab-context.ts';
import { documentHash } from '@/modules/document/document-hash.ts';
import {
  DOCUMENT_STORE_STEPS,
  type DocumentStoreSteps,
  STORE_SLOTS,
  type StoreInput,
  type StoreMeta,
  type StoreStepInput,
  type StoreTx,
} from '@/modules/document/document-store-steps.ts';
import { contentHash } from '@/modules/projection/content-hash.ts';
import { ChangeAuthors } from '@/modules/history/change-authors.ts';

/** Hocuspocus는 저장 실패를 다시 시도하지 않는다(저장 노트 "서버 측 쓰기 · 저장 규칙") */
const STORE_ATTEMPTS = 3;
const RETRY_DELAY_MS = 200;

/** 문서 내용과 같은 트랜잭션에 함께 쓰는 일(복원 기록 · 알림). 저장을 다시 시도하면 다시 불린다 */
export type StoreRecord = (tx: StoreTx) => Promise<void>;

export type StoreResult = { ok: true } | { ok: false; paths: string[] };

/** 저장 트랜잭션 틀(onStoreDocument): Zod 검증 → [상태 · 내용 해시 저장 → 투영 → L2] 한 트랜잭션 */
@Injectable()
export class DocumentStoreService {
  private readonly logger = new Logger(DocumentStoreService.name);
  private readonly db: Database;
  private readonly steps: DocumentStoreSteps;
  private readonly authors: ChangeAuthors;

  constructor(
    @Inject(Database) db: Database,
    @Inject(DOCUMENT_STORE_STEPS) steps: DocumentStoreSteps,
    @Inject(ChangeAuthors) authors: ChangeAuthors,
  ) {
    this.db = db;
    this.steps = steps;
    this.authors = authors;
  }

  /** 다음 저장의 작성자로 모은다(L2) */
  noteAuthor(documentId: string, userId: string): void {
    this.authors.add(documentId, userId);
  }

  /** 마지막으로 저장한 뒤 들어온 편집이 있는지. 저장이 실패한 편집도 남아 있다 */
  hasUnsavedEdits(documentId: string): boolean {
    return this.authors.has(documentId);
  }

  /** 문서를 내리면 저장하지 못한 작성자를 버린다(검증 실패로 남은 작성자가 메모리에 쌓이지 않게) */
  forgetAuthors(documentId: string): void {
    this.authors.take(documentId);
  }

  /**
   * 검증에 실패하면 저장 · 투영하지 않고 마지막 정상 상태를 둔다(S-6 안전망).
   * 모은 작성자는 여기서 꺼내고, 다시 시도까지 끝내 실패하면 되돌린다.
   * record가 있으면 같은 트랜잭션 끝에 함께 쓴다
   */
  async store(
    target: StoreTarget,
    doc: Y.Doc,
    record?: StoreRecord,
    meta?: StoreMeta,
  ): Promise<StoreResult> {
    const check = checkDocument(doc, target.fixedKind ?? target.documentType);
    if (!check.ok) {
      return check;
    }
    const input: StoreInput = {
      target,
      content: check.content,
      fixedAnchors: target.fixedKind
        ? projectFixedDoc(check.content, target.fixedKind, contentHash)
        : [],
      state: new Uint8Array(Y.encodeStateAsUpdate(doc)),
      authors: this.authors.take(target.documentId),
      meta,
    };
    const hash = documentHash(input.content);
    try {
      await this.withRetry(target, () => this.commit(input, hash, record));
    } catch (error) {
      this.authors.restore(target.documentId, input.authors);
      throw error;
    }
    input.meta?.onStored?.({ contentHash: hash });
    this.afterCommit(input);
    return { ok: true };
  }

  private async withRetry(
    target: StoreTarget,
    run: () => Promise<void>,
  ): Promise<void> {
    for (let attempt = 1; ; attempt += 1) {
      try {
        await run();
        return;
      } catch (error) {
        if (attempt >= STORE_ATTEMPTS) {
          throw error;
        }
        this.logger.warn(
          `문서 ${target.documentId} 저장 실패, 다시 시도(${attempt}/${STORE_ATTEMPTS})`,
        );
        await sleep(RETRY_DELAY_MS * attempt);
      }
    }
  }

  private requiresPreviousState(input: StoreInput): boolean {
    return STORE_SLOTS.some((slot) =>
      this.steps[slot].some(
        (step) => step.needsPreviousState?.(input) === true,
      ),
    );
  }

  private commit(
    input: StoreInput,
    contentHash: string,
    record?: StoreRecord,
  ): Promise<void> {
    const { workspaceId, documentId } = input.target;
    const needPrevious = this.requiresPreviousState(input);
    const row = {
      state: input.state,
      contentHash,
      schemaVersion: input.content.meta.schemaVersion,
      size: input.state.byteLength,
      markdown: input.content.markdown ?? null,
    };
    return this.db.tenant(workspaceId).$transaction(async (tx) => {
      const previous = needPrevious
        ? await tx.documentContent.findUnique({
            where: { documentId },
            select: { state: true },
          })
        : null;
      await tx.documentContent.upsert({
        where: { documentId },
        create: { workspaceId, documentId, ...row },
        update: row,
      });
      await this.runSteps(
        { ...input, previousState: previous?.state ?? null },
        tx,
      );
      await record?.(tx);
    });
  }

  private afterCommit(input: StoreInput): void {
    for (const slot of STORE_SLOTS) {
      for (const step of this.steps[slot]) {
        step.afterCommit?.(input);
      }
    }
  }

  private async runSteps(input: StoreStepInput, tx: StoreTx): Promise<void> {
    for (const slot of STORE_SLOTS) {
      for (const step of this.steps[slot]) {
        await step.run(input, tx);
      }
    }
  }
}
