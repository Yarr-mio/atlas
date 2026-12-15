import { useScreensView } from '@/features/planning-document/hooks/use-screens-view';
import {
  SCREENS_VIEW_LABEL,
  SCREENS_VIEWS,
} from '@/features/planning-document/lib/screens-view';
import { cx } from '@/ui';

/** 문서 머리 아래 밑줄 탭 `스토리보드 | 디자인 캔버스`(C-3). 고르면 주소 `?view=`가 바뀐다 */
export function ScreensViewTabs() {
  const { view, choose } = useScreensView();
  return (
    <div role="tablist" aria-label="화면 설계 보기" className="flex gap-6">
      {SCREENS_VIEWS.map((tab) => {
        const selected = tab === view;
        return (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => choose(tab)}
            className={cx(
              '-mb-px border-b-2 px-3 pb-2.5 text-body font-medium outline-none focus-visible:text-text-accent',
              selected
                ? 'border-border-accent text-text-accent'
                : 'border-transparent text-text-secondary hover:text-text',
            )}
          >
            {SCREENS_VIEW_LABEL[tab]}
          </button>
        );
      })}
    </div>
  );
}
