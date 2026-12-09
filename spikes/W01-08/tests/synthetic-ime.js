/**
 * 페이지 안에 주입하는 합성 IME. 브라우저 IME 대신 DOM 텍스트를 직접 바꾸고 composition 이벤트를 쏜다.
 * 조합 범위는 "현재 캐럿 바로 앞 len 글자"로 추적한다(원격 변경 뒤 캐럿이 조합 끝에 남아 있어야 함).
 * 범위를 잃으면 lost 카운터를 올린다 → 테스트가 이를 실패로 본다.
 */
export function installSyntheticIme() {
  let text = '';
  const stats = { lost: 0 };

  const contentDOM = () => document.activeElement;
  const fire = (type, data) =>
    contentDOM().dispatchEvent(
      new CompositionEvent(type, { bubbles: true, data }),
    );
  const fireInput = (data) =>
    contentDOM().dispatchEvent(
      new InputEvent('input', {
        bubbles: true,
        data,
        inputType: 'insertCompositionText',
        isComposing: true,
      }),
    );

  function caretTextNode() {
    const sel = getSelection();
    let node = sel.focusNode;
    let offset = sel.focusOffset;
    if (node.nodeType !== Node.TEXT_NODE) {
      const before = node.childNodes[offset - 1];
      if (before?.nodeType === Node.TEXT_NODE)
        return { node: before, offset: before.data.length };
      const created = document.createTextNode('');
      node.insertBefore(created, node.childNodes[offset] ?? null);
      return { node: created, offset: 0 };
    }
    return { node, offset };
  }

  function replaceComposition(next) {
    const { node, offset } = caretTextNode();
    const start = offset - text.length;
    if (start < 0 || node.data.slice(start, offset) !== text) stats.lost += 1;
    const from = Math.max(start, 0);
    node.data = node.data.slice(0, from) + next + node.data.slice(offset);
    getSelection().collapse(node, from + next.length);
    text = next;
  }

  window.synthIme = {
    stats,
    start() {
      text = '';
      fire('compositionstart', '');
    },
    update(next) {
      replaceComposition(next);
      fire('compositionupdate', next);
      fireInput(next);
    },
    commit(next) {
      replaceComposition(next);
      fire('compositionupdate', next);
      fireInput(next);
      fire('compositionend', next);
      text = '';
    },
  };
}
