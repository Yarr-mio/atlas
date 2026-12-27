import {
  addPrdRow,
  checkDocument,
  ensureSchemaVersion,
  seedPrd,
  setPrdCell,
} from '@polaris/doc-model';
import { describe, expect, it, vi } from 'vitest';
import * as Y from 'yjs';
import type { Database, TenantClient } from '@/infra/prisma/index.ts';
import type { DocumentContentService } from '@/modules/document/document-content.service.ts';
import { documentHash } from '@/modules/document/document-hash.ts';
import { DocumentReadService } from '@/modules/document/document-read.service.ts';
import type { LiveDocuments } from '@/modules/document/live-documents.ts';
import type { ProjectService } from '@/modules/project/project.service.ts';
import type { WorkspaceAccess } from '@/modules/workspace/workspace-access.service.ts';

function makePrdState(title: string): {
  doc: Y.Doc;
  state: Uint8Array;
  rev: string;
} {
  const doc = new Y.Doc();
  ensureSchemaVersion(doc);
  seedPrd(doc, {
    docName: title,
    docNumber: 'PRD-1',
    version: '1.0',
    author: '테스터',
    writtenOn: '2026-12-27',
    reviewer: '',
    product: 'Polaris',
    platform: 'Web',
  });
  const rowId = addPrdRow(doc, 'functional');
  setPrdCell(doc, { rowId, column: 'title' }, title);
  const checked = checkDocument(doc, 'prd');
  if (!checked.ok) {
    throw new Error('fixture invalid');
  }
  return {
    doc,
    state: new Uint8Array(Y.encodeStateAsUpdate(doc)),
    rev: documentHash(checked.content),
  };
}

function makeDeps(tenant: TenantClient, live: LiveDocuments) {
  return {
    db: { tenant: () => tenant } as unknown as Database,
    access: {
      actorFor: vi.fn().mockResolvedValue({ workspaceId: 'ws-1' }),
    } as unknown as WorkspaceAccess,
    projects: {
      find: vi.fn().mockResolvedValue({ id: 'proj-1', key: 'ATLAS' }),
    } as unknown as ProjectService,
    live,
    contents: {} as DocumentContentService,
  };
}

describe('DocumentReadService consistency fixes', () => {
  it('행 조회 중 열린 라이브 문서를 다시 확인해 최신 내용을 반환한다', async () => {
    const dbSnap = makePrdState('DB 구버전');
    const liveSnap = makePrdState('라이브 최신본');
    let liveDoc: Y.Doc | null = null;
    const t1 = new Date('2026-12-27T01:00:00.000Z');
    const tenant = {
      document: {
        findFirst: vi.fn().mockImplementation(() => {
          // DB 조회 도중 편집자가 문서를 열어 수정한 상황을 재현
          liveDoc = liveSnap.doc;
          return Promise.resolve({
            id: 'doc-1',
            type: 'prd',
            updatedAt: t1,
            content: {
              contentHash: dbSnap.rev,
              updatedAt: t1,
              state: dbSnap.state,
            },
          });
        }),
      },
      documentContent: { findUnique: vi.fn() },
    } as unknown as TenantClient;
    const live = {
      open: vi.fn().mockImplementation(() => liveDoc),
    } as unknown as LiveDocuments;

    const deps = makeDeps(tenant, live);
    const service = new DocumentReadService(
      { db: deps.db, access: deps.access, projects: deps.projects },
      deps.live,
      deps.contents,
    );

    const reading = await service.readPlanningDocument('user-1', {
      ws: 'team',
      projectKey: 'ATLAS',
      documentId: 'doc-1',
    });

    expect(reading.rev).toBe(liveSnap.rev);
    expect(reading.markdown).toContain('라이브 최신본');
    dbSnap.doc.destroy();
    liveSnap.doc.destroy();
  });

  it('캐시 미스 2차 조회에서 새 rev가 돌아오면 같은 행의 updatedAt을 함께 반환한다', async () => {
    const snapA = makePrdState('리비전 A');
    const snapC = makePrdState('리비전 C');
    const tA = new Date('2026-12-27T01:00:00.000Z');
    const tB = new Date('2026-12-27T02:00:00.000Z');
    const tC = new Date('2026-12-27T03:00:00.000Z');

    const findFirst = vi
      .fn()
      .mockResolvedValueOnce({
        id: 'doc-1',
        type: 'prd',
        updatedAt: tA,
        content: {
          contentHash: snapA.rev,
          updatedAt: tA,
          state: snapA.state,
        },
      })
      .mockResolvedValueOnce({
        id: 'doc-1',
        type: 'prd',
        updatedAt: tB,
        content: {
          contentHash: 'rev-B',
          updatedAt: tB,
        },
      });
    const findUnique = vi.fn().mockResolvedValueOnce({
      state: snapC.state,
      contentHash: snapC.rev,
      updatedAt: tC,
    });
    const tenant = {
      document: { findFirst },
      documentContent: { findUnique },
    } as unknown as TenantClient;
    const live = {
      open: vi.fn().mockReturnValue(null),
    } as unknown as LiveDocuments;

    const deps = makeDeps(tenant, live);
    const service = new DocumentReadService(
      { db: deps.db, access: deps.access, projects: deps.projects },
      deps.live,
      deps.contents,
    );

    // 1차 조회로 캐시에 doc-1(rev-A)을 채워 웜 상태를 만든다
    const first = await service.readPlanningDocument('user-1', {
      ws: 'team',
      projectKey: 'ATLAS',
      documentId: 'doc-1',
    });
    expect(first.rev).toBe(snapA.rev);
    expect(first.updatedAt).toBe(tA.toISOString());

    // 2차 조회에서 1차 쿼리는 rev-B/tB를 보고, 2차 state 조회는 rev-C/tC를 돌려준다
    const second = await service.readPlanningDocument('user-1', {
      ws: 'team',
      projectKey: 'ATLAS',
      documentId: 'doc-1',
    });
    expect(second.rev).toBe(snapC.rev);
    expect(second.updatedAt).toBe(tC.toISOString());
    expect(second.markdown).toContain('리비전 C');
    snapA.doc.destroy();
    snapC.doc.destroy();
  });
});
