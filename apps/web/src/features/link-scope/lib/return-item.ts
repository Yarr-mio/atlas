import type { RouterHistory } from '@tanstack/react-router';

declare module '@tanstack/react-router' {
  interface HistoryState {
    /** 연결을 따라 떠날 때 보던 항목. 주소에는 보이지 않고, 뒤로 · 앞으로 · 새로고침으로 이 기록에 오면 다시 연다 */
    returnItem?: string;
  }
}

/** 지금 방문 기록에 보던 항목을 적는다. 기록을 새로 쌓지 않는다 */
export function keepReturnItem(history: RouterHistory, itemId: string): void {
  const { href, state } = history.location;
  history.replace(href, { ...state, returnItem: itemId });
  // 이어서 이동하면 브라우저 기록에 한 번으로 합쳐지므로 먼저 적는다
  history.flush();
}
