import { Inject, Injectable } from '@nestjs/common';
import {
  type ArchitectureEditOp,
  DevDocKind,
  type EnvironmentEditOp,
  type ErdEditOp,
  type FixedDevDocKind,
  type ProjectParam,
} from '@polaris/schema';
import type * as Y from 'yjs';
import { applyArchitectureOps } from '@/modules/dev-doc/architecture-agent-ops.ts';
import { DevDocScope } from '@/modules/dev-doc/dev-doc-scope.ts';
import { applyEnvironmentOps } from '@/modules/dev-doc/environment-agent-ops.ts';
import { applyErdOps } from '@/modules/dev-doc/erd-agent-ops.ts';
import { commitFixedDoc } from '@/modules/dev-doc/fixed-doc-commit.ts';
import {
  type FixedOpsResult,
  tryOnCopy,
} from '@/modules/dev-doc/fixed-doc-op-run.ts';
import { DocWriteMutex } from '@/modules/document/doc-write-mutex.ts';
import { LiveDocuments } from '@/modules/document/live-documents.ts';

export interface FixedDocEditRequest<Op> {
  userId: string;
  params: ProjectParam;
  viaGrantId: string;
  baseRev?: string;
  ops: readonly Op[];
}

/** ERD · 아키텍처 개요 · 환경 배포의 에이전트 쓰기(W14-11). API 명세는 DevDocAgentWriteService가 맡는다 */
@Injectable()
export class FixedDocAgentWriteService {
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

  editErd(req: FixedDocEditRequest<ErdEditOp>) {
    return this.edit(DevDocKind.enum.erd, req, applyErdOps);
  }

  editArchitecture(req: FixedDocEditRequest<ArchitectureEditOp>) {
    return this.edit(DevDocKind.enum.architecture, req, applyArchitectureOps);
  }

  editEnvironment(req: FixedDocEditRequest<EnvironmentEditOp>) {
    return this.edit(DevDocKind.enum.environment, req, applyEnvironmentOps);
  }

  private async edit<Op>(
    kind: FixedDevDocKind,
    { ops, baseRev, ...req }: FixedDocEditRequest<Op>,
    apply: (doc: Y.Doc, ops: readonly Op[]) => FixedOpsResult,
  ) {
    const { scope, live, mutex } = this;
    const saved = await commitFixedDoc(
      { scope, live, mutex },
      { ...req, baseRev, kind },
      (doc) => {
        tryOnCopy(doc, (copy) => apply(copy, ops));
        const { items, inverseOps } = apply(doc, ops);
        return { payload: { items }, inverseOps };
      },
    );
    // 읽은 rev로 잠그지 않은 수정에는 AI가 모르는 변경이 섞였을 수 있다. 그 rev를 주면 다음 문서 전체 잠금을 통과한다(#439)
    return { ...saved, rev: baseRev === undefined ? null : saved.rev };
  }
}
