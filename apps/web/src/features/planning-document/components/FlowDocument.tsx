import { FlowEditor } from '@/editors/flow';
import { ScreenSourceReader } from '@/features/planning-document/components/ScreenSourceReader';
import { useOpenSpec } from '@/features/planning-document/hooks/use-open-spec';
import type { PlanningEditorProps } from '@/features/planning-document/lib/planning-editors';

/** 사용자 흐름 자리: 화면 설계를 함께 읽어 단계의 연결할 화면 · 요소(FL-8)와 연결 명세 열기(SP-11)를 넘긴다 */
export function FlowDocument({ doc, undoOrigin, follow }: PlanningEditorProps) {
  const openSpec = useOpenSpec();
  return (
    <ScreenSourceReader
      render={(screens) => (
        <FlowEditor
          doc={doc}
          undoOrigin={undoOrigin}
          screens={screens}
          onOpenSpec={openSpec}
          {...(follow ? { follow } : {})}
        />
      )}
    />
  );
}
