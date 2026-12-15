import { Inject, Injectable } from '@nestjs/common';
import { hasPrd, seedFlow, seedPrd } from '@polaris/doc-model';
import { PlanningKind, type PrdInfo } from '@polaris/schema';
import type * as Y from 'yjs';
import { Database } from '@/infra/prisma/index.ts';
import type { StoreTarget } from '@/modules/document/collab-context.ts';

/** 작성일 표기 기준 시간대(서비스 사용자 한국). 형식은 YYYY-MM-DD(C21) */
const WRITTEN_ON_TIME_ZONE = 'Asia/Seoul';
const WRITTEN_ON_LOCALE = 'en-CA';

export function writtenOn(date: Date): string {
  return new Intl.DateTimeFormat(WRITTEN_ON_LOCALE, {
    timeZone: WRITTEN_ON_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

/**
 * 빈 문서 틀을 채운다(C21). 처음 불러올 때(R-6) PRD에 문서 정보 처음 값을 넣는다(PRD-2):
 * 제품명 = 프로젝트 이름, 작성자 = 프로젝트를 만든 사람(문서는 프로젝트와 함께 생긴다), 작성일 = 만든 날.
 * 사용자 흐름은 "흐름 1"과 `시작` 단계(C24)
 */
@Injectable()
export class DocumentSeedService {
  private readonly db: Database;

  constructor(@Inject(Database) db: Database) {
    this.db = db;
  }

  async seed(target: StoreTarget, doc: Y.Doc, origin: unknown): Promise<void> {
    if (target.documentType === PlanningKind.enum.flow) {
      seedFlow(doc, origin);
      return;
    }
    if (target.documentType !== PlanningKind.enum.prd || hasPrd(doc)) {
      return;
    }
    seedPrd(doc, await this.initialPrdInfo(target), origin);
  }

  private async initialPrdInfo(target: StoreTarget): Promise<PrdInfo> {
    const document = await this.db
      .tenant(target.workspaceId)
      .document.findUniqueOrThrow({
        where: { id: target.documentId },
        select: {
          creator: { select: { name: true } },
          project: { select: { name: true, createdAt: true } },
        },
      });
    return {
      product: document.project.name,
      author: document.creator?.name ?? '',
      writtenOn: writtenOn(document.project.createdAt),
    };
  }
}
