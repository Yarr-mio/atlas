import { createHash, randomBytes, randomUUID } from 'node:crypto';
import pg from 'pg';
import { E2E } from '@/support/env.ts';

const TOKEN_BYTES = 32;
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;
export const SESSION_COOKIE = 'polaris_session';

export interface SeededUser {
  readonly id: string;
  readonly email: string;
  readonly name: string;
  readonly token: string;
}

/**
 * 가입 절차 없이 사용자와 로그인 세션을 DB에 바로 넣는다(테스트 준비에서만). 서버는 쿠키 값의 sha256만 저장하므로
 * 같은 방식으로 넣고 쿠키에는 원래 값을 싣는다
 */
export async function seedSignedInUser(name = 'E2E'): Promise<SeededUser> {
  const client = new pg.Client({ connectionString: E2E.databaseUrl });
  await client.connect();
  try {
    const userId = randomUUID();
    const email = `e2e-${userId}@example.com`;
    const token = randomBytes(TOKEN_BYTES).toString('base64url');
    await client.query(
      'INSERT INTO "user" (id, email, name, updated_at) VALUES ($1, $2, $3, now())',
      [userId, email, name],
    );
    await client.query(
      'INSERT INTO session (id, user_id, id_hash, expires_at) VALUES ($1, $2, $3, $4)',
      [
        randomUUID(),
        userId,
        createHash('sha256').update(token).digest('hex'),
        new Date(Date.now() + SESSION_TTL_MS),
      ],
    );
    return { id: userId, email, name, token };
  } finally {
    await client.end();
  }
}

/** 팀에 사용자를 팀원(member)으로 넣는다(초대 절차 없이, 테스트 준비에서만) */
export async function addWorkspaceMember(
  ws: string,
  userId: string,
): Promise<void> {
  const client = new pg.Client({ connectionString: E2E.databaseUrl });
  await client.connect();
  try {
    const { rowCount } = await client.query(
      `INSERT INTO workspace_member (workspace_id, user_id, role, updated_at)
       SELECT id, $2, 'member', now() FROM workspace WHERE slug = $1`,
      [ws, userId],
    );
    if (rowCount !== 1) {
      throw new Error(`팀 ${ws}에 팀원을 넣지 못했다`);
    }
  } finally {
    await client.end();
  }
}
