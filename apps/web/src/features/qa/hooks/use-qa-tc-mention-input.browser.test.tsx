import { useLayoutEffect } from 'react';
import { expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-react';
import { useQaTcMentionInput } from '@/features/qa/hooks/use-qa-tc-mention-input';

const MAX_LENGTH = 100;

interface ProbeProps {
  remote: string;
  onWrite: (value: string) => void;
}

/** 새 문서 값이 화면에 반영된 바로 그 순간 포커스가 빠지는 입력칸 */
function BlurOnRemoteChange({ remote, onWrite }: ProbeProps) {
  const { blur } = useQaTcMentionInput({
    remote,
    onWrite,
    maxLength: MAX_LENGTH,
    enabled: false,
  });
  useLayoutEffect(() => {
    blur();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 값이 바뀐 순간에만 포커스를 뺀다
  }, [remote]);
  return null;
}

it('실행 취소로 값이 바뀐 순간 포커스가 빠져도 앞 값을 문서에 다시 쓰지 않는다', async () => {
  const onWrite = vi.fn<ProbeProps['onWrite']>();
  const screen = await render(
    <BlurOnRemoteChange remote="TC3" onWrite={onWrite} />,
  );
  await screen.rerender(<BlurOnRemoteChange remote="" onWrite={onWrite} />);
  expect(onWrite).not.toHaveBeenCalled();
});
