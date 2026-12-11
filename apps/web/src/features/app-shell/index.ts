export { AppShell } from '@/features/app-shell/AppShell';
export { useForgetProject } from '@/features/app-shell/last-project';
export { OnHoldNotice } from '@/features/app-shell/OnHoldNotice';
export { useTeamName } from '@/features/app-shell/shell-data';
export {
  AREA_TITLE,
  DEFAULT_PLANNING_KIND,
  isPlanningKind,
} from '@/features/app-shell/areas';
export type { AppArea, PlanningKind } from '@/features/app-shell/areas';
export {
  loadShellData,
  ShellDataProvider,
} from '@/features/app-shell/shell-data';
export type { ShellData } from '@/features/app-shell/shell-data';
export { homeLinkOf } from '@/features/app-shell/team-links';
