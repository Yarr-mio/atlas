import type { LinkView } from '@polaris/doc-model';
import { AnchorKind } from '@polaris/schema';
import { targetName } from '@/editors/links/lib/link-labels';

/** 연결할 수 있는 화면 요소(이름 붙인 요소) */
export interface LinkableElement {
  readonly id: string;
  readonly label: string;
}

/** 연결할 수 있는 화면(디자인 캔버스 최상위 프레임)과 그 안 요소 */
export interface LinkableScreen {
  readonly id: string;
  /** 프레임 이름(IA 화면에서 가져오기 항목 이름) */
  readonly name: string;
  /** "화면 ID · 이름" */
  readonly label: string;
  readonly elements: readonly LinkableElement[];
}

/** 같은 프로젝트 화면 설계에서 읽은 화면 목록(IA-2 · IA-4 · FL-8). 화면 설계를 아직 읽지 못했으면 null로 넘긴다 */
export interface ScreenSource {
  readonly documentId: string;
  /** 레이어 순서(스토리보드 카드 순서) */
  readonly screens: readonly LinkableScreen[];
  /** 항목 id → 화면 · 화면 요소. 지운 것도 담아 끊긴 연결이 어느 칸인지 안다 */
  readonly kinds: ReadonlyMap<string, AnchorKind>;
}

/** 화면 칸 · 요소 칸 */
export const ScreenSlot = {
  Screen: AnchorKind.enum.screen,
  Element: AnchorKind.enum.screen_element,
} as const;
export type ScreenSlot = (typeof ScreenSlot)[keyof typeof ScreenSlot];

/** 한 칸에 이어진 대상. 화면 설계에서 지워졌으면 live가 false */
export interface SlotLink {
  readonly id: string;
  readonly live: boolean;
}

/** 화면 · 요소 이름 "SCR-012 · 공고 상세" */
export function screenLabel(code: string | undefined, name: string): string {
  return targetName({ code: code || null, label: name });
}

function liveIds(source: ScreenSource, slot: ScreenSlot): Set<string> {
  return new Set(
    slot === ScreenSlot.Screen
      ? source.screens.map((screen) => screen.id)
      : source.screens.flatMap((screen) =>
          screen.elements.map((element) => element.id),
        ),
  );
}

/**
 * 그 항목에서 화면 설계로 나간 연결 중 한 칸(화면 · 요소)에 든 것(IA-4 연결 화면 · FL-8 연결할 화면 · 요소).
 * 문서에 들어온 순서대로. 겹친 같은 대상은 하나만
 */
export function slotLinks(
  links: readonly LinkView[],
  itemId: string,
  source: ScreenSource,
  slot: ScreenSlot,
): SlotLink[] {
  const live = liveIds(source, slot);
  const seen = new Set<string>();
  return links.flatMap((link) => {
    const target = link.targetItem;
    if (
      link.source !== itemId ||
      link.targetDocument !== source.documentId ||
      source.kinds.get(target) !== slot ||
      seen.has(target)
    ) {
      return [];
    }
    seen.add(target);
    return [{ id: target, live: live.has(target) }];
  });
}
