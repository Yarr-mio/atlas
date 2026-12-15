import { type RefObject, useEffect, useRef } from 'react';
import { clipMemory } from '@/editors/design-canvas/commands/lib/clip-text';
import type { CommandInput } from '@/editors/design-canvas/commands/lib/command-handlers';
import { isEditorTarget } from '@/shared/editor-target';
import {
  commandOfKey,
  DesignCommand,
} from '@/editors/design-canvas/commands/lib/design-commands';

export type RunCommand = (
  command: DesignCommand,
  input?: CommandInput,
) => boolean;

const PLAIN_TEXT = 'text/plain';

/** 브라우저 클립보드 이벤트가 뒤따르는 키: 키에서는 기다리고, 이벤트가 오지 않으면 이 탭 클립보드로 한다 */
const CLIPBOARD_COMMANDS: ReadonlySet<DesignCommand> = new Set([
  DesignCommand.Copy,
  DesignCommand.Cut,
  DesignCommand.Paste,
]);

type ClipboardCommand =
  | typeof DesignCommand.Copy
  | typeof DesignCommand.Cut
  | typeof DesignCommand.Paste;

/** 붙여넣기 글자: 글자가 있으면 그것, 파일(이미지)만 있으면 빈 글자(이미지 넣기에 맡긴다), 비었으면 이 탭 클립보드 */
function pastedText(event: ClipboardEvent): string | null {
  const data = event.clipboardData;
  const text = data?.getData(PLAIN_TEXT) ?? '';
  if (text) {
    return text;
  }
  return data && data.files.length > 0 ? '' : null;
}

/** 브라우저 복사 · 잘라내기 · 붙여넣기 이벤트 하나를 처리한다. 처리했으면 true */
function onClipboardEvent(
  command: ClipboardCommand,
  event: ClipboardEvent,
  run: RunCommand,
): boolean {
  if (command === DesignCommand.Paste) {
    return run(command, { text: pastedText(event) });
  }
  if (!run(command)) {
    return false;
  }
  event.clipboardData?.setData(PLAIN_TEXT, clipMemory.read() ?? '');
  return true;
}

/**
 * 편집 명령 단축키(CV-21~28): 물리 키 자리로 받고 입력칸 · 창 안에서는 받지 않는다. 복사 · 잘라내기 · 붙여넣기는
 * 브라우저 클립보드 이벤트로 시스템 클립보드를 쓰고 읽어 다른 탭 · 다른 프로젝트에 붙일 수 있다
 */
export function useCommandKeys(
  scope: RefObject<Element | null>,
  run: RunCommand,
): void {
  const latest = useRef(run);
  useEffect(() => {
    latest.current = run;
  });
  useEffect(() => {
    let pending: DesignCommand | null = null;
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.repeat ||
        // 리뷰(2026-12-17): 같은 본문이던 commands/lib/command-target을 지우고 shared/editor-target을 쓴다
        !isEditorTarget(event.target, scope.current)
      ) {
        return;
      }
      const command = commandOfKey(event)?.id;
      if (command && CLIPBOARD_COMMANDS.has(command)) {
        pending = command;
        window.setTimeout(() => {
          if (pending === command) {
            pending = null;
            latest.current(command);
          }
        });
      } else if (command && latest.current(command)) {
        event.preventDefault();
      }
    };
    const listen = (command: ClipboardCommand) => (event: ClipboardEvent) => {
      if (!isEditorTarget(event.target, scope.current)) {
        return;
      }
      pending = null;
      if (onClipboardEvent(command, event, latest.current)) {
        event.preventDefault();
      }
    };
    const clipboard = [
      ['copy', listen(DesignCommand.Copy)],
      ['cut', listen(DesignCommand.Cut)],
      ['paste', listen(DesignCommand.Paste)],
    ] as const;
    window.addEventListener('keydown', onKeyDown);
    clipboard.forEach(([type, listener]) =>
      window.addEventListener(type, listener),
    );
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      clipboard.forEach(([type, listener]) =>
        window.removeEventListener(type, listener),
      );
    };
  }, [scope]);
}
