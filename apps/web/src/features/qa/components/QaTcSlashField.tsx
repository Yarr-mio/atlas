import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react';
import { QaTcSlashMenu } from '@/features/qa/components/QaTcSlashMenu';
import type { QaTcSlash } from '@/features/qa/hooks/use-qa-tc-slash';
import { useQaTcSlashKeys } from '@/features/qa/hooks/use-qa-tc-slash-keys';
import {
  qaTcSlashItems,
  slashQuery,
  type QaTcSlashItem,
  type QaTcSlashPick,
} from '@/features/qa/lib/qa-tc-slash';

/** `/` 입력으로 입력칸이 교체될 때 포커스와 커서 유지 */
function useKeepFocus(
  frame: { current: HTMLDivElement | null },
  caret: number | null,
) {
  const initialCaret = useRef(caret);
  useLayoutEffect(() => {
    const at = initialCaret.current;
    const field = frame.current?.querySelector<
      HTMLInputElement | HTMLTextAreaElement
    >('input, textarea');
    if (at === null || !field) {
      return;
    }
    field.focus();
    field.setSelectionRange(at, at);
  }, [frame]);
}

/** 한글 조합 중 글자, 확정 전에는 저장되지 않아 검색용으로 따로 보관 */
function useComposingText() {
  const [text, setText] = useState<string | null>(null);
  return {
    text,
    onInput: (event: FormEvent) => {
      const { target, nativeEvent } = event;
      const composing =
        nativeEvent instanceof InputEvent && nativeEvent.isComposing;
      const field =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement;
      setText(composing && field ? target.value : null);
    },
    onCompositionEnd: () => setText(null),
  };
}

/** 조합을 끝내 고른 값이 조합 글자로 덮이지 않게 함 */
function finishComposition() {
  const field = document.activeElement;
  if (field instanceof HTMLElement) {
    field.blur();
    field.focus();
  }
}

/** 고른 뒤 칸 종류가 바뀌어 입력칸이 교체되면 같은 칸에 포커스 */
function restoreFocus(host: Element | null | undefined) {
  requestAnimationFrame(() => {
    if (!host || document.activeElement !== document.body) {
      return;
    }
    const field =
      host.querySelector<HTMLElement>('input, textarea') ??
      host.querySelector<HTMLElement>('button');
    field?.focus();
  });
}

/** `/` 메뉴가 붙는 입력칸, 칸을 벗어나거나 Esc면 메뉴 닫기 */
export function QaTcSlashField({
  slash,
  query,
  columnsOnly = false,
  onPick,
  children,
}: {
  slash: QaTcSlash;
  query: string | null;
  columnsOnly?: boolean;
  onPick: (pick: QaTcSlashPick) => void;
  children: ReactNode;
}) {
  const anchor = `--qa-tc-slash-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const frame = useRef<HTMLDivElement>(null);
  useKeepFocus(frame, slash.caret);
  const composing = useComposingText();
  const shown = composing.text === null ? query : slashQuery(composing.text);
  const open = slash.open && shown !== null;
  const items = open ? qaTcSlashItems(shown, columnsOnly) : [];
  const choose = (item: QaTcSlashItem) => {
    const host = frame.current?.parentElement;
    if (composing.text !== null) {
      finishComposition();
    }
    slash.end();
    onPick(item.pick);
    restoreFocus(host);
  };
  const keys = useQaTcSlashKeys({
    open,
    query: shown ?? '',
    items,
    onChoose: choose,
    onDismiss: slash.dismiss,
  });
  return (
    <div
      ref={frame}
      className="relative"
      style={{ anchorName: anchor }}
      data-qa-tc-slash-open={items.length > 0 || undefined}
      onBlur={slash.end}
      onInput={composing.onInput}
      onCompositionEnd={composing.onCompositionEnd}
      {...keys.handlers}
    >
      {children}
      {open && (
        <QaTcSlashMenu
          items={items}
          active={keys.active}
          anchor={anchor}
          onActive={keys.setActive}
          onPick={choose}
        />
      )}
    </div>
  );
}
