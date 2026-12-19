import { useMemo, useState } from 'react';

export interface VersionDialogsState {
  listOpen: boolean;
  tagOpen: boolean;
  openList: () => void;
  closeList: () => void;
  openTag: () => void;
  closeTag: () => void;
}

/** 버전 목록(C13) · 새 버전(C13-1) 창이 열렸는지. 새 버전 창은 목록 창 위에도 열린다 */
export function useVersionDialogs(): VersionDialogsState {
  const [listOpen, setListOpen] = useState(false);
  const [tagOpen, setTagOpen] = useState(false);
  return useMemo(
    () => ({
      listOpen,
      tagOpen,
      openList: () => setListOpen(true),
      closeList: () => setListOpen(false),
      openTag: () => setTagOpen(true),
      closeTag: () => setTagOpen(false),
    }),
    [listOpen, tagOpen],
  );
}
