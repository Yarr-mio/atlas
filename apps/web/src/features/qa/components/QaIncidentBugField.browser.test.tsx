import { QaIncidentType } from '@polaris/schema';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  BUG,
  openIncidentEditors,
} from '@/features/qa/testing/incident-editors';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('장애 리포트의 관련 버그 리포트', () => {
  it.each(QaIncidentType.options)(
    '%s에 번호로 찾아 연결하고 상대 화면에서 뺀다',
    async (type) => {
      const { region, content } = await openIncidentEditors(type);
      await region('A')
        .getByRole('button', { name: '버그 리포트 연결' })
        .click();
      const search = region('A').getByRole('textbox', {
        name: '버그 리포트 검색',
      });
      await search.fill('BUG-9');
      await expect
        .element(region('A').getByText('찾는 버그 리포트가 없습니다'))
        .toBeVisible();
      await search.fill('bug-1');
      await region('A')
        .getByRole('button', { name: 'BUG-1 동의 풀림' })
        .click();
      await expect
        .poll(() => content().bugs)
        .toEqual([{ bugId: BUG.id, seq: 1, title: '동의 풀림' }]);
      const link = region('B').getByRole('link', { name: 'BUG-1 동의 풀림' });
      await expect
        .element(link)
        .toHaveAttribute('href', '/w/acme/p/ATLAS/qa/bugs/BUG-1');
      await region('B')
        .getByRole('button', { name: 'BUG-1 동의 풀림 빼기' })
        .click();
      await expect.poll(() => content().bugs).toEqual([]);
    },
  );
});
