import { useParams } from '@tanstack/react-router';
import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useState,
} from 'react';
import { useForgetProject } from '@/features/app-shell/last-project';
import {
  type RouteScope,
  useRouteScope,
} from '@/features/app-shell/shell-scope';

/** 켜면 끄는 함수를 돌려준다 */
type HideRouteScope = () => () => void;

const HideRouteScopeContext = createContext<HideRouteScope>(
  () => () => undefined,
);

/** AppShell이 본문에 내려 준다 */
export const HideRouteScopeProvider = HideRouteScopeContext.Provider;

/**
 * 볼 수 없는 문서 화면(I05)이 떠 있는 동안 앱 틀이 주소의 팀 · 프로젝트를 그리지 않고 잊게 한다.
 * 다른 팀이나 없는 프로젝트가 있는 것처럼 보이지 않게 하려는 것이다. 그리기 전에 바꾸려고 layout effect를 쓴다
 */
export function useHideRouteScope(): void {
  const hide = useContext(HideRouteScopeContext);
  const forget = useForgetProject();
  const { ws, projectKey } = useParams({ strict: false });
  useLayoutEffect(() => {
    if (ws && projectKey) {
      forget({ ws, projectKey });
    }
    return hide();
  }, [hide, forget, ws, projectKey]);
}

const NO_ROUTE_SCOPE: RouteScope = { ws: undefined, project: undefined };

/** 본문이 볼 수 없는 문서(I05)라고 알리면 주소의 팀 · 프로젝트를 쓰지 않는다 */
export function useVisibleRouteScope() {
  const route = useRouteScope();
  const [hidden, setHidden] = useState(false);
  const hide = useCallback(() => {
    setHidden(true);
    return () => setHidden(false);
  }, []);
  return { route: hidden ? NO_ROUTE_SCOPE : route, hide };
}
