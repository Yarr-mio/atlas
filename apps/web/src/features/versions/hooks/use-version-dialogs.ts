import { useLocation } from '@tanstack/react-router';
import { useMemo, useState } from 'react';
import type { VersionViewRequest } from '@/features/versions/lib/version-view-request';

export interface VersionDialogsState {
  listOpen: boolean;
  tagOpen: boolean;
  /** 목록을 열며 함께 보일 것(받은함에서 왔을 때만) */
  request: VersionViewRequest | undefined;
  openList: () => void;
  closeList: () => void;
  openTag: () => void;
  closeTag: () => void;
}

/**
 * 버전 목록(C13) · 새 버전(C13-1) 창이 열렸는지. 새 버전 창은 목록 창 위에도 열린다.
 * 이동 상태(`versionView`)는 목록을 여는 순간에 받아 둔다. 주소에서 `versions`를 빼면 함께 사라지기 때문이다
 */
export function useVersionDialogs(): VersionDialogsState {
  const [listOpen, setListOpen] = useState(false);
  const [tagOpen, setTagOpen] = useState(false);
  const [request, setRequest] = useState<VersionViewRequest>();
  const requested = useLocation({ select: ({ state }) => state.versionView });
  return useMemo(
    () => ({
      listOpen,
      tagOpen,
      request,
      openList: () => {
        if (requested) {
          setRequest(requested);
        }
        setListOpen(true);
      },
      closeList: () => {
        setRequest(undefined);
        setListOpen(false);
      },
      openTag: () => setTagOpen(true),
      closeTag: () => setTagOpen(false),
    }),
    [listOpen, tagOpen, request, requested],
  );
}
