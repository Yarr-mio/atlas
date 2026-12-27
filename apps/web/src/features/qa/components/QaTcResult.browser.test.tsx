import { HocuspocusProvider } from '@hocuspocus/provider';
import {
  defaultQaTcContent,
  projectQaTc,
  qaTcDocFromContent,
} from '@polaris/doc-model';
import { qaTcCollabName } from '@polaris/schema';
import { StrictMode } from 'react';
import { describe, expect, inject, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { QaTcEditor } from '@/features/qa/components/QaTcEditor';
import { QA_TC_RESULT_MENU_TITLE } from '@/features/qa/components/QaTcResultMenu';

function seed(qaCaseId: string) {
  const doc = qaTcDocFromContent(defaultQaTcContent());
  const provider = new HocuspocusProvider({
    url: inject('collabUrl'),
    name: qaTcCollabName(qaCaseId),
    document: doc,
  });
  return { doc, provider };
}

async function renderEditors(qaCaseId: string, readOnly = false, two = false) {
  return render(
    <StrictMode>
      <div data-testid="client-a">
        <QaTcEditor
          qaCaseId={qaCaseId}
          readOnly={readOnly}
          collabUrl={inject('collabUrl')}
        />
      </div>
      {two && (
        <div data-testid="client-b">
          <QaTcEditor
            qaCaseId={qaCaseId}
            readOnly={false}
            collabUrl={inject('collabUrl')}
          />
        </div>
      )}
    </StrictMode>,
  );
}

describe('TC 결과 라벨과 접속 색', () => {
  it('편집 칸의 결과 값은 점과 배경색이 있는 라벨로 보이고 상태 메뉴에서 고른다', async () => {
    const id = crypto.randomUUID();
    const server = seed(id);
    const screen = await renderEditors(id);
    const select = screen.getByRole('combobox', { name: '1행 상태' });
    await expect.element(select).toBeVisible();
    expect(getComputedStyle(select.element()).borderTopColor).toBe(
      'rgba(0, 0, 0, 0)',
    );
    expect(select.element().querySelector('svg')).not.toBeNull();
    const badge = () =>
      select
        .element()
        .parentElement!.parentElement!.querySelector(
          'span[aria-hidden] > span:has([data-testid="badge-dot"])',
        )!;
    const choices = [
      ['성공', 'pass', 'bg-status-success-bg'],
      ['실패', 'fail', 'bg-status-danger-bg'],
      ['진행 중', 'in_progress', 'bg-status-info-bg'],
    ] as const;
    await expect.poll(() => badge().textContent).toBe('할 일');
    expect(badge().className).toContain('bg-status-neutral-bg');
    expect(badge().querySelector('[data-testid="badge-dot"]')).not.toBeNull();
    for (const [label, stored, tone] of choices) {
      await select.click();
      await screen.getByRole('checkbox', { name: label }).click();
      await expect
        .poll(() => projectQaTc(server.doc).sheets[0]!.rows[0]!.result)
        .toBe(stored);
      await expect.poll(() => badge().textContent).toBe(label);
      expect(badge().className).toContain(tone);
      expect(badge().querySelector('[data-testid="badge-dot"]')).not.toBeNull();
      const chevron = select.element().querySelector('svg')!;
      expect(badge().getBoundingClientRect().right).toBeLessThanOrEqual(
        chevron.getBoundingClientRect().left,
      );
    }
    const headers = [...document.querySelectorAll('thead th')].map((header) =>
      header.textContent?.trim(),
    );
    expect(headers).toContain('상태');
    expect(headers).not.toContain('결과');
    await select.click();
    const option = screen.getByRole('checkbox', { name: '실패' });
    await expect.element(option).toBeVisible();
    expect(
      [...document.querySelectorAll('legend')].filter(
        (legend) =>
          legend.textContent === QA_TC_RESULT_MENU_TITLE &&
          legend.checkVisibility(),
      ),
    ).toHaveLength(1);
    expect(getComputedStyle(select.element()).borderTopColor).toBe(
      'rgba(0, 0, 0, 0)',
    );
    const labels = screen
      .getByRole('checkbox')
      .all()
      .map((item) => item.element().closest('label')!.textContent);
    expect(labels).toEqual(['할 일', '진행 중', '성공', '실패']);
    expect(
      screen
        .getByRole('checkbox')
        .all()
        .filter((item) => (item.element() as HTMLInputElement).checked),
    ).toHaveLength(1);
    await userEvent.keyboard('{Escape}');
    await expect
      .poll(() =>
        screen
          .getByRole('checkbox', { name: '실패', includeHidden: true })
          .all()
          .some((item) => item.element().checkVisibility()),
      )
      .toBe(false);
    await expect.element(select).toHaveAttribute('aria-expanded', 'false');
    server.provider.destroy();
  });

  it('읽기 전용 결과 값은 배경색이 있는 할 일 라벨로 보인다', async () => {
    const id = crypto.randomUUID();
    const server = seed(id);
    const screen = await renderEditors(id, true);
    const label = screen.getByText('할 일').first();
    await expect.element(label).toBeVisible();
    expect(label.element().className).toContain('bg-status-neutral-bg');
    expect(
      screen.getByRole('combobox', { name: '1행 상태' }).query(),
    ).toBeNull();
    server.provider.destroy();
  });

  it('결과 칸의 작성 위치 테두리는 다른 접속자의 접속 색을 따른다', async () => {
    const id = crypto.randomUUID();
    const server = seed(id);
    const screen = await renderEditors(id, false, true);
    const other = screen
      .getByTestId('client-b')
      .getByRole('combobox', { name: '1행 상태' });
    await expect.element(other).toBeVisible();
    await other.click();
    const viewer = screen.getByTestId('client-a');
    const avatar = viewer.getByLabelText('함께 보는 팀원 1');
    await expect.element(avatar).toBeVisible();
    const marks = viewer.getByRole('table').getByText(/팀원/);
    await expect.element(marks.first()).toBeVisible();
    const avatarColor = getComputedStyle(
      avatar.element().querySelector('[role="img"]')!,
    ).getPropertyValue('--tw-ring-color');
    for (const mark of marks.all()) {
      expect(
        getComputedStyle(mark.element()).getPropertyValue('--tw-ring-color'),
      ).toBe(avatarColor);
    }
    const resultCell = viewer
      .getByRole('combobox', { name: '1행 상태' })
      .element()
      .closest('[data-tc-row]')!
      .querySelector('.ring-inset');
    expect(resultCell).not.toBeNull();
    expect(
      getComputedStyle(resultCell!).getPropertyValue('--tw-ring-color'),
    ).toBe(avatarColor);
    await userEvent.keyboard('{Escape}');
    server.provider.destroy();
  });
});
