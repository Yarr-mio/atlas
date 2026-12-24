import { useRef } from 'react';
import type { SecretWarningState } from '@/editors/secret-warning/hooks/use-secret-warning';
import { Toast } from '@/ui';

const REVEAL = '보기';

export type SecretWarningProps = Pick<
  SecretWarningState,
  'secrets' | 'dismiss'
>;

/** 비밀을 넣은 사람의 화면에만 뜨는 경고(AC-CM-07). 입력을 막지 않는다. 여러 곳이면 `보기`가 차례로 옮겨 간다 */
export function SecretWarning({ secrets, dismiss }: SecretWarningProps) {
  const turn = useRef(0);
  if (secrets.length === 0) {
    return null;
  }
  const revealNext = () => {
    secrets[turn.current % secrets.length]?.reveal();
    turn.current += 1;
  };
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-20 z-20 flex justify-center px-6">
      <Toast
        tone="danger"
        className="pointer-events-auto"
        action={{ label: REVEAL, onAction: revealNext }}
        onDismiss={dismiss}
      >
        비밀 값으로 보이는 글이 {secrets.length}곳 있습니다. 팀원과 AI 도구가 볼
        수 있고, 지워도 변경 이력에는 남습니다.
      </Toast>
    </div>
  );
}
