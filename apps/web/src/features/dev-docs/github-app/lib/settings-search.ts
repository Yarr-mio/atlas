import {
  GITHUB_CONNECT_RESULT_PARAM,
  GitHubConnectResult,
} from '@polaris/schema';

/** F08 · F09 주소 `?github=<결과>`: GitHub에서 App 연결을 마치고 돌아왔다 */
export interface ProjectSettingsSearch {
  [GITHUB_CONNECT_RESULT_PARAM]?: GitHubConnectResult;
}

export function parseProjectSettingsSearch(
  search: Record<string, unknown>,
): ProjectSettingsSearch {
  const { data } = GitHubConnectResult.safeParse(
    search[GITHUB_CONNECT_RESULT_PARAM],
  );
  return data === undefined ? {} : { [GITHUB_CONNECT_RESULT_PARAM]: data };
}
