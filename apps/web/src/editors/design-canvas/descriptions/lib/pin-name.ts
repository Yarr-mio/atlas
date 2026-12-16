import { pinLabel, type ScreenNodeView } from '@polaris/doc-model';
import { screenTitle } from '@/editors/design-canvas/panel/lib/screen-title';

const OUTSIDE_FRAME = '프레임 밖';

/** 번호 핀의 접근성 이름: "AL-01 공고 목록 · 번호 핀 01". 프레임마다 01부터라 화면 이름으로 가른다 */
export function pinName(
  frame: ScreenNodeView | undefined,
  number: number,
): string {
  const place = frame ? screenTitle(frame) : OUTSIDE_FRAME;
  return `${place} · 번호 핀 ${pinLabel(number)}`;
}
