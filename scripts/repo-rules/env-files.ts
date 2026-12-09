import type { Violation } from './types.ts';

const ALLOWED_ENV_FILE = '.env.example';

function isEnvFile(path: string): boolean {
  const name = path.split('/').pop() ?? '';
  return name.startsWith('.env') && name !== ALLOWED_ENV_FILE;
}

export function checkEnvFiles(trackedFiles: string[]): Violation[] {
  const files = trackedFiles.filter(isEnvFile);
  if (files.length === 0) {
    return [];
  }
  return [
    {
      rule: 'env-files',
      message: `.env 파일은 커밋하지 않는다(S-3). git rm --cached로 추적을 끊고, 키 목록만 ${ALLOWED_ENV_FILE}에 둬라. 값이 이미 push됐으면 그 비밀 값을 교체하라.`,
      files,
    },
  ];
}
