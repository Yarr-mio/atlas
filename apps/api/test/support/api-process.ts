import { type ChildProcess, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { createServer, type AddressInfo } from 'node:net';
import { fileURLToPath } from 'node:url';
import { INVITE_LINK_KEY_BYTES } from '@/common/env/env.ts';
import { waitFor } from './collab-client.ts';

const API_ROOT = fileURLToPath(new URL('../..', import.meta.url));
const START_TIMEOUT_MS = 60_000;

export interface ApiProcess {
  baseUrl: string;
  /** 신호를 보내고 끝날 때까지 걸린 시간(ms) */
  stop(signal: NodeJS.Signals): Promise<number>;
  /** 아직 살아 있으면 강제로 끝낸다 */
  kill(): void;
}

async function freePort(): Promise<number> {
  const server = createServer().listen(0);
  await once(server, 'listening');
  const { port } = server.address() as AddressInfo;
  server.close();
  await once(server, 'close');
  return port;
}

async function responds(url: string): Promise<boolean> {
  try {
    await fetch(url);
    return true;
  } catch {
    return false;
  }
}

function exited(child: ChildProcess): boolean {
  return child.exitCode !== null || child.signalCode !== null;
}

/** 배포와 같이 src/main.ts를 별도 프로세스로 띄운다 */
export async function startApiProcess(
  databaseUrl: string,
): Promise<ApiProcess> {
  const port = await freePort();
  const child = spawn(
    process.execPath,
    ['--import', '@swc-node/register/esm-register', 'src/main.ts'],
    {
      cwd: API_ROOT,
      env: {
        PATH: process.env.PATH,
        PORT: String(port),
        LOG_LEVEL: 'warn',
        DATABASE_URL: databaseUrl,
        INVITE_LINK_KEY: randomBytes(INVITE_LINK_KEY_BYTES).toString('base64'),
        S3_BUCKET: 'polaris-unused',
      },
      stdio: 'inherit',
    },
  );
  const baseUrl = `http://localhost:${port}`;
  await waitFor(() => exited(child) || responds(baseUrl), START_TIMEOUT_MS);
  if (exited(child)) {
    throw new Error('API 프로세스가 뜨지 못했습니다');
  }
  return {
    baseUrl,
    async stop(signal) {
      const startedAt = Date.now();
      const exit = once(child, 'exit');
      child.kill(signal);
      await exit;
      return Date.now() - startedAt;
    },
    kill: () => child.kill('SIGKILL'),
  };
}
