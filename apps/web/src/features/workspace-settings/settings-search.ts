import type { Role } from '@polaris/policy';
import { WorkspaceRole } from '@polaris/schema';

/** 팀 설정 탭 (F04 ~ F07). `/w/:ws/settings?tab=members` */
export const TEAM_SETTINGS_TABS = [
  'general',
  'members',
  'invites',
  'agent-guide',
  'audit',
] as const;
export type TeamSettingsTab = (typeof TEAM_SETTINGS_TABS)[number];

export const TEAM_SETTINGS_TAB_LABEL: Record<TeamSettingsTab, string> = {
  general: '일반',
  members: '멤버',
  invites: '초대',
  'agent-guide': '에이전트 지침',
  audit: '감사 로그',
};

/** member는 멤버 목록 · 에이전트 지침만 읽는다 (테넌시 "역할") */
const MEMBER_TABS: ReadonlySet<TeamSettingsTab> = new Set([
  'members',
  'agent-guide',
]);

export function visibleTabs(role: Role): TeamSettingsTab[] {
  return role === WorkspaceRole.enum.member
    ? TEAM_SETTINGS_TABS.filter((tab) => MEMBER_TABS.has(tab))
    : [...TEAM_SETTINGS_TABS];
}

/** 머리의 `초대하기`는 멤버 · 초대 탭에만 보인다 (W2-D7) */
const INVITE_ACTION_TABS: ReadonlySet<TeamSettingsTab> = new Set([
  'members',
  'invites',
]);

export function showsInviteAction(tab: TeamSettingsTab): boolean {
  return INVITE_ACTION_TABS.has(tab);
}

export interface TeamSettingsSearch {
  tab: TeamSettingsTab;
}

const DEFAULT_TAB: TeamSettingsTab = 'members';

function isTab(value: unknown): value is TeamSettingsTab {
  return TEAM_SETTINGS_TABS.some((tab) => tab === value);
}

export function parseTeamSettingsSearch(
  search: Record<string, unknown>,
): TeamSettingsSearch {
  return { tab: isTab(search['tab']) ? search['tab'] : DEFAULT_TAB };
}
