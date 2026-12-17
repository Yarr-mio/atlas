import { IaEditor } from '@/editors/ia';
import { ScreenSourceReader } from '@/features/planning-document/components/ScreenSourceReader';
import type { PlanningEditorProps } from '@/features/planning-document/lib/planning-editors';

/** IA 자리: 같은 프로젝트 화면 설계를 함께 읽어 연결 화면 · 화면에서 가져오기(IA-2 · IA-4)에 넘긴다 */
export function IaDocument({ doc, undoOrigin, follow }: PlanningEditorProps) {
  return (
    <ScreenSourceReader
      render={(screens) => (
        <IaEditor
          doc={doc}
          undoOrigin={undoOrigin}
          screens={screens}
          {...(follow ? { follow } : {})}
        />
      )}
    />
  );
}
