import type { TrashItem } from '@polaris/schema';
import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { PurgeDialog } from '@/features/trash/components/PurgeDialog';
import { TrashTable } from '@/features/trash/components/TrashTable';
import { useTrash, useTrashMutations } from '@/features/trash/hooks/use-trash';

export interface TrashPageProps {
  ws: string;
  projectKey: string;
  teamName: string;
}

function EmptyTrash() {
  return (
    <div className="flex flex-col items-center gap-3 py-24 text-center">
      <span className="flex size-10 items-center justify-center rounded-control bg-surface-muted text-icon [&_svg]:size-5">
        <Trash2 aria-hidden />
      </span>
      <p className="text-body font-semibold text-text">
        휴지통이 비어 있습니다
      </p>
      <p className="text-body-sm text-text-tertiary">
        지운 개발 문서와 이슈는 30일 동안 여기에 남습니다.
      </p>
    </div>
  );
}

/** F10 휴지통 · H05 영구 삭제 확인 */
export function TrashPage({ ws, projectKey, teamName }: TrashPageProps) {
  const { data, error } = useTrash(ws, projectKey);
  const { restore, purge } = useTrashMutations(ws, projectKey);
  const [purging, setPurging] = useState<TrashItem>();
  const failure = restore.error ?? error;

  return (
    <div className="flex min-h-full flex-col bg-surface-subtle">
      <header className="flex items-center gap-3 border-b border-border-subtle bg-surface px-8 py-5">
        <span className="flex size-8 items-center justify-center rounded-control bg-surface-muted text-icon [&_svg]:size-5">
          <Trash2 aria-hidden />
        </span>
        <div className="flex flex-col gap-0.5">
          <h1 className="text-h1 font-semibold text-text">휴지통</h1>
          <p className="text-caption text-text-tertiary">
            {projectKey} · {teamName}
          </p>
        </div>
      </header>
      <div className="flex flex-col gap-3 px-8 pt-6 pb-8">
        {failure && (
          <p role="alert" className="text-body-sm text-text-danger">
            {failure.message}
          </p>
        )}
        {data?.items.length === 0 && <EmptyTrash />}
        {data && data.items.length > 0 && (
          <TrashTable
            items={data.items}
            now={new Date()}
            canPurge={data.canPurge}
            busy={restore.isPending}
            onRestore={(item) => restore.mutate(item.id)}
            onPurge={(item) => {
              purge.reset();
              setPurging(item);
            }}
          />
        )}
      </div>
      <PurgeDialog
        item={purging}
        busy={purge.isPending}
        error={purge.error?.message}
        onCancel={() => setPurging(undefined)}
        onConfirm={(item) =>
          purge.mutate(item.id, { onSuccess: () => setPurging(undefined) })
        }
      />
    </div>
  );
}
