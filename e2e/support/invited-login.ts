import { createHash, randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
import pg from 'pg';
import { E2E } from '@/support/env.ts';

const KNOWN_CODE = '042917';
const CODE_TTL_MS = 10 * 60 * 1000;
const NO_CONTENT = 204;

/** 아는 인증번호를 DB에 넣는다. 서버는 `주소:번호`의 sha256만 저장하므로 같은 방식으로 넣는다 */
async function seedKnownCode(email: string): Promise<void> {
  const client = new pg.Client({ connectionString: E2E.databaseUrl });
  await client.connect();
  try {
    await client.query(
      'INSERT INTO email_login_code (id, email, code_hash, expires_at) VALUES ($1, $2, $3, $4)',
      [
        randomUUID(),
        email,
        createHash('sha256').update(`${email}:${KNOWN_CODE}`).digest('hex'),
        new Date(Date.now() + CODE_TTL_MS),
      ],
    );
  } finally {
    await client.end();
  }
}

/** 로그인 화면에서 이메일 인증번호로 로그인한다. 메일 수신함이 없어 번호 발송 요청만 대신 받고, 확인은 실제 서버가 한다 */
export async function logInWithEmail(page: Page, email: string): Promise<void> {
  await page.route('**/api/auth/email/code', async (route) => {
    await seedKnownCode(email);
    await route.fulfill({ status: NO_CONTENT });
  });
  await page.getByRole('button', { name: '이메일로 계속하기' }).click();
  await page.getByLabel('이메일').fill(email);
  await page.getByRole('button', { name: '인증번호 받기' }).click();
  await page.getByLabel('인증번호 1번째 자리').fill(KNOWN_CODE);
  await page.getByRole('button', { name: '확인' }).click();
}
