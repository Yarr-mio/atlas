export { AppShell } from '@/features/app-shell/components/AppShell';
export { useHideRouteScope } from '@/features/app-shell/hooks/hide-route-scope';
export { useTeamlessProjectRoute } from '@/features/app-shell/lib/teamless';
export { useForgetProject } from '@/features/app-shell/hooks/last-project';
export { OnHoldNotice } from '@/features/app-shell/components/OnHoldNotice';
export {
  TopBarPresence,
  useTopBarCrumbs,
} from '@/features/app-shell/components/top-bar-slot';
export { useTeamName } from '@/features/app-shell/api/shell-data';
export {
  AREA_TITLE,
  DEFAULT_PLANNING_KIND,
  isPlanningKind,
  PLANNING_KIND_LABEL,
} from '@/features/app-shell/lib/areas';
export { PLANNING_KIND_ICON } from '@/features/app-shell/components/planning-kind-icon';
export type { AppArea, PlanningKind } from '@/features/app-shell/lib/areas';
export { loadShellData } from '@/features/app-shell/api/shell-data';
export type { ShellData } from '@/features/app-shell/api/shell-data';
export {
  homeLinkOf,
  lastSettingsLinkOf,
} from '@/features/app-shell/lib/team-links';
