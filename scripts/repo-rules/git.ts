import { execFileSync } from 'node:child_process';
import type { ChangedFile } from './types.ts';

const BASE_REF = 'origin/main';

function git(args: string[]): string {
  return execFileSync('git', args, { encoding: 'utf8' }).trim();
}

function lines(output: string): string[] {
  return output === '' ? [] : output.split('\n');
}

export function trackedFiles(): string[] {
  return lines(git(['ls-files']));
}

export function untrackedFiles(): string[] {
  return lines(git(['ls-files', '--others', '--exclude-standard']));
}

export function currentBranch(): string {
  return (
    process.env['GITHUB_HEAD_REF'] || git(['rev-parse', '--abbrev-ref', 'HEAD'])
  );
}

/** origin/main이 없으면(첫 클론 전 등) null */
export function mergeBase(): string | null {
  try {
    return git(['merge-base', BASE_REF, 'HEAD']);
  } catch {
    return null;
  }
}

/** merge-base 이후 바뀐 추적 파일(작업 트리 포함) + 새 파일 */
export function changedFiles(base: string): ChangedFile[] {
  const tracked = lines(
    git(['diff', '--name-status', '--no-renames', base]),
  ).map((line) => {
    const [status = '', path = ''] = line.split('\t');
    return { status, path };
  });
  const added = untrackedFiles().map((path) => ({ status: 'A', path }));
  return [...tracked, ...added];
}
