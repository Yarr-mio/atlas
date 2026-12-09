import type { Violation } from './types.ts';

export const AGENTS_MAX_LINES = 100;

export function checkAgentsLength(content: string): Violation[] {
  const lines = content.trimEnd().split('\n').length;
  if (lines <= AGENTS_MAX_LINES) {
    return [];
  }
  return [
    {
      rule: 'agents-length',
      message: `AGENTS.md가 ${lines}줄이다(상한 ${AGENTS_MAX_LINES}줄, L-1). 에이전트가 매 작업 읽는 문서라 구조 · 경계 · 명령어만 남기고, 규칙은 린트 메시지로 옮겨라.`,
      files: ['AGENTS.md'],
    },
  ];
}
