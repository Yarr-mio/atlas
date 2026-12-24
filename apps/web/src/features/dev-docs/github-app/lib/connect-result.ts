import type { GitHubConnectResult } from '@polaris/schema';

export const CONNECT_RESULT_MESSAGE: Readonly<
  Record<GitHubConnectResult, string>
> = {
  connected: 'GitHub App을 연결했습니다. 이제 PR 상태가 저절로 바뀝니다.',
  not_installed:
    '설치한 GitHub App에 이 레포가 없습니다. GitHub에서 이 레포를 고른 뒤 다시 눌러 주세요.',
  no_access:
    '지금 GitHub 계정으로는 이 레포에 접근할 수 없어 연결하지 않았습니다.',
  cancelled: 'GitHub에서 취소해 연결하지 않았습니다.',
  requested:
    'GitHub 조직 관리자에게 설치를 요청했습니다. 승인되면 다시 눌러 주세요.',
  expired:
    'GitHub 연결 요청을 확인하지 못해 연결하지 않았습니다. 연결할 레포에서 App 설치를 다시 눌러 주세요.',
  failed: 'GitHub에 연결하지 못했습니다. 잠시 뒤 다시 시도해 주세요.',
};
