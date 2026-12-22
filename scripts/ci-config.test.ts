import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const REPO_ROOT = new URL('../', import.meta.url);

function readRepoFile(path: string): string {
  return readFileSync(new URL(path, REPO_ROOT), 'utf8');
}

describe('CI 설정', () => {
  it('PR의 turbo --affected는 원격 base 브랜치를 기준으로 삼는다', () => {
    const ci = readRepoFile('.github/workflows/ci.yml');
    expect(ci).toMatch(
      /turbo run [^\n]*--affected[^\n]*\n\s+env:\n(?:\s+#[^\n]*\n)*\s+TURBO_SCM_BASE: origin\//,
    );
  });

  it('api 테스트(컨테이너)는 웹 브라우저 테스트와 같은 turbo 실행에서 겹쳐 돌지 않는다', () => {
    const turboRuns = readRepoFile('.github/workflows/ci.yml')
      .split('\n')
      .filter((line) => line.includes('turbo run'));
    expect(turboRuns).toHaveLength(2);
    expect(turboRuns[0]).toContain('--filter=!@polaris/api');
    expect(turboRuns[1]).toContain('--filter=@polaris/api');
  });

  it('웹을 빌드한 뒤 첫 묶음 크기를 검사한다', () => {
    const ci = readRepoFile('.github/workflows/ci.yml');
    const build = ci.indexOf('pnpm --filter @polaris/web build');
    expect(build).toBeGreaterThan(-1);
    expect(ci.indexOf('pnpm check:bundle')).toBeGreaterThan(build);
  });

  it('check:repo를 도는 check 잡은 origin/main 이름을 읽도록 전체 기록을 받는다', () => {
    const ci = readRepoFile('.github/workflows/ci.yml');
    const checkJob = ci.slice(ci.indexOf('\n  check:'), ci.indexOf('\n  e2e:'));
    expect(checkJob).toContain('fetch-depth: 0');
    expect(checkJob).toContain('pnpm check:repo');
  });

  it('스파이크 폴더는 prettier 검사에서 뺀다', () => {
    const ignored = readRepoFile('.prettierignore').split('\n');
    expect(ignored).toContain('spikes/');
  });
});
