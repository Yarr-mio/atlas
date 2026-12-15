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

  // 리뷰(2026-12-17): 역할 목록이 policy ROLES와 schema WorkspaceRole에 따로 있는데 둘이 같은지 보는 곳이 없었다. policy는 의존이 없는 패키지라 합치지 않고 같음만 지킨다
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
