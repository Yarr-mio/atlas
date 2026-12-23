import { QuickAnswers } from '@/features/inbox/components/QuickAnswers';
import { ScheduleImpactForm } from '@/features/inbox/components/ScheduleImpactForm';
import type { NoteDrafts } from '@/features/inbox/hooks/use-note-drafts';
import { useRespondChangeNotice } from '@/features/inbox/hooks/use-respond-change-notice';
import type { PlanChangeItem } from '@/features/inbox/lib/plan-change';
import { Button } from '@/ui';

const IMPACT = '일정 영향 있음';
const NOTE_PREFIX = '메모 · ';

/**
 * 기획 변경 응답(CD-23): `확인함` · `반영함` · `일정 영향 있음`(메모 필수). 무엇을 눌러도 확인까지 함께 보낸다.
 * 메모를 쓰는 동안에는 쓰던 글을 잃지 않게 다른 답을 끈다. 이미 답한 것은 배지로 보이고, 해결됨 탭에서 나머지를 더 답할 수 있다
 */
export function PlanChangeResponse({
  ws,
  item,
  drafts,
}: {
  ws: string;
  item: PlanChangeItem;
  drafts: NoteDrafts;
}) {
  const { busy, message, respond } = useRespondChangeNotice(ws, item, (sent) =>
    drafts.discardSent(item.id, sent.scheduleImpactNote),
  );
  const { scheduleImpactNote } = item.target.response;
  const { text, open: writing } = drafts.draftOf(item.id) ?? {
    text: scheduleImpactNote ?? '',
    open: false,
  };
  const discard = () => drafts.discard(item.id);
  return (
    <div className="flex flex-col gap-2 pt-1">
      {scheduleImpactNote !== null && !writing && (
        <p className="text-caption whitespace-pre-wrap text-text-secondary">
          {`${NOTE_PREFIX}${scheduleImpactNote}`}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-1.5">
        <QuickAnswers
          response={item.target.response}
          disabled={busy || writing}
          onAcknowledge={() => respond({})}
          onApply={() => respond({ applied: true })}
        />
        <Button
          variant="ghost"
          size="sm"
          aria-expanded={writing}
          disabled={busy}
          onClick={() => drafts.keep(item.id, { text, open: !writing })}
        >
          {IMPACT}
        </Button>
      </div>
      {writing && (
        <ScheduleImpactForm
          note={text}
          busy={busy}
          onChange={(note) => drafts.keep(item.id, { text: note, open: true })}
          onSubmit={(note) => respond({ scheduleImpactNote: note })}
          onCancel={discard}
        />
      )}
      {message && (
        <p role="alert" className="text-caption text-text-danger">
          {message}
        </p>
      )}
    </div>
  );
}
