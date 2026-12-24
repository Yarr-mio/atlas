import type { Violation } from './types.ts';

export interface SourceFile {
  path: string;
  text: string;
}

const API_SOURCE = /^apps\/api\/src\/.+\.ts$/;
const TEST_SOURCE = /\.test\.ts$/;
const GLOBAL_ACCESS = /\.global\b/;

/**
 * 테넌트 범위 가드(db.tenant) 밖의 db.global을 써도 되는 파일과 이유(리뷰 #15).
 * 이 파일들은 전역 테이블과 팀 행 자체만 다룬다. 팀 테이블(멤버 · 초대 · 프로젝트 …)을 건너는 읽기 · 쓰기는
 * Database의 이름 있는 함수로 둔다. 바꾸면 docs/permissions.md 3절 표도 고친다
 */
export const GLOBAL_DB_ALLOWLIST: Readonly<Record<string, string>> = {
  'apps/api/src/modules/auth/session.service.ts': 'session',
  'apps/api/src/modules/auth/login.service.ts': 'user · auth_identity',
  'apps/api/src/modules/auth/email-login.service.ts': 'email_login_code',
  'apps/api/src/modules/account/account.service.ts': 'user · auth_identity',
  'apps/api/src/modules/workspace/workspace.service.ts':
    '팀 행: 주소 중복 확인 · 이름 바꾸기',
  'apps/api/src/modules/workspace/agent-guide.service.ts':
    '팀 행: 에이전트 지침 칸 · 고친 사람 이름',
  'apps/api/src/modules/workspace/invite-acceptance.service.ts':
    '초대 미리보기: 팀 이름 · 초대한 사람 이름',
  'apps/api/src/modules/workspace/email-invites.service.ts':
    '초대 메일: 초대한 사람 이름',
  'apps/api/src/modules/oauth/oauth-client.service.ts': 'oauth_client',
};

function usesGlobal({ path, text }: SourceFile): boolean {
  return (
    API_SOURCE.test(path) &&
    !TEST_SOURCE.test(path) &&
    !(path in GLOBAL_DB_ALLOWLIST) &&
    GLOBAL_ACCESS.test(text)
  );
}

export function checkGlobalDb(sources: SourceFile[]): Violation[] {
  const files = sources.filter(usesGlobal).map(({ path }) => path);
  if (files.length === 0) {
    return [];
  }
  return [
    {
      rule: 'global-db',
      message:
        'db.global은 테넌트 범위 가드를 지나지 않는다. 팀 테이블을 건너는 읽기 · 쓰기는 infra/prisma/database.ts에 이름 있는 함수로 두고, 전역 테이블만 다루면 scripts/repo-rules/global-db.ts 허용 목록과 docs/permissions.md에 이유를 적어라.',
      files,
    },
  ];
}
