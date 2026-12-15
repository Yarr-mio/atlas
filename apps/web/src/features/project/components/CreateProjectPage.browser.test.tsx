import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-react';
import { CreateProjectPage } from '@/features/project/components/CreateProjectPage';
import { stubApi } from '@/shared/testing/stub-api';

const CONFLICT = 409;
const TAKEN = '이 팀에서 이미 쓰는 키입니다.';
const KEY_RULE = '대문자로 시작하는 영문 대문자 · 숫자 2~10자';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('A05 프로젝트 만들기 키 칸', () => {
  it('이미 쓰는 키 오류는 키를 고치면 지우고 형식 안내로 바꾼다', async () => {
    stubApi(() => ({
      status: CONFLICT,
      body: { code: 'project.key_taken', detail: TAKEN },
    }));
    const screen = await render(
      <CreateProjectPage ws="polaris" onCreated={vi.fn()} />,
    );
    const key = screen.getByRole('textbox', { name: '키' });
    await screen.getByRole('textbox', { name: '이름' }).fill('아틀라스');
    await key.fill('ATLAS');
    await screen.getByRole('button', { name: '만들기' }).click();
    await expect.element(screen.getByText(TAKEN)).toBeVisible();

    await key.fill('1A');
    await expect.element(screen.getByText(TAKEN)).not.toBeInTheDocument();
    await expect.element(screen.getByText(KEY_RULE)).toBeVisible();

    await key.fill('ATLAS');
    await expect.element(screen.getByText(TAKEN)).toBeVisible();
  });
});
