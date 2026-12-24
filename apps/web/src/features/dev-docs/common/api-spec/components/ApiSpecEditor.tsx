import { useCallback } from 'react';
import {
  ApiSpecEditor as ApiSpecDocEditor,
  type ErdLinkProps,
} from '@/editors/api-spec';
import { ErdTableLink } from '@/features/dev-docs/common/api-spec/components/ErdTableLink';
import type { FixedDocEditorProps } from '@/features/dev-docs/common/lib/fixed-doc-editor';
import { useRepositories } from '@/features/dev-docs/hooks/use-dev-docs';

/** API 명세 본문: 편집기에 프로젝트의 레포 별칭과 ERD 테이블 잇기를 넘긴다 */
export function ApiSpecEditor({
  ws,
  projectKey,
  head,
  doc,
  undoOrigin,
  remoteHold,
  focusItemId,
}: FixedDocEditorProps) {
  const { data: repositories } = useRepositories(ws, projectKey);
  const renderErdLink = useCallback(
    (link: ErdLinkProps) => (
      <ErdTableLink ws={ws} projectKey={projectKey} {...link} />
    ),
    [ws, projectKey],
  );
  return (
    <ApiSpecDocEditor
      doc={doc}
      undoOrigin={undoOrigin}
      remoteHold={remoteHold}
      title={head.title}
      focusItemId={focusItemId}
      repoAliases={repositories?.items.map(({ alias }) => alias) ?? []}
      renderErdLink={renderErdLink}
    />
  );
}
