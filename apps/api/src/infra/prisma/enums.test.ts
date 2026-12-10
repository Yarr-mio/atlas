import { ROLES } from '@polaris/policy';
import { PlanningKind } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import { DocumentType, WorkspaceRole } from '@/infra/prisma/generated/enums.ts';

describe('Prisma enum ↔ 공유 상수 (ERD E-6)', () => {
  it('WorkspaceRole = policy ROLES', () => {
    expect(Object.values(WorkspaceRole)).toEqual([...ROLES]);
  });

  it('DocumentType = schema PlanningKind', () => {
    expect(Object.values(DocumentType)).toEqual(PlanningKind.options);
  });
});
