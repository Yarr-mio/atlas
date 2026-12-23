import { useCallback, useEffect, useMemo, useState } from 'react';

const ESCAPE = 'Escape';
const PICK_START = '시작할 컬럼을 고르세요 · Esc로 취소';
const PICK_END = '이을 컬럼을 고르세요 · Esc로 취소';
const NOT_ALLOWED = '이미 이은 컬럼입니다. 다른 컬럼을 고르세요';

export interface RelationLinking {
  /** 먼저 고른 컬럼. 없으면 시작을 고를 차례 */
  readonly start: string | null;
  readonly hint: string;
  readonly pick: (columnId: string) => void;
}

interface LinkState {
  readonly start: string | null;
  readonly refused: boolean;
}

const IDLE: LinkState = { start: null, refused: false };

function hintOf({ start, refused }: LinkState): string {
  if (refused) {
    return NOT_ALLOWED;
  }
  return start === null ? PICK_START : PICK_END;
}

/**
 * 도구 모음 `관계 연결`: 켜고 → 시작 컬럼 → 이을 컬럼을 고르면 관계선이 생기고 꺼진다. Esc로 취소.
 * connect는 이었으면 true. 고른 시작 컬럼을 팀원이 지우면(columns에 없으면) 시작부터 다시 고른다
 */
export function useRelationLinking(
  connect: (start: string, end: string) => boolean,
  columns: Pick<ReadonlyMap<string, unknown>, 'has'>,
) {
  const [picked, setState] = useState<LinkState | null>(null);
  const lost = !!picked?.start && !columns.has(picked.start);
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

  const linking = useMemo<RelationLinking | null>(() => {
    if (state === null) {
      return null;
    }
    const { start } = state;
    const pick = (columnId: string) => {
      if (start === null) {
        setState({ start: columnId, refused: false });
      } else if (connect(start, columnId)) {
        setState(null);
      } else {
        setState({ start, refused: true });
      }
    };
    return { start, hint: hintOf(state), pick };
  }, [state, connect]);
  return { linking, toggle };
}
