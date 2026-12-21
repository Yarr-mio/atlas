import { Inject, Injectable } from '@nestjs/common';
import {
  fillMarkdownTemplate,
  hasIaNodes,
  hasPrd,
  seedFlow,
  seedIa,
  seedPrd,
} from '@polaris/doc-model';
import {
  DEV_DOC_DOCUMENT_TYPE,
  type DevDocCategory,
  DocumentVariant,
  PlanningKind,
  type PrdInfo,
} from '@polaris/schema';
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
 * 빈 문서 틀을 채운다(C21 · C22 · C24). 처음 불러올 때(R-6) PRD에 문서 정보 처음 값을 넣는다(PRD-2):
 * 제품명 = 프로젝트 이름, 작성자 = 프로젝트를 만든 사람(문서는 프로젝트와 함께 생긴다), 작성일 = 만든 날.
 * IA에는 프로젝트 이름의 최상위 항목 하나를 둔다(IA-1). 사용자 흐름은 "흐름 1"과 `시작` 단계(C24)
 */
@Injectable()
export class DocumentSeedService {
  private readonly db: Database;

  constructor(@Inject(Database) db: Database) {
    this.db = db;
  }

  /**
   * fresh: 저장된 상태 없이 처음 여는 문서. 개발 문서 사람용 템플릿을 채웠으면 true —
   * 부르는 쪽이 바로 저장해야 다음에 다시 불러올 때 또 채우지 않는다
   */
  async seed(
    target: StoreTarget,
    doc: Y.Doc,
    origin: unknown,
    fresh = false,
  ): Promise<boolean> {
    if (target.documentType === DEV_DOC_DOCUMENT_TYPE) {
      const category = fresh ? await this.humanCategory(target) : null;
      return category !== null && fillMarkdownTemplate(doc, category, origin);
    }
    if (target.documentType === PlanningKind.enum.flow) {
      seedFlow(doc, origin);
    }
    if (target.documentType === PlanningKind.enum.prd && !hasPrd(doc)) {
      seedPrd(doc, await this.initialPrdInfo(target), origin);
    }
    if (target.documentType === PlanningKind.enum.ia && !hasIaNodes(doc)) {
      seedIa(doc, await this.projectName(target), origin);
    }
    return false;
  }

  /** 사람용 버전이면 그 문서의 카테고리(D-4 템플릿). AI용 · 공통 문서는 null */
  private async humanCategory(
    target: StoreTarget,
  ): Promise<DevDocCategory | null> {
    const document = await this.db
      .tenant(target.workspaceId)
      .document.findUniqueOrThrow({
        where: { id: target.documentId },
        select: { variant: true, devDoc: { select: { category: true } } },
      });
    return document.variant === DocumentVariant.enum.human
      ? (document.devDoc?.category ?? null)
      : null;
  }

  private async projectName(target: StoreTarget): Promise<string> {
    const project = await this.db
      .tenant(target.workspaceId)
      .project.findUniqueOrThrow({
        where: { id: target.projectId },
        select: { name: true },
      });
    return project.name;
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
