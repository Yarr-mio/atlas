import { ROLES } from '@polaris/policy';
import {
  AnchorKind,
  DevBranchStatus,
  DevDocCategory,
  DevDocExternalLinkKind,
  DevDocKind,
  DocumentVariant,
  LinkKind,
  LinkOrigin,
  PlanningKind,
  RepositorySource,
  WorkspaceRole as SchemaWorkspaceRole,
} from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import {
  AnchorKind as AnchorKindEnum,
  DevBranchStatus as DevBranchStatusEnum,
  DevDocCategory as DevDocCategoryEnum,
  DevDocExternalLinkKind as DevDocExternalLinkKindEnum,
  DevDocKind as DevDocKindEnum,
  DocumentType,
  DocumentVariant as DocumentVariantEnum,
  LinkKind as LinkKindEnum,
  LinkOrigin as LinkOriginEnum,
  RepositorySource as RepositorySourceEnum,
  WorkspaceRole,
} from '@/infra/prisma/generated/enums.ts';

describe('Prisma enum ↔ 공유 상수 (ERD E-6)', () => {
  it('WorkspaceRole = policy ROLES', () => {
    expect(Object.values(WorkspaceRole)).toEqual([...ROLES]);
  });

  it('schema WorkspaceRole = policy ROLES', () => {
    expect(SchemaWorkspaceRole.options).toEqual([...ROLES]);
  });

  it('DocumentType = schema PlanningKind + 개발 문서 본문', () => {
    expect(Object.values(DocumentType)).toEqual([
      ...PlanningKind.options,
      'dev_doc',
    ]);
  });

  it('개발 문서 enum = schema', () => {
    expect(Object.values(RepositorySourceEnum)).toEqual(
      RepositorySource.options,
    );
    expect(Object.values(DevBranchStatusEnum)).toEqual(DevBranchStatus.options);
    expect(Object.values(DevDocKindEnum)).toEqual(DevDocKind.options);
    expect(Object.values(DevDocCategoryEnum)).toEqual(DevDocCategory.options);
    expect(Object.values(DocumentVariantEnum)).toEqual(DocumentVariant.options);
    expect(Object.values(DevDocExternalLinkKindEnum)).toEqual(
      DevDocExternalLinkKind.options,
    );
  });

  it('AnchorKind · LinkKind · LinkOrigin = schema', () => {
    expect(Object.values(AnchorKindEnum)).toEqual(AnchorKind.options);
    expect(Object.values(LinkKindEnum)).toEqual(LinkKind.options);
    expect(Object.values(LinkOriginEnum)).toEqual(LinkOrigin.options);
  });
});
