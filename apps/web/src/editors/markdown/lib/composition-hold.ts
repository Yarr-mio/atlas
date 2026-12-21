import type { Extension } from '@codemirror/state';
import { ViewPlugin } from '@codemirror/view';
import type { RemoteHold } from '@/shared/collab';

/**
 * 한글 조합 중 원격 반영 보류(D-18). 조합이 시작되면 원격 메시지를 붙잡고, 조합이 끝난 뒤
 * 다음 작업까지 새 조합이 시작되지 않으면 푼다. Chromium은 음절이 넘어갈 때 compositionend와
 * 다음 compositionstart를 같은 작업 안에서 보내므로, 단어를 이어 치는 동안은 계속 붙잡고
 * 띄어쓰기 · 방향키 · 클릭 · 포커스 잃음으로 조합이 끝나면 푼다
 */
export function compositionHold(remoteHold: RemoteHold): Extension {
  return ViewPlugin.define((view) => {
    let composing = false;
    let releaseTimer: ReturnType<typeof setTimeout> | undefined;
    const start = () => {
      composing = true;
      clearTimeout(releaseTimer);
      remoteHold.hold();
    };
    const end = () => {
      composing = false;
      clearTimeout(releaseTimer);
      releaseTimer = setTimeout(() => {
        if (!composing && !view.composing) {
          remoteHold.release();
        }
      });
    };
    const target = view.contentDOM;
    target.addEventListener('compositionstart', start);
    target.addEventListener('compositionend', end);
    return {
      destroy() {
        clearTimeout(releaseTimer);
        target.removeEventListener('compositionstart', start);
        target.removeEventListener('compositionend', end);
        remoteHold.release();
      },
    };
  });
}
