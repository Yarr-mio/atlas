import type { ScreenClick } from '@polaris/doc-model';
import { ScreenClickAction } from '@polaris/schema';

/** 미리보기 이동 기록(PV-2 · 3): 처음 화면부터 지나온 카드 프레임 id. 마지막이 지금 화면 */
export type PreviewHistory = readonly string[];

/** 뒤로: 앞 화면으로. 처음 화면이면 그대로 */
export function goBack(history: PreviewHistory): PreviewHistory {
  return history.length > 1 ? history.slice(0, -1) : history;
}

/** 클릭 동작을 따른다: 이동은 쌓고, 뒤로는 하나 뺀다 */
export function followClick(
  history: PreviewHistory,
  click: ScreenClick,
): PreviewHistory {
  if (click.action === ScreenClickAction.enum.navigate) {
    return [...history, click.target];
  }
  if (click.action === ScreenClickAction.enum.back) {
    return goBack(history);
  }
  return history;
}

/**
 * 지금 살아 있는 카드 프레임만 남긴 기록. 미리보는 동안 팀원이 지운 화면은 건너뛰고,
 * 남은 것이 없으면 시작 화면 하나. 시작 화면도 없으면(카드 0장) 빈 기록
 */
export function liveHistory(
  history: PreviewHistory,
  frameIds: ReadonlySet<string>,
  start: string | null,
): PreviewHistory {
  const kept = history.filter((id) => frameIds.has(id));
  if (kept.length > 0) {
    return kept;
  }
  return start === null ? [] : [start];
}
