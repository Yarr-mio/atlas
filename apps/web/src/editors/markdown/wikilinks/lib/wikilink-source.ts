import type { Wikilink } from '@polaris/doc-model';

/** 위키링크로 가리킬 수 있는 문서 하나 */
export interface WikilinkTarget {
  /** 링크에 쓰는 이름(파일명 · 고정 문서 이름) */
  name: string;
  /** 자동완성에 보이는 위치(예: `feat/21-chat-api/Design`, `공통`) */
  path: string;
  /** `#` 뒤에 쓸 수 있는 이름(고정 문서의 항목 · 제목). 다른 문서거나 아직 못 불러왔으면 없다 */
  items?: ReadonlySet<string>;
}

/** 편집기 밖(문서 화면)이 주는 위키링크 대상 · 동작(D-5) */
export interface WikilinkSource {
  /** `[[` 자동완성 후보이자 링크가 살아 있는지 판정하는 대상들 */
  targets: readonly WikilinkTarget[];
  /** 지금 문서의 이름. 자동완성 후보에서 뺀다(자기 링크는 살아 있는 링크로 본다) */
  current: string | null;
  /** 링크를 눌렀을 때. 대상이 있는 링크만 부른다 */
  open: (target: string, heading: string | null) => void;
  /** 없는 이름을 골랐을 때 새 문서를 만들고 그 파일명을 돌려준다(열지 않는다). 읽기 화면에는 없다 */
  create?: (title: string) => Promise<string>;
}

/** 끊긴 링크인가: 대상 문서가 없거나, 고정 문서에 그 이름의 항목이 없다. 다른 문서의 제목은 판정하지 않는다 */
export function isBrokenWikilink(
  { targets, current }: WikilinkSource,
  { target, heading }: Pick<Wikilink, 'target' | 'heading'>,
): boolean {
  const found = targets.find(({ name }) => name === target);
  if (found === undefined) {
    return target !== current;
  }
  return (
    heading !== null && found.items !== undefined && !found.items.has(heading)
  );
}

/**
 * 편집기를 다시 만들지 않고 바뀐 대상 이름을 넘기는 상자. 화면이 바꾸면 확장이 다시 그린다
 */
export class WikilinkSourceBox {
  private value: WikilinkSource | null = null;
  private readonly listeners = new Set<() => void>();

  get current(): WikilinkSource | null {
    return this.value;
  }

  set(value: WikilinkSource | null): void {
    this.value = value;
    for (const listener of this.listeners) {
      listener();
    }
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}
