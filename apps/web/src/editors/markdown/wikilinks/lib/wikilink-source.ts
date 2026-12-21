/** 편집기 밖(문서 화면)이 주는 위키링크 대상 · 동작(D-5) */
export interface WikilinkSource {
  /** `[[` 자동완성 후보이자 링크가 살아 있는지 판정하는 이름들(파일명 · 고정 문서 이름) */
  names: readonly string[];
  /** 링크를 눌렀을 때. 대상이 있는 링크만 부른다 */
  open: (target: string, heading: string | null) => void;
  /** 없는 이름을 골랐을 때 새 문서를 만들고 그 파일명을 돌려준다(열지 않는다) */
  create: (title: string) => Promise<string>;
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
