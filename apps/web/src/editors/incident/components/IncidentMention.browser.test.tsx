import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import {
  clickEnd,
  clickUnder,
  fieldsIn,
  MEMBERS,
  openIncident,
  seededIncident,
  textIn,
} from '@/editors/incident/testing/incident-page';

const PERSON = { kind: 'person', value: MEMBERS[1]?.userId, label: '민석' };

describe('장애 리포트 본문 멘션', () => {
  it('@로 팀원을 찾아 Enter로 넣고 이어서 쓴다', async () => {
    const { screen, editor, body } = await openIncident();
    await clickUnder(editor('summary'), '장애 증상');
    await userEvent.keyboard('확인 @민');
    const list = screen.getByRole('listbox', { name: '멘션할 팀원' });
    await expect
      .element(list.getByRole('option', { name: '민석' }))
      .toBeVisible();
    expect(list.getByRole('option').elements()).toHaveLength(1);
    await userEvent.keyboard('{Enter}부탁');
    await expect.poll(() => fieldsIn(body('summary'))).toEqual([PERSON]);
    expect(textIn(body('summary'))).toContain('확인  부탁');
    await expect.element(list).not.toBeInTheDocument();
  });

  it('표 칸과 소제목에서도 멘션하고, 메일 주소 글자에서는 열지 않는다', async () => {
    const { screen, editor, body } = await openIncident();
    const list = screen.getByRole('listbox', { name: '멘션할 팀원' });
    await editor('prevention').getByText('단기').click();
    await userEvent.keyboard('{Tab}{Tab}{Tab}@minseok{Enter}');
    await expect.poll(() => fieldsIn(body('prevention'))).toEqual([PERSON]);
    await clickEnd(editor('request').getByText('첨부 자료', { exact: true }));
    await userEvent.keyboard(' @민{Enter}');
    await expect.poll(() => fieldsIn(body('request'))).toEqual([PERSON]);
    await clickUnder(editor('action'), '근본 조치 / 검증');
    await userEvent.keyboard('dev@');
    await expect.element(list).not.toBeInTheDocument();
  });
});

describe('타임라인 시각 칸', () => {
  it.each(['report', 'retrospective'] as const)(
    '%s에서 숫자만 쳐도 HH:MM이 된다',
    async (type) => {
      const { editor, body } = await openIncident(seededIncident(type), type);
      await editor('timeline').getByText('시각', { exact: true }).click();
      const columns = '{Tab}'.repeat(3);
      await userEvent.keyboard(`${columns}14305`);
      await expect.poll(() => textIn(body('timeline'))).toContain('14:30');
      expect(textIn(body('timeline'))).not.toContain('14:305');
      await userEvent.keyboard('{Backspace}{Backspace}{Backspace}05');
      await expect.poll(() => textIn(body('timeline'))).toContain('14:05');
      await userEvent.keyboard('{Tab}1430');
      await expect.poll(() => textIn(body('timeline'))).toContain('1430');
    },
  );
});
