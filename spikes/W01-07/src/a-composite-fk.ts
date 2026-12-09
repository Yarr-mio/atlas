import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/prisma/client.ts';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env['DATABASE_URL'] }),
});

type Outcome = { name: string; ok: boolean; detail: string };
const results: Outcome[] = [];

function describeError(error: unknown): string {
  if (error instanceof Error) {
    const code = (error as { code?: string }).code ?? '';
    const firstLine = error.message.split('\n').filter(Boolean).at(-1) ?? '';
    return `${error.constructor.name} ${code} ${firstLine}`.trim();
  }
  return String(error);
}

async function expectReject(name: string, run: () => Promise<unknown>): Promise<void> {
  try {
    const value = await run();
    results.push({ name, ok: false, detail: `통과해 버림: ${JSON.stringify(value)}` });
  } catch (error) {
    results.push({ name, ok: true, detail: describeError(error) });
  }
}

async function observe(name: string, run: () => Promise<unknown>): Promise<void> {
  try {
    const value = await run();
    results.push({ name, ok: true, detail: JSON.stringify(value) });
  } catch (error) {
    results.push({ name, ok: false, detail: describeError(error) });
  }
}

async function main(): Promise<void> {
  await prisma.$executeRawUnsafe('TRUNCATE workspace CASCADE');

  const wsA = await prisma.workspace.create({ data: { slug: 'a' } });
  const wsB = await prisma.workspace.create({ data: { slug: 'b' } });
  const projA = await prisma.project.create({ data: { workspaceId: wsA.id, key: 'PA' } });
  const projB = await prisma.project.create({ data: { workspaceId: wsB.id, key: 'PB' } });

  const docA = await prisma.document.create({
    data: { workspaceId: wsA.id, projectId: projA.id, title: 'A 문서' },
  });
  results.push({ name: '1. 같은 워크스페이스 참조(unchecked 입력)', ok: true, detail: docA.id });

  await expectReject('2. 다른 워크스페이스 프로젝트 참조(unchecked create)', () =>
    prisma.document.create({ data: { workspaceId: wsA.id, projectId: projB.id, title: 'x' } }),
  );

  await expectReject('3. projectId만 B로 바꾸기(update)', () =>
    prisma.document.update({ where: { id: docA.id }, data: { projectId: projB.id } }),
  );

  await expectReject('4. workspaceId만 B로 바꾸기(update)', () =>
    prisma.document.update({ where: { id: docA.id }, data: { workspaceId: wsB.id } }),
  );

  await expectReject('5. 원시 SQL로 우회 INSERT', () =>
    prisma.$executeRaw`INSERT INTO document (id, workspace_id, project_id, title)
      VALUES (gen_random_uuid(), ${wsA.id}::uuid, ${projB.id}::uuid, 'raw')`,
  );

  await expectReject('6. checked 입력: workspace=A connect + project=B 복합키 connect', () =>
    prisma.document.create({
      data: {
        title: 'x',
        workspace: { connect: { id: wsA.id } },
        project: { connect: { workspaceId_id: { workspaceId: wsB.id, id: projB.id } } },
      },
    }),
  );

  await observe('7. checked 입력: workspace=A connect + project connect {id}만 (B 프로젝트)', async () => {
    const doc = await prisma.document.create({
      data: {
        title: 'x',
        workspace: { connect: { id: wsA.id } },
        project: { connect: { id: projB.id } },
      },
    });
    return { 저장된_workspace: doc.workspaceId === wsA.id ? 'A' : 'B' };
  });

  await observe('8. 링크 만들기(같은 워크스페이스)', async () => {
    const docA2 = await prisma.document.create({
      data: { workspaceId: wsA.id, projectId: projA.id, title: 'A 문서 2' },
    });
    const link = await prisma.link.create({
      data: {
        workspaceId: wsA.id,
        sourceDocumentId: docA.id,
        targetDocumentId: docA2.id,
        targetLabel: 'A 문서 2',
      },
    });
    return { linkId: link.id, targetId: docA2.id };
  });

  await observe('9. 링크 대상 삭제 → onDelete SetNull (복합 FK)', async () => {
    const link = await prisma.link.findFirstOrThrow({ where: { workspaceId: wsA.id } });
    await prisma.document.delete({ where: { id: link.targetDocumentId ?? '' } });
    return prisma.link.findUnique({ where: { id: link.id } });
  });

  await observe('10. 테넌트 범위 조회: findUnique(workspaceId_id) 다른 워크스페이스로', () =>
    prisma.document.findUnique({
      where: { workspaceId_id: { workspaceId: wsB.id, id: docA.id } },
    }),
  );

  await observe('11. include로 관계 따라가기', async () => {
    const doc = await prisma.document.findUniqueOrThrow({
      where: { workspaceId_id: { workspaceId: wsA.id, id: docA.id } },
      include: { project: true, linksFrom: true },
    });
    return { project: doc.project.key, linksFrom: doc.linksFrom.length };
  });

  for (const r of results) {
    console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.name}\n     ${r.detail}`);
  }
}

await main().finally(() => prisma.$disconnect());
