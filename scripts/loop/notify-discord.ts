import { readFileSync } from 'node:fs';
import { sendToDiscord } from './discord-webhook.ts';
import { splitMessage } from './split-message.ts';

const WEBHOOK_ENV = 'DISCORD_WEBHOOK_URL';
/** argv[0] node · argv[1] 스크립트 다음 */
const FIRST_ARG_INDEX = 2;

async function main(): Promise<void> {
  const [file] = process.argv.slice(FIRST_ARG_INDEX);
  if (file === undefined) {
    throw new Error('사용: pnpm loop:notify <markdown 파일>');
  }
  const webhookUrl = process.env[WEBHOOK_ENV];
  if (webhookUrl === undefined || webhookUrl === '') {
    throw new Error(`환경 변수 ${WEBHOOK_ENV}가 비어 있다.`);
  }
  const chunks = splitMessage(readFileSync(file, 'utf8'));
  await sendToDiscord(chunks, webhookUrl);
  console.log(`loop:notify: ${chunks.length}개 메시지 전송`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : '알 수 없는 오류');
  process.exitCode = 1;
});
