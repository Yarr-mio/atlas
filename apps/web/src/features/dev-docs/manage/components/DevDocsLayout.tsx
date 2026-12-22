import { TrashKind } from '@polaris/schema';
import { Outlet } from '@tanstack/react-router';
import { useMemo, useState } from 'react';
import type { DevDocsParams } from '@/features/dev-docs/lib/links';
import { UndoFailedToast } from '@/features/dev-docs/manage/components/UndoFailedToast';
import {
  type DevDocTrash,
  DevDocTrashProvider,
} from '@/features/dev-docs/manage/hooks/dev-doc-trash';
import { TrashUndoToast, useMoveToTrash } from '@/features/trash';
import { wsKeys } from '@/shared/query/keys';
import { useInvalidate } from '@/shared/query/query-client';

/**
 * 개발 문서 영역(D04 · D01): 문서를 휴지통으로 옮기고 첫 화면으로 가도 되돌리기 토스트(I03)가 남게
 * 휴지통 상태를 영역에 둔다. 옮기거나 되돌리면 트리 · 문서 머리를 다시 읽고, 되돌리기가 실패하면 알린다
 */
export function DevDocsLayout({ ws, projectKey }: DevDocsParams) {
  const trash = useMoveToTrash(ws, projectKey);
  const invalidate = useInvalidate();
  const { move } = trash;
  const value = useMemo<DevDocTrash>(
    () => ({
      move: async (devDocId) => {
        await move(TrashKind.enum.dev_document, devDocId);
        invalidate(wsKeys.devDocs(ws));
      },
    }),
    [move, invalidate, ws],
  );
  const [undoFailed, setUndoFailed] = useState(false);
  const undo = async () => {
    try {
      await trash.undo();
    } catch {
      setUndoFailed(true);
    } finally {
      invalidate(wsKeys.devDocs(ws));
    }
  };
  return (
    <DevDocTrashProvider value={value}>
      <Outlet />
      <TrashUndoToast moved={trash.moved} onUndo={() => void undo()} />
      <UndoFailedToast
        ws={ws}
        projectKey={projectKey}
        open={undoFailed}
        onDismiss={() => setUndoFailed(false)}
      />
    </DevDocTrashProvider>
  );
}
