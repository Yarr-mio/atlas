import { Inject, Injectable } from '@nestjs/common';
import {
  type ContractDoc,
  type ContractDocList,
  type ContractItem,
  ContractKind,
  DevDocKind,
  DocumentVariant,
  type ProjectParam,
  type StoredAnchorKind,
} from '@polaris/schema';
import { Database } from '@/infra/prisma/index.ts';
import { ProjectService } from '@/modules/project/project.service.ts';
import { WorkspaceAccess } from '@/modules/workspace/workspace-access.service.ts';

/** 엔드포인트 · 테이블이 든 고정 문서 */
const CONTRACT_DOC_KINDS = [DevDocKind.enum.api_spec, DevDocKind.enum.erd];

const DOCUMENT_SELECT = {
  id: true,
  devDoc: {
    select: {
      id: true,
      title: true,
      assignees: {
        orderBy: { userId: 'asc' },
        select: {
          member: { select: { user: { select: { id: true, name: true } } } },
        },
      },
    },
  },
  anchors: {
    where: { kind: { in: ContractKind.options } },
    orderBy: { label: 'asc' },
    select: {
      itemKey: true,
      kind: true,
      label: true,
      contentHash: true,
      deleted: true,
    },
  },
} as const;

interface AnchorRow {
  itemKey: string;
  kind: StoredAnchorKind;
  label: string;
  contentHash: string | null;
  deleted: boolean;
}

interface DocumentRow {
  id: string;
  devDoc: {
    id: string;
    title: string;
    assignees: { member: { user: { id: string; name: string } } }[];
  } | null;
  anchors: AnchorRow[];
}

function toItem({ kind, contentHash, ...row }: AnchorRow): ContractItem[] {
  const contractKind = ContractKind.safeParse(kind);
  return contractKind.success && contentHash !== null
    ? [{ ...row, kind: contractKind.data, contentHash }]
    : [];
}

function toDoc({ id, devDoc, anchors }: DocumentRow): ContractDoc[] {
  return devDoc
    ? [
        {
          documentId: id,
          devDocId: devDoc.id,
          title: devDoc.title,
          owners: devDoc.assignees.map(({ member: { user } }) => ({
            userId: user.id,
            name: user.name,
          })),
          items: anchors.flatMap(toItem),
        },
      ]
    : [];
}

/**
 * FR · 화면에 이을 엔드포인트 · 테이블(CD-8). 프로젝트의 API 명세 · ERD는 한 장씩이라 한 번에 준다.
 * 지운 항목도 이름과 함께 주어 이미 이은 칩이 "대상 삭제됨"으로 남는다
 */
@Injectable()
export class ContractTargetService {
  private readonly db: Database;
  private readonly access: WorkspaceAccess;
  private readonly projects: ProjectService;

  constructor(
    @Inject(Database) db: Database,
    @Inject(WorkspaceAccess) access: WorkspaceAccess,
    @Inject(ProjectService) projects: ProjectService,
  ) {
    this.db = db;
    this.access = access;
    this.projects = projects;
  }

  async list(
    userId: string,
    { ws, projectKey }: ProjectParam,
  ): Promise<ContractDocList> {
    const actor = await this.access.actorFor(ws, userId);
    const project = await this.projects.find(actor, projectKey);
    const documents = await this.db
      .tenant(actor.workspaceId)
      .document.findMany({
        where: {
          projectId: project.id,
          deletedAt: null,
          variant: DocumentVariant.enum.structured,
          devDoc: { kind: { in: CONTRACT_DOC_KINDS }, deletedAt: null },
        },
        orderBy: { devDoc: { kind: 'asc' } },
        select: DOCUMENT_SELECT,
      });
    return { docs: documents.flatMap(toDoc) };
  }
}
