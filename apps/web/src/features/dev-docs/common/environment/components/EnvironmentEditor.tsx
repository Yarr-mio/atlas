import { useMemo } from 'react';
import {
  EnvironmentEditor as EnvironmentTables,
  type EnvironmentMember,
} from '@/editors/environment';
import { useDocText } from '@/features/dev-docs/common/hooks/use-doc-text';
import type { FixedDocEditorProps } from '@/features/dev-docs/common/lib/fixed-doc-editor';
import { useRepositories } from '@/features/dev-docs/hooks/use-dev-docs';
import { useMembers } from '@/features/workspace-settings';

const NO_MEMBERS: readonly EnvironmentMember[] = [];

/** 환경 · 배포 본문(D15): 회색 바탕 위 흰 카드 안의 표와 글 */
export function EnvironmentEditor(props: FixedDocEditorProps) {
  const { ws, projectKey, doc, undoOrigin, remoteHold, focusItemId } = props;
  const { data: repositories } = useRepositories(ws, projectKey);
  const { data: members } = useMembers(ws);
  const text = useDocText(props);
  const repoAliases = useMemo(
    () => (repositories?.items ?? []).map(({ alias }) => alias),
    [repositories],
  );
  return (
    <div className="flex-1 bg-surface-subtle p-6">
      <div className="flex min-h-full flex-col gap-4 rounded-card border border-border-subtle bg-surface p-6">
        <EnvironmentTables
          doc={doc}
          undoOrigin={undoOrigin}
          remoteHold={remoteHold}
          focusItemId={focusItemId}
          repoAliases={repoAliases}
          members={members?.items ?? NO_MEMBERS}
          {...text}
        />
      </div>
    </div>
  );
}
