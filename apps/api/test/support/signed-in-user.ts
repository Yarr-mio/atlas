import { randomUUID } from 'node:crypto';
import type { WorkspaceRole } from '@/infra/prisma/index.ts';
import { AuthCookie } from '@/modules/auth/auth-cookies.ts';
import { SessionService } from '@/modules/auth/session.service.ts';
import { type AuthApp, cookieHeader } from './auth-app.ts';
import type { TestDatabase } from './test-database.ts';

export interface SignedInUser {
  id: string;
  /** 세션 토큰 */
  session: string;
  /** 세션 쿠키 헤더 */
  cookie: string;
}

/** 가입 절차 없이 사용자와 세션을 만들고 세션 쿠키 헤더를 돌려준다 */
export async function signedInUser(
  testDb: TestDatabase,
  auth: AuthApp,
): Promise<SignedInUser> {
  const user = await testDb.db.global.user.create({
    data: { email: `${randomUUID()}@example.com`, name: '민석' },
  });
  const token = await auth.app.get(SessionService).create(user.id, null);
  return {
    id: user.id,
    session: token,
    cookie: cookieHeader({ [AuthCookie.Session]: token }),
  };
}

/** 초대 절차 없이 팀 멤버로 넣는다 */
export async function addMember(
  testDb: TestDatabase,
  workspaceId: string,
  userId: string,
  role: WorkspaceRole = 'member',
): Promise<void> {
  await testDb.db.tenant(workspaceId).workspaceMember.create({
    data: { workspaceId, userId, role },
  });
}
