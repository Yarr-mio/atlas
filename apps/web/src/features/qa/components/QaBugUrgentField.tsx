import { QA_BUG_URGENT_LABEL, QaBugKind } from '@polaris/schema';
import type { QaBugForm } from '@/features/qa/lib/bug-form';
import { Checkbox } from '@/ui/Choice';

/** 긴급 체크박스, 개선 제안은 제외 */
export function QaBugUrgentField({
  form,
  change,
}: {
  form: Pick<QaBugForm, 'kind' | 'urgent'>;
  change: (patch: Partial<QaBugForm>) => void;
}) {
  if (form.kind === QaBugKind.enum.improvement) {
    return null;
  }
  return (
    <Checkbox
      className="w-fit"
      checked={form.urgent}
      onChange={(event) => change({ urgent: event.currentTarget.checked })}
    >
      {QA_BUG_URGENT_LABEL}
    </Checkbox>
  );
}
