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

  it('스파이크 폴더는 prettier 검사에서 뺀다', () => {
    const ignored = readRepoFile('.prettierignore').split('\n');
    expect(ignored).toContain('spikes/');
  });
});
