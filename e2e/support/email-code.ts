import { createHash, randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
import pg from 'pg';
import { E2E } from '@/support/env.ts';

const CODE = '042917';
const CODE_TTL_MS = 10 * 60 * 1000;
const NO_CONTENT = 204;

/** 서버는 `주소:번호`의 sha256만 저장하므로 같은 방식으로 넣는다 */
async function seedEmailCode(email: string): Promise<void> {
  const client = new pg.Client({ connectionString: E2E.databaseUrl });
  await client.connect();
  try {
    await client.query(
      'INSERT INTO email_login_code (id, email, code_hash, expires_at) VALUES ($1, $2, $3, $4)',
      [
        randomUUID(),
        email,
        createHash('sha256').update(`${email}:${CODE}`).digest('hex'),
        new Date(Date.now() + CODE_TTL_MS),
      ],
    );
  } finally {
    await client.end();
  }
}

/** 메일 수신함이 없는 E2E에서 발송 요청만 대신 받아 아는 번호를 DB에 넣는다. 확인 요청은 실제 서버로 간다 */
export async function deliverEmailCode(
  page: Page,
  email: string,
): Promise<string> {
  await page.route('**/api/auth/email/code', async (route) => {
    await seedEmailCode(email);
    await route.fulfill({ status: NO_CONTENT });
  });
  return CODE;
}
