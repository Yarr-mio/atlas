import { LoginRejection } from '@polaris/schema';

/** 개인 설정 탭: 프로필 · 로그인 방법 · 연결된 앱(F01) · 고급(PAT, F02) · 로그인 기기(F03) */
export const SETTINGS_TABS = [
  'profile',
  'login',
  'apps',
  'pat',
  'devices',
] as const;
export type SettingsTab = (typeof SETTINGS_TABS)[number];

export const SETTINGS_TAB_LABEL: Record<SettingsTab, string> = {
  profile: '프로필',
  login: '로그인 방법',
  apps: '연결된 앱',
  pat: '고급 (PAT)',
  devices: '로그인 기기',
};

export interface SettingsSearch {
  tab: SettingsTab;
  /** 연결이 막혔을 때 콜백이 남기는 이유 */
  error?: LoginRejection;
}

const DEFAULT_TAB: SettingsTab = 'profile';

function isTab(value: unknown): value is SettingsTab {
  return SETTINGS_TABS.some((tab) => tab === value);
}

/** /me/settings?tab=login&error=identity_taken */
export function parseSettingsSearch(
  search: Record<string, unknown>,
): SettingsSearch {
  const tab = isTab(search['tab']) ? search['tab'] : DEFAULT_TAB;
  const error = LoginRejection.safeParse(search['error']);
  return error.success ? { tab, error: error.data } : { tab };
}
