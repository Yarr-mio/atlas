import { createRoute, redirect } from '@tanstack/react-router';
import { homeLinkOf, lastSettingsLinkOf } from '@/features/app-shell';
import { parseProjectSettingsSearch } from '@/features/dev-docs';
import { authedRoute } from '@/routes/authed';

/** GitHub에서 돌아왔는데 서버가 어느 레포인지 확인하지 못하면 `?github=expired`로 온다. 누르던 설정 화면에서 알린다 */
export const indexRoute = createRoute({
  getParentRoute: () => authedRoute,
  path: '/',
  validateSearch: parseProjectSettingsSearch,
  beforeLoad: ({ context, search }) => {
    if (context.shell) {
      redirect({
        throw: true,
        ...(search.github
          ? { ...lastSettingsLinkOf(context.shell), search }
          : homeLinkOf(context.shell)),
        replace: true,
      });
    }
  },
});
