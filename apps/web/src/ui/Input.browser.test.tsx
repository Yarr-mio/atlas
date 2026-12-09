import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-react';
import { Input, TextArea } from '@/ui/Input';
import { tokenColor } from '@/ui/testing/token-color';

describe('Input', () => {
  it('라벨로 찾을 수 있고 입력한 값이 들어간다', async () => {
    const screen = await render(<Input label="이메일" />);
    const input = screen.getByLabelText('이메일');
    await input.fill('a@b.c');
    await expect.element(input).toHaveValue('a@b.c');
  });

  it('도움말을 설명으로 연결한다', async () => {
    const screen = await render(
      <Input label="이메일" help="초대 메일을 받을 주소" />,
    );
    await expect
      .element(screen.getByLabelText('이메일'))
      .toHaveAccessibleDescription('초대 메일을 받을 주소');
  });

  it('오류면 aria-invalid · 오류 문구 · danger 테두리다', async () => {
    const screen = await render(
      <Input label="이메일" help="도움말" error="형식이 맞지 않습니다" />,
    );
    const input = screen.getByLabelText('이메일');
    await expect.element(input).toHaveAttribute('aria-invalid', 'true');
    await expect
      .element(input)
      .toHaveAccessibleDescription('형식이 맞지 않습니다');
    const box = input.element().parentElement as HTMLElement;
    expect(getComputedStyle(box).borderColor).toBe(tokenColor('border-danger'));
  });

  it('포커스하면 focus 테두리다', async () => {
    const screen = await render(<Input label="이름" />);
    const input = screen.getByLabelText('이름');
    await input.click();
    const box = input.element().parentElement as HTMLElement;
    expect(getComputedStyle(box).borderColor).toBe(tokenColor('border-focus'));
  });

  it('크기별 높이는 md 36 · lg 44', async () => {
    const screen = await render(
      <>
        <Input label="중간" />
        <Input label="크게" size="lg" />
      </>,
    );
    const heights = ['중간', '크게'].map(
      (label) =>
        (
          screen.getByLabelText(label).element().parentElement as HTMLElement
        ).getBoundingClientRect().height,
    );
    expect(heights).toEqual([36, 44]);
  });

  it('비활성이면 입력할 수 없다', async () => {
    const screen = await render(<Input label="이름" disabled />);
    await expect.element(screen.getByLabelText('이름')).toBeDisabled();
  });

  it('앞 · 뒤 글자를 보인다', async () => {
    const screen = await render(
      <Input label="주소" prefix="atlas.app/" suffix=".kr" />,
    );
    await expect.element(screen.getByText('atlas.app/')).toBeVisible();
    await expect.element(screen.getByText('.kr')).toBeVisible();
  });
});

describe('TextArea', () => {
  it('여러 줄 입력칸은 최소 높이 96이다', async () => {
    const screen = await render(<TextArea label="설명" />);
    const textarea = screen.getByLabelText('설명');
    await textarea.fill('첫 줄\n둘째 줄');
    await expect.element(textarea).toHaveValue('첫 줄\n둘째 줄');
    const box = textarea.element().parentElement as HTMLElement;
    expect(box.getBoundingClientRect().height).toBeGreaterThanOrEqual(96);
  });
});
