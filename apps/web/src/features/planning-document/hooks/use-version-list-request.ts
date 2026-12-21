import { useNavigate, useSearch } from '@tanstack/react-router';
import { useEffect } from 'react';

/** 주소 `?versions=true`(받은함 승인 항목, C17 → C13)면 버전 목록 창을 열고 주소에서 뺀다(한 번만) */
export function useVersionListRequest(openList: () => void): void {
  const { versions } = useSearch({ strict: false });
  const navigate = useNavigate();
  useEffect(() => {
    if (versions) {
      openList();
      void navigate({
        to: '.',
        replace: true,
        search: (prev) => ({ ...prev, versions: undefined }),
      });
    }
  }, [versions, openList, navigate]);
}
