import { ensureSchemaVersion } from '@polaris/doc-model';
import { describe, expect, it, vi } from 'vitest';
import * as Y from 'yjs';
import type { DevDocScope } from '@/modules/dev-doc/dev-doc-scope.ts';
import { FixedDocAgentWriteService } from '@/modules/dev-doc/fixed-doc-agent-write.service.ts';
import { DocWriteMutex } from '@/modules/document/doc-write-mutex.ts';
import type {
  ContentReplacement,
  LiveDocuments,
} from '@/modules/document/live-documents.ts';

vi.mock('@/modules/dev-doc/fixed-dev-docs.ts', () => ({
  fillFixedDevDocs: vi.fn(),
}));

/** 다른 사람이 열어 둔 문서에 쓰는 상황. 문서에 나간 변경을 updates로 센다 */
function setup() {
  const doc = new Y.Doc();
  ensureSchemaVersion(doc);
  const updates = vi.fn();
  doc.on('update', updates);
  const scope = {
    resolve: vi.fn().mockResolvedValue({
      actor: { workspaceId: 'ws-1', userId: 'user-1' },
      project: { id: 'project-1' },
      tenant: {
        document: { findFirstOrThrow: () => Promise.resolve({ id: 'doc-1' }) },
      },
    }),
  };
  const live = {
    replace: ({ write, meta }: ContentReplacement) => {
      doc.transact(() => write(doc));
      meta?.onChangeCreated?.('change-1');
      meta?.onStored?.({ contentHash: 'rev-1' });
      return Promise.resolve({ ok: true });
    },
  };
  const service = new FixedDocAgentWriteService(
    scope as unknown as DevDocScope,
    live as unknown as LiveDocuments,
    new DocWriteMutex(),
  );
  const request = {
    userId: 'user-1',
    params: { ws: 'polaris', projectKey: 'ATLAS' },
    viaGrantId: 'grant-1',
  };
  return { service, request, updates };
}

describe('FixedDocAgentWriteService', () => {
  it('거절한 요청은 열린 문서에 아무것도 쓰지 않는다', async () => {
    const { service, request, updates } = setup();
    const content = 'postgres://atlas:hunter42@db.internal:5432/atlas';

    await expect(
      service.editEnvironment({
        ...request,
        ops: [
          { op: 'add_env_var', name: 'PORT' },
          { op: 'append_section', sectionTitle: '접속', content },
        ],
      }),
    ).rejects.toThrow('비밀 값');
    expect(updates).not.toHaveBeenCalled();
  });

  it('반영한 요청은 변경 하나로 쓰고, baseRev 없이는 rev를 주지 않는다', async () => {
    const { service, request, updates } = setup();
    const result = await service.editErd({
      ...request,
      ops: [
        { op: 'add_table', name: 'users' },
        { op: 'add_column', table: 'users', name: 'id' },
      ],
    });

    expect(updates).toHaveBeenCalledTimes(1);
    expect(result).toMatchObject({
      documentId: 'doc-1',
      changeId: 'change-1',
      rev: null,
    });
    expect(result.items.map(({ op }) => op)).toEqual([
      'add_table',
      'add_column',
    ]);
  });
});
