import { z } from 'zod';

/** F09 주소에 연결 결과를 싣는 칸: `?github=connected` */
export const GITHUB_CONNECT_RESULT_PARAM = 'github';

/** 레포를 GitHub App에 잇고 F09로 돌아올 때의 결과 */
export const GitHubConnectResult = z.enum([
  'connected',
  /** App이 이 레포에 설치되지 않았다 */
  'not_installed',
  /** 설치는 있지만 이 사람의 GitHub 계정이 그 레포에 접근할 수 없다 */
  'no_access',
  /** GitHub 화면에서 취소했다 */
  'cancelled',
  /** 조직 관리자에게 설치 승인을 요청했다 */
  'requested',
  /** GitHub와 통신하지 못했다 */
  'failed',
  /** 연결 요청이 만료됐거나 확인되지 않는다. 어느 레포인지 몰라 첫 화면(`/`)으로 돌아온다 */
  'expired',
]);
export type GitHubConnectResult = z.infer<typeof GitHubConnectResult>;

/** `POST /repositories/:repositoryId/github-app`: 브라우저가 이동할 GitHub 주소 */
export const GitHubConnectStart = z.object({ url: z.url() });
export type GitHubConnectStart = z.infer<typeof GitHubConnectStart>;
