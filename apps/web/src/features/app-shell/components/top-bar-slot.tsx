import { createContext, type ReactNode, useContext, useEffect } from 'react';
import { createPortal } from 'react-dom';

const PresenceSlotContext = createContext<HTMLElement | null>(null);

/** 상단 바 접속자 자리(DOM). AppShell이 TopBar에서 받아 본문에 내려 준다 */
export const PresenceSlotProvider = PresenceSlotContext.Provider;

/** 본문(문서 화면)이 상단 바 접속자 자리에 그린다. 문서 연결은 본문이 갖고 있기 때문이다 */
export function TopBarPresence({ children }: { children: ReactNode }) {
  const slot = useContext(PresenceSlotContext);
  return slot ? createPortal(children, slot) : null;
}

/** 문서 화면이 라우트 경로 뒤에 더할 칸(개발 문서 `레포 / 브랜치 폴더 / 카테고리`, D2). AppShell이 받는다 */
const PageCrumbsContext = createContext<
  ((crumbs: readonly string[]) => void) | null
>(null);

export const PageCrumbsProvider = PageCrumbsContext.Provider;

/** 칸 묶음을 한 글로 비교해 같은 경로면 다시 알리지 않는다 */
const CRUMB_SEPARATOR = '\u0000';

/** 상단 바 경로 끝에 칸을 더한다. 화면을 떠나면 뺀다 */
export function useTopBarCrumbs(crumbs: readonly string[]): void {
  const set = useContext(PageCrumbsContext);
  const key = crumbs.join(CRUMB_SEPARATOR);
  useEffect(() => {
    if (!set) {
      return undefined;
    }
    set(key ? key.split(CRUMB_SEPARATOR) : []);
    return () => set([]);
  }, [set, key]);
}
