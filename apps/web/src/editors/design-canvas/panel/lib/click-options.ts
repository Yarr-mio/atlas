import type { ScreenClick, ScreenNodeView } from '@polaris/doc-model';
import { ScreenClickAction } from '@polaris/schema';
import { screenTitle } from '@/editors/design-canvas/panel/lib/screen-title';
import { withDirectionParticle } from '@/shared/korean-particle';
import type { SelectOption } from '@/ui';

/** 이동 선택지 값: "navigate:<프레임 id>" */
const NAVIGATE_PREFIX = `${ScreenClickAction.enum.navigate}:`;

/** 클릭 동작 → 선택 칸 값 */
export function clickValue(click: ScreenClick): string {
  return click.action === ScreenClickAction.enum.navigate
    ? `${NAVIGATE_PREFIX}${click.target}`
    : click.action;
}

/** 선택 칸 값 → 클릭 동작 */
export function clickOf(value: string): ScreenClick {
  if (value.startsWith(NAVIGATE_PREFIX)) {
    return {
      action: ScreenClickAction.enum.navigate,
      target: value.slice(NAVIGATE_PREFIX.length),
    };
  }
  return value === ScreenClickAction.enum.back
    ? { action: ScreenClickAction.enum.back }
    : { action: ScreenClickAction.enum.none };
}

/** 동작 없음 → 최상위 프레임마다 "…으로 이동"(레이어 순서) → 뒤로 가기 */
export function clickOptions(
  frames: readonly ScreenNodeView[],
): SelectOption<string>[] {
  return [
    { value: ScreenClickAction.enum.none, label: '동작 없음' },
    ...frames.map((frame) => ({
      value: `${NAVIGATE_PREFIX}${frame.id}`,
      label: `${withDirectionParticle(screenTitle(frame))} 이동`,
    })),
    { value: ScreenClickAction.enum.back, label: '뒤로 가기' },
  ];
}
