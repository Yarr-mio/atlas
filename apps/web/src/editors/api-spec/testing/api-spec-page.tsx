import { useRef } from 'react';
import type * as Y from 'yjs';
import { ApiSpecEditor } from '@/editors/api-spec';
import { RemoteHold } from '@/shared/collab';
import { useDocUndo } from '@/shared/undo';

const BOX = { width: 704, height: 748 };
const hold = new RemoteHold();

export interface ApiSpecPageProps {
  doc: Y.Doc;
  focusItemId?: string;
  remoteHold?: RemoteHold;
  label?: string;
}

/** 문서 화면처럼 공통 ⌘Z 안에 API 명세 편집기를 둔다 */
export function ApiSpecPage({
  doc,
  focusItemId,
  remoteHold = hold,
  label,
}: ApiSpecPageProps) {
  const scope = useRef<HTMLDivElement>(null);
  const undoOrigin = useDocUndo(doc, scope);
  return (
    <div ref={scope} data-testid={label} style={BOX} className="flex flex-col">
      <ApiSpecEditor
        doc={doc}
        undoOrigin={undoOrigin}
        remoteHold={remoteHold}
        title="API 명세"
        focusItemId={focusItemId ?? null}
        repoAliases={['FE', 'BE']}
        renderErdLink={() => 'ERD 자리'}
      />
    </div>
  );
}
