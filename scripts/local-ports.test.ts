import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const COMPOSE = readFileSync(
  new URL('../docker-compose.yml', import.meta.url),
  'utf8',
);
/** `ports:` 아래에 이어지는 `- …` 줄 */
const PORT_BLOCK = /^( +)ports:\n((?:\1 +- .+\n?)+)/gm;

function publishedPorts(compose: string): string[] {
  return [...compose.matchAll(PORT_BLOCK)].flatMap(([, , lines = '']) =>
    lines
      .trimEnd()
      .split('\n')
      .map((line) => line.replace(/^ +- /, '').replaceAll(/['"]/g, '')),
  );
}

describe('docker-compose.yml', () => {
  it('개발용 비밀번호를 쓰는 서비스는 내 컴퓨터에서만 접속된다', () => {
    const ports = publishedPorts(COMPOSE);
    const services = COMPOSE.match(/^ +ports:/gm)?.length;
    expect(ports.length).toBeGreaterThanOrEqual(services ?? 1);
    expect(ports.filter((port) => !port.startsWith('127.0.0.1:'))).toEqual([]);
  });
});
