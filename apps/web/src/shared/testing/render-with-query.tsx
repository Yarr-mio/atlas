import { QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { render } from 'vitest-browser-react';
import { createQueryClient } from '@/shared/query/query-client';

/** 쿼리 훅을 쓰는 화면을 라우터 없이 그린다. 테스트마다 새 캐시 */
export function renderWithQuery(ui: ReactNode) {
  return render(
    <QueryClientProvider client={createQueryClient()}>
      {ui}
    </QueryClientProvider>,
  );
}
