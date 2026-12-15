import { createContext, type ReactNode, useContext } from 'react';
import { createPortal } from 'react-dom';

const PresenceSlotContext = createContext<HTMLElement | null>(null);

/** 상단 바 접속자 자리(DOM). AppShell이 TopBar에서 받아 본문에 내려 준다 */
export const PresenceSlotProvider = PresenceSlotContext.Provider;

/** 본문(문서 화면)이 상단 바 접속자 자리에 그린다. 문서 연결은 본문이 갖고 있기 때문이다 */
export function TopBarPresence({ children }: { children: ReactNode }) {
  const slot = useContext(PresenceSlotContext);
  return slot ? createPortal(children, slot) : null;
}
