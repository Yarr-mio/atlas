import { useCallback, useEffect, useMemo, useState } from 'react';

const ESCAPE = 'Escape';

/** 차례별 안내 문구 */
export interface LinkHints {
  readonly pickStart: string;
  readonly pickEnd: string;
  /** 이을 수 없는 것을 골랐다 */
  readonly refused: string;
}

export interface LinkPicking {
  /** 먼저 고른 것. 없으면 시작을 고를 차례 */
  readonly start: string | null;
  readonly hint: string;
  readonly pick: (id: string) => void;
}

export interface LinkPickingInput {
  /** 이었으면 true */
  connect: (start: string, end: string) => boolean;
  /** 고를 수 있는 것들. 고른 시작을 팀원이 지우면 시작부터 다시 고른다 */
  targets: Pick<ReadonlyMap<string, unknown>, 'has'>;
  /** 컴포넌트 밖 상수로 둔다 */
  hints: LinkHints;
}

interface LinkState {
  readonly start: string | null;
  readonly refused: boolean;
}

const IDLE: LinkState = { start: null, refused: false };

function hintOf({ start, refused }: LinkState, hints: LinkHints): string {
  if (refused) {
    return hints.refused;
  }
  return start === null ? hints.pickStart : hints.pickEnd;
}

/** 도구 모음의 잇기: 켜고 → 시작 → 이을 것을 고르면 이어지고 꺼진다. Esc로 취소 */
export function useLinkPicking({ connect, targets, hints }: LinkPickingInput) {
  const [picked, setState] = useState<LinkState | null>(null);
  const lost = !!picked?.start && !targets.has(picked.start);
  const state = lost ? IDLE : picked;
  const active = state !== null;
  const toggle = useCallback(
    () => setState((current) => (current ? null : IDLE)),
    [],
  );
  useEffect(() => {
    if (!active) {
      return undefined;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === ESCAPE) {
        setState(null);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [active]);

  const linking = useMemo<LinkPicking | null>(() => {
    if (state === null) {
      return null;
    }
    const { start } = state;
    const pick = (id: string) => {
      if (start === null) {
        setState({ start: id, refused: false });
      } else if (connect(start, id)) {
        setState(null);
      } else {
        setState({ start, refused: true });
      }
    };
    return { start, hint: hintOf(state, hints), pick };
  }, [state, connect, hints]);
  return { linking, toggle };
}
