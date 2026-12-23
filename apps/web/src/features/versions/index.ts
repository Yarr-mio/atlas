export { VersionDialogs } from '@/features/versions/components/VersionDialogs';
export type { VersionDialogsProps } from '@/features/versions/components/VersionDialogs';
export { useVersionDialogs } from '@/features/versions/hooks/use-version-dialogs';
export type { VersionViewRequest } from '@/features/versions/lib/version-view-request';
export type { VersionDialogsState } from '@/features/versions/hooks/use-version-dialogs';
export { useVersionStatus } from '@/features/versions/hooks/use-version-status';
export {
  canTagNewVersion,
  versionLabelText,
} from '@/features/versions/lib/version-display';
export { versionNameRo } from '@/features/versions/lib/restore-text';
export { ApprovalBadge } from '@/features/versions/components/ApprovalBadge';
/** 임시(#348 머지 전): 테스트가 쓰는 계약 타입 */
export type { VersionNotice } from '@/features/versions/lib/change-notice-contract';
