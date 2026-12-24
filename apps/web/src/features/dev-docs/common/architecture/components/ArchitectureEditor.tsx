import { ArchitectureEditor as ArchitectureDocument } from '@/editors/architecture';
import { useTreeRepos } from '@/features/dev-docs/common/architecture/hooks/use-tree-repos';
import { useDocText } from '@/features/dev-docs/common/hooks/use-doc-text';
import type { FixedDocEditorProps } from '@/features/dev-docs/common/lib/fixed-doc-editor';

/** 아키텍처 개요 본문(D14): 회색 바탕 위 흰 카드 안의 구성도와 설명 */
export function ArchitectureEditor(props: FixedDocEditorProps) {
  const { ws, projectKey, doc, undoOrigin, remoteHold, focusItemId } = props;
  const treeRepos = useTreeRepos(ws, projectKey);
  const text = useDocText(props);
  return (
    <div className="flex-1 bg-surface-subtle p-6">
      <div className="flex min-h-full flex-col overflow-hidden rounded-card border border-border-subtle bg-surface">
        <ArchitectureDocument
          doc={doc}
          undoOrigin={undoOrigin}
          remoteHold={remoteHold}
          focusItemId={focusItemId}
          {...treeRepos}
          {...text}
        />
      </div>
    </div>
  );
}
