import { type AddScreenNodeInput, addScreenNode } from '@polaris/doc-model';
import type * as Y from 'yjs';

// 리뷰(2026-12-17): 디자인 캔버스 테스트 고정 문서 6곳이 같은 본문으로 두던 add()를 모았다
/** 고정 문서에 노드를 넣고 id를 돌려준다. 못 넣으면 테스트를 멈춘다 */
export function addNode(doc: Y.Doc, input: AddScreenNodeInput): string {
  const id = addScreenNode(doc, input);
  if (id === null) {
    throw new Error(`${input.type} 노드를 만들지 못했다`);
  }
  return id;
}
