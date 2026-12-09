import { ROLES } from '@polaris/policy';
import { describe, expect, it } from 'vitest';
import { WorkspaceRole } from '@/infra/prisma/generated/enums.ts';

describe('Prisma enum ↔ 공유 상수 (ERD E-6)', () => {
  it('WorkspaceRole = policy ROLES', () => {
    expect(Object.values(WorkspaceRole)).toEqual([...ROLES]);
  });
});
