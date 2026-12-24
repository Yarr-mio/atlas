import type { Extension } from '@codemirror/state';
import { useEffect, useMemo, useState } from 'react';
import type * as Y from 'yjs';
import { watchCellSecrets } from '@/editors/secret-warning/lib/cell-secrets';
import type { SpottedSecret } from '@/editors/secret-warning/lib/spotted-secret';
import { watchTextSecrets } from '@/editors/secret-warning/lib/text-secrets';
import type { CellSelection } from '@/shared/draft';
import type { UndoOrigin } from '@/shared/undo';

const NONE: readonly SpottedSecret[] = [];

export interface SecretWarningInput {
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
  /** 그 칸으로 가서 고른다. 바뀌면 다시 듣기 시작하므로 고정해 넘긴다 */
  revealCell: (cell: CellSelection) => void;
}

export interface SecretWarningState {
  /** 긴 글 편집기에 더하는 확장 */
  readonly textWatch: Extension;
  /** 아직 닫지 않은 비밀들 */
  readonly secrets: readonly SpottedSecret[];
  readonly dismiss: () => void;
}

/** 내가 넣은 글에서 찾은 비밀(AC-CM-07). 닫은 것은 같은 글이나 이어 고친 글로 다시 뜨지 않는다 */
export function useSecretWarning({
  doc,
  undoOrigin,
  revealCell,
}: SecretWarningInput): SecretWarningState {
  const [inText, setInText] = useState(NONE);
  const [inCells, setInCells] = useState(NONE);
  const [dismissed, setDismissed] = useState<ReadonlySet<string>>(new Set());
  const textWatch = useMemo(() => watchTextSecrets(setInText), []);
  useEffect(
    () =>
      watchCellSecrets({
        doc,
        origin: undoOrigin,
        report: setInCells,
        reveal: revealCell,
      }),
    [doc, undoOrigin, revealCell],
  );
  const secrets = [...inCells, ...inText].filter(
    ({ id, text }) => !dismissed.has(id) && !dismissed.has(text),
  );
  const dismiss = () =>
    setDismissed(
      new Set([...dismissed, ...secrets.flatMap(({ id, text }) => [id, text])]),
    );
  return { textWatch, secrets, dismiss };
}
