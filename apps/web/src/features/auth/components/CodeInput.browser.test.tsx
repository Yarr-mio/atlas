import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { CodeInput } from '@/features/auth/components/CodeInput';

function Controlled() {
  const [value, setValue] = useState('');
  return (
    <>
      <CodeInput value={value} onChange={setValue} />
      <output>{value}</output>
    </>
  );
}

describe('CodeInput (A02 인증번호 6칸)', () => {
  it('한 자리씩 치면 다음 칸으로, 빈 칸에서 지우면 앞 칸으로 간다', async () => {
    const screen = await render(<Controlled />);
    await screen.getByLabelText('인증번호 1번째 자리').click();
    await userEvent.keyboard('9379{Backspace}945');
    await expect
      .element(screen.getByRole('status'))
      .toHaveTextContent('937945');
    await expect
      .element(screen.getByLabelText('인증번호 6번째 자리'))
      .toHaveFocus();
  });

  it('빈 칸을 건너뛰어 누르면 첫 빈 칸에서 입력한다', async () => {
    const screen = await render(<Controlled />);
    await screen.getByLabelText('인증번호 4번째 자리').click();
    await userEvent.keyboard('12');
    await expect.element(screen.getByRole('status')).toHaveTextContent('12');
    await expect
      .element(screen.getByLabelText('인증번호 3번째 자리'))
      .toHaveFocus();
  });
});
