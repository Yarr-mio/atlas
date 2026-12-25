import { QA_INCIDENT_PLACEHOLDER, type QaIncidentNode } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import {
  clickEnd,
  clickUnder,
  flat,
  openIncident,
  seededIncident,
  textIn,
} from '@/editors/incident/testing/incident-page';

const SUMMARY_HINT = '언제, 무엇이, 얼마나 멈췄는지와 핵심 원인';
const NARROW = '240px';

describe('장애 리포트 템플릿 안내', () => {
  const hintOf = (element: Element) =>
    [...element.querySelectorAll('[data-placeholder]')].map((node) =>
      node.getAttribute('data-placeholder'),
    );

  it('소제목 아래 안내는 쓰면 사라지고 지우면 다시 보인다', async () => {
    const opened = await openIncident();
    const element = () => opened.editor('summary').element();
    await expect.poll(() => hintOf(element())).toContain(SUMMARY_HINT);
    await clickUnder(opened.editor('summary'), '한 줄 요약');
    await userEvent.keyboard('중단');
    await expect.poll(() => hintOf(element())).not.toContain(SUMMARY_HINT);
    await userEvent.keyboard('{Backspace}{Backspace}');
    await expect.poll(() => hintOf(element())).toContain(SUMMARY_HINT);
  });

  it.each(['report', 'retrospective'] as const)(
    '%s를 고쳐도 다른 문단의 안내 속성이 저장본에 남는다',
    async (type) => {
      const hintsIn = (nodes: readonly QaIncidentNode[]) =>
        flat(nodes).flatMap((node) =>
          'content' in node && node.attrs?.[QA_INCIDENT_PLACEHOLDER]
            ? [node.attrs[QA_INCIDENT_PLACEHOLDER]]
            : [],
        );
      const opened = await openIncident(seededIncident(type), type);
      const before = hintsIn(opened.body('timeline'));
      expect(before).not.toEqual([]);
      await clickEnd(opened.editor('timeline').getByText('시각'));
      await userEvent.keyboard(' (KST)');
      await expect
        .poll(() => textIn(opened.body('timeline')))
        .toContain('시각 (KST)');
      expect(hintsIn(opened.body('timeline'))).toEqual(before);
    },
  );

  it('표 칸의 긴 안내는 칸 안에서 줄이 바뀌고, 표 도구는 편집할 때만 보인다', async () => {
    const opened = await openIncident();
    const editor = opened.editor('timeline');
    // 글꼴과 화면 폭이 달라도 긴 안내가 한 줄에 들어가지 않는 폭
    editor.element().parentElement?.style.setProperty('width', NARROW);
    const heights = () =>
      [...editor.element().querySelectorAll('.block-empty')].map(
        (node) => node.getBoundingClientRect().height,
      );
    await expect
      .poll(() => Math.max(...heights()) > Math.min(...heights()))
      .toBe(true);
    const tools = opened.screen.getByRole('toolbar', { name: '표 편집' });
    await expect.element(tools).not.toBeInTheDocument();
    await editor.getByText('시각').click();
    await expect.element(tools).toBeVisible();
  });
});
