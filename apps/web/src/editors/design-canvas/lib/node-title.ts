import { SCREEN_NODE_LABEL, type ScreenNodeView } from '@polaris/doc-model';

/** 화면(최상위 프레임) 이름: "SCR-012 공고 상세". 화면 ID가 없으면 이름만 */
export const screenTitle = (frame: ScreenNodeView) =>
  [frame.screenId, frame.name || SCREEN_NODE_LABEL.frame]
    .filter(Boolean)
    .join(' ');

/** 요소 이름. 이름 붙이지 않은 요소는 종류 이름 */
export const elementTitle = (node: ScreenNodeView) =>
  node.name || SCREEN_NODE_LABEL[node.type];
