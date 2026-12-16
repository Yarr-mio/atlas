import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppError } from '@/common/errors/app-error.ts';
import type { Database } from '@/infra/prisma/index.ts';
import {
  startTestDatabase,
  type TestDatabase,
} from './support/test-database.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

let testDb: TestDatabase;
let db: Database;
let wsA: string;
let wsB: string;
let projectB: string;
let userId: string;

async function createWorkspace(slug: string): Promise<string> {
  const ws = await db.global.workspace.create({ data: { slug, name: slug } });
  return ws.id;
}

beforeAll(async () => {
  testDb = await startTestDatabase();
  db = testDb.db;
  wsA = await createWorkspace('team-a');
  wsB = await createWorkspace('team-b');
  const user = await db.global.user.create({
    data: { email: 'a@example.com', name: 'A' },
  });
  userId = user.id;
  const project = await db.tenant(wsB).project.create({
    data: { workspaceId: wsB, key: 'PB', name: 'B 프로젝트' },
  });
  projectB = project.id;
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await testDb.stop();
});

describe('테넌트 범위 클라이언트 (ERD E-2)', () => {
  it('actor의 workspaceId로 생성한다', async () => {
    const project = await db.tenant(wsA).project.create({
      data: { workspaceId: wsA, key: 'PA', name: 'A 프로젝트' },
    });
    expect(project.workspaceId).toBe(wsA);
  });

  it('다른 workspaceId로 생성하면 거부한다', async () => {
    const write = db.tenant(wsA).project.create({
      data: { workspaceId: wsB, key: 'PX', name: 'x' },
    });
    await expect(write).rejects.toMatchObject({
      code: 'tenant.workspace_mismatch',
    });
    await expect(write).rejects.toBeInstanceOf(AppError);
  });

  it('관계 입력(connect)으로 다른 워크스페이스에 쓰는 것을 거부한다', async () => {
    const write = db.tenant(wsA).project.create({
      data: { key: 'PY', name: 'y', workspace: { connect: { id: wsB } } },
    });
    await expect(write).rejects.toThrow(/unchecked 입력/);
    expect(await db.tenant(wsB).project.count({ where: { key: 'PY' } })).toBe(
      0,
    );
  });

  it('다른 워크스페이스 행을 수정 · 삭제하지 못한다', async () => {
    const tenantA = db.tenant(wsA);
    await expect(
      tenantA.project.update({
        where: { id: projectB },
        data: { name: '탈취' },
      }),
    ).rejects.toThrow();
    expect(
      await tenantA.project.updateMany({
        where: { id: projectB },
        data: { name: '탈취' },
      }),
    ).toMatchObject({ count: 0 });
    await expect(
      tenantA.project.delete({ where: { id: projectB } }),
    ).rejects.toThrow();
    const kept = await db.tenant(wsB).project.findUniqueOrThrow({
      where: { id: projectB },
    });
    expect(kept.name).toBe('B 프로젝트');
  });

  it('행의 workspaceId를 다른 워크스페이스로 옮기지 못한다', async () => {
    await expect(
      db.tenant(wsB).project.update({
        where: { id: projectB },
        data: { workspaceId: wsA },
      }),
    ).rejects.toMatchObject({ code: 'tenant.workspace_mismatch' });
  });

  it('조회는 actor의 워크스페이스 행만 돌려준다', async () => {
    const tenantA = db.tenant(wsA);
    expect(
      await tenantA.project.findUnique({ where: { id: projectB } }),
    ).toBeNull();
    const keys = (await tenantA.project.findMany()).map((p) => p.key);
    expect(keys).not.toContain('PB');
  });

  it('$transaction 안에서도 범위가 유지된다', async () => {
    const write = db.tenant(wsA).$transaction((tx) =>
      tx.auditLog.create({
        data: {
          workspaceId: wsB,
          actorUserId: userId,
          action: 'project.create',
          targetType: 'project',
          targetLabel: 'x',
        },
      }),
    );
    await expect(write).rejects.toMatchObject({
      code: 'tenant.workspace_mismatch',
    });
  });
});

describe('마이그레이션 SQL 제약', () => {
  it('삭제된 프로젝트의 키는 다시 쓸 수 있다 (부분 유일 인덱스, E-4)', async () => {
    const tenantB = db.tenant(wsB);
    await expect(
      tenantB.project.create({
        data: { workspaceId: wsB, key: 'PB', name: '중복' },
      }),
    ).rejects.toThrow();
    await tenantB.project.update({
      where: { id: projectB },
      data: { deletedAt: new Date() },
    });
    const reused = await tenantB.project.create({
      data: { workspaceId: wsB, key: 'PB', name: '새 B' },
    });
    expect(reused.key).toBe('PB');
  });

  it('이메일 초대는 email이 있어야 한다 (CHECK)', async () => {
    const invite = (email: string | null) =>
      db.tenant(wsA).workspaceInvite.create({
        data: {
          workspaceId: wsA,
          kind: 'email',
          email,
          role: 'member',
          tokenHash: randomUUID(),
          expiresAt: new Date(),
          invitedBy: userId,
        },
      });
    await expect(invite(null)).rejects.toThrow(/email_required_check/);
    await expect(invite('b@example.com')).resolves.toMatchObject({
      workspaceId: wsA,
    });
  });
});
