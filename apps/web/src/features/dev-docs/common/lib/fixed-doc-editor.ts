import type { DevDocHead } from '@polaris/schema';
import type * as Y from 'yjs';
import type { RemoteHold } from '@/shared/collab';
import type { UndoOrigin } from '@/shared/undo';

/** 종류별 편집기가 받는 것. 내용을 다 받은 뒤에만 그린다. 읽기는 useDocSelector, 쓰기는 doc-model 명령 */
export interface FixedDocEditorProps {
  ws: string;
  projectKey: string;
  head: DevDocHead;
  doc: Y.Doc;
  /** 명령의 origin으로 넘기면 공통 ⌘Z가 되돌린다 */
  undoOrigin: UndoOrigin;
  remoteHold: RemoteHold;
  /** `[[문서#항목]]`으로 열었을 때 고를 항목 id */
  focusItemId: string | null;
  /** `#` 뒤 이름이 항목이 아닐 때: 설명 글(아키텍처 · 환경)에서 찾을 제목 */
  heading: string | undefined;
}
