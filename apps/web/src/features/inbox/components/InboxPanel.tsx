import { InboxTab } from '@polaris/schema';
import { useState } from 'react';
import { InboxItemRow } from '@/features/inbox/components/InboxItemRow';
import { PlanChangeRow } from '@/features/inbox/components/PlanChangeRow';
import {
  type InboxListState,
  useInboxList,
} from '@/features/inbox/hooks/use-inbox-list';
import { useNoteDrafts } from '@/features/inbox/hooks/use-note-drafts';
import { useOpenInboxItem } from '@/features/inbox/hooks/use-open-inbox-item';
import { inboxTabLabel } from '@/features/inbox/lib/inbox-display';
import { isPlanChange } from '@/features/inbox/lib/plan-change';
import { Button, cx } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';

const EMPTY_TEXT: Readonly<Record<InboxTab, string>> = {
  open: '처리할 요청이 없습니다.',
  resolved: '해결한 요청이 없습니다.',
};
const FAILED_TEXT = '요청을 불러오지 못했습니다.';

interface TabsProps {
  current: InboxTab;
  open: number;
  onChange: (tab: InboxTab) => void;
}

function InboxTabs({ current, open, onChange }: TabsProps) {
  return (
    <div
      role="tablist"
      aria-label="요청 상태"
      className="flex gap-4 border-b border-border-subtle px-4"
    >
      {InboxTab.options.map((tab) => (
        <button
          key={tab}
          type="button"
          role="tab"
          aria-selected={tab === current}
          onClick={() => onChange(tab)}
          className={cx(
            'border-b-2 px-3 pt-2 pb-1.5 text-body',
            tab === current
              ? 'border-border-accent font-medium text-text-accent'
              : 'border-transparent text-text-secondary hover:text-text',
            FOCUS_RING,
          )}
        >
          {inboxTabLabel(tab, open)}
        </button>
      ))}
    </div>
  );
}

/** 목록 끝: 이어 읽기에 실패한 안내와 `더 보기` */
function LoadMore({ list }: { list: InboxListState }) {
  return (
    <>
      {list.loadMoreFailed && (
        <p className="px-3 pt-2 text-center text-body-sm text-text-danger">
          {FAILED_TEXT}
        </p>
      )}
      {list.hasMore && (
        <Button
          variant="ghost"
          size="sm"
          className="mx-auto my-1 flex"
          disabled={list.loadingMore}
          onClick={list.loadMore}
        >
          더 보기
        </Button>
      )}
    </>
  );
}

export interface InboxPanelProps {
  ws: string;
  open: number;
  close: () => void;
}

/** C17 팝오버 안: 제목 · 탭(미해결 n · 해결됨) · 항목 목록 */
export function InboxPanel({ ws, open, close }: InboxPanelProps) {
  const [tab, setTab] = useState<InboxTab>(InboxTab.enum.open);
  const list = useInboxList(ws, tab);
  const drafts = useNoteDrafts();
  const onOpen = useOpenInboxItem(ws, close);
  const now = new Date();
  return (
    <div className="flex max-h-[min(40rem,80vh)] w-100 flex-col">
      <h2 className="px-3 pt-2.5 pb-1 text-body font-medium text-text">
        나에게 온 요청
      </h2>
      <InboxTabs current={tab} open={open} onChange={setTab} />
      <div role="tabpanel" className="min-h-0 flex-1 overflow-auto p-0.5">
        {list.failed ? (
          <p className="px-3 py-6 text-center text-body-sm text-text-danger">
            {FAILED_TEXT}
          </p>
        ) : !list.loading && list.items.length === 0 ? (
          <p className="px-3 py-6 text-center text-body-sm text-text-tertiary">
            {EMPTY_TEXT[tab]}
          </p>
        ) : (
          <ul className="flex flex-col gap-1">
            {list.items.map((item) =>
              isPlanChange(item) ? (
                <PlanChangeRow
                  key={item.id}
                  ws={ws}
                  item={item}
                  now={now}
                  drafts={drafts}
                  onOpen={onOpen}
                />
              ) : (
                <InboxItemRow
                  key={item.id}
                  item={item}
                  now={now}
                  onOpen={onOpen}
                />
              ),
            )}
          </ul>
        )}
        <LoadMore list={list} />
      </div>
    </div>
  );
}
