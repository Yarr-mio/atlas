/**
 * 받은 원격 메시지를 잠시 붙잡아 두는 문(D-18). 편집기가 한글 조합 중일 때 닫으면
 * 그동안 온 문서 · 접속자 메시지를 받은 순서대로 쌓았다가 열 때 한꺼번에 반영한다.
 * Y.Doc에 늦게 들어갈 뿐이라 화면과 Y.Text는 늘 같은 내용이다
 */
export class RemoteHold {
  private holding = false;
  private queue: Array<() => void> = [];

  get held(): boolean {
    return this.holding;
  }

  hold(): void {
    this.holding = true;
  }

  release(): void {
    this.holding = false;
    const pending = this.queue;
    this.queue = [];
    for (const apply of pending) {
      apply();
    }
  }

  /** 열려 있으면 바로, 닫혀 있으면 열릴 때 반영한다 */
  pass(apply: () => void): void {
    if (this.holding) {
      this.queue.push(apply);
    } else {
      apply();
    }
  }

  /** 연결을 닫을 때: 쌓인 메시지는 버린다. 다시 연결하면 상태 벡터로 다시 맞춘다 */
  clear(): void {
    this.holding = false;
    this.queue = [];
  }
}
