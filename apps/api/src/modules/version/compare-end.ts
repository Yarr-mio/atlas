import {
  DOC_SCHEMA_VERSION,
  type DocumentContent,
  type PlanningKind,
  VERSION_NOW,
  type VersionCompareEnd,
  type VersionSide,
} from '@polaris/schema';
import { notFoundError } from '@/common/errors/app-error.ts';
import type { TenantClient } from '@/infra/prisma/index.ts';
import { stateContent } from '@/modules/version/state-content.ts';

const VERSION_NOT_FOUND = '버전을 찾을 수 없습니다.';

const EMPTY_CONTENT: DocumentContent = {
  meta: { schemaVersion: DOC_SCHEMA_VERSION },
  items: {},
  links: {},
};

export interface CompareDocument {
  id: string;
  type: PlanningKind;
}

export interface CompareEnd {
  end: VersionCompareEnd;
  content: DocumentContent;
}

async function nowEnd(
  tenant: TenantClient,
  document: CompareDocument,
): Promise<CompareEnd> {
  const saved = await tenant.documentContent.findUnique({
    where: { documentId: document.id },
    select: { state: true },
  });
  return {
    end: { versionId: null, label: null },
    content: saved ? stateContent(saved.state, document.type) : EMPTY_CONTENT,
  };
}

async function tagEnd(
  tenant: TenantClient,
  document: CompareDocument,
  versionId: string,
): Promise<CompareEnd> {
  const version = await tenant.documentVersion.findFirst({
    where: { id: versionId, documentId: document.id },
    select: { id: true, label: true, state: true },
  });
  if (!version) {
    throw notFoundError(VERSION_NOT_FOUND);
  }
  return {
    end: { versionId: version.id, label: version.label },
    content: stateContent(version.state, document.type),
  };
}

/**
 * 비교 한쪽의 문서 JSON(저장 L3 "두 버전 비교"): 태그는 그 버전 복사본, 지금은 document_content.
 * 다른 문서의 버전 id는 없는 버전과 같은 404다. 한 번도 저장 안 된 지금은 빈 문서다
 */
export function readCompareEnd(
  tenant: TenantClient,
  document: CompareDocument,
  side: VersionSide,
): Promise<CompareEnd> {
  return side === VERSION_NOW
    ? nowEnd(tenant, document)
    : tagEnd(tenant, document, side);
}
