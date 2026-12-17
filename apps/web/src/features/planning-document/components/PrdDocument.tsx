import { useParams } from '@tanstack/react-router';
import { useMemo } from 'react';
import { PrdEditor } from '@/editors/prd';
import type { PlanningEditorProps } from '@/features/planning-document/lib/planning-editors';

/** PRD 자리(W04-03): 편집기에 이미지를 올릴 프로젝트를 주소에서 읽어 넘기고, 따라가기 요청(FR 주소)을 건넨다 */
export function PrdDocument({ doc, undoOrigin, follow }: PlanningEditorProps) {
  const { ws = '', projectKey = '' } = useParams({ strict: false });
  const assets = useMemo(() => ({ ws, projectKey }), [ws, projectKey]);
  return (
    <PrdEditor
      doc={doc}
      undoOrigin={undoOrigin}
      assets={assets}
      {...(follow ? { follow } : {})}
    />
  );
}
