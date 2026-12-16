import { ROLES } from '@polaris/policy';
import {
  AnchorKind,
  LinkKind,
  LinkOrigin,
  PlanningKind,
  WorkspaceRole as SchemaWorkspaceRole,
} from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import {
  AnchorKind as AnchorKindEnum,
  DocumentType,
  LinkKind as LinkKindEnum,
  LinkOrigin as LinkOriginEnum,
  WorkspaceRole,
} from '@/infra/prisma/generated/enums.ts';

describe('Prisma enum ↔ 공유 상수 (ERD E-6)', () => {
  it('WorkspaceRole = policy ROLES', () => {
    expect(Object.values(WorkspaceRole)).toEqual([...ROLES]);
  });

  it('schema WorkspaceRole = policy ROLES', () => {
    expect(SchemaWorkspaceRole.options).toEqual([...ROLES]);
  });

  it('DocumentType = schema PlanningKind', () => {
    expect(Object.values(DocumentType)).toEqual(PlanningKind.options);
  });

  it('AnchorKind · LinkKind · LinkOrigin = schema', () => {
    expect(Object.values(AnchorKindEnum)).toEqual(AnchorKind.options);
    expect(Object.values(LinkKindEnum)).toEqual(LinkKind.options);
    expect(Object.values(LinkOriginEnum)).toEqual(LinkOrigin.options);
  });
});
