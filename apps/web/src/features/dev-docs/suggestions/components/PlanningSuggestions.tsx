import type { PlanningSuggestionState } from '@/features/dev-docs/suggestions/hooks/use-planning-suggestions';
import {
  reasonLabel,
  suggestionKey,
  suggestionName,
} from '@/features/dev-docs/suggestions/lib/suggestion';
import { Checkbox } from '@/ui/Choice';

/** D03 "기획 연결 제안 (선택)": 후보마다 체크 상자와 근거 태그. 후보가 없으면 절을 숨긴다 */
export function PlanningSuggestions({
  items,
  isPicked,
  pick,
}: PlanningSuggestionState) {
  if (items.length === 0) {
    return null;
  }
  return (
    <section aria-label="기획 연결 제안" className="flex flex-col gap-1">
      <h3 className="text-body-sm font-medium text-text">
        기획 연결 제안 <span className="text-text-tertiary">(선택)</span>
      </h3>
      <ul className="-mx-2 flex flex-col">
        {items.map((suggestion) => (
          <li key={suggestionKey(suggestion)}>
            <Checkbox
              checked={isPicked(suggestion)}
              onChange={(event) =>
                pick(suggestion, event.currentTarget.checked)
              }
            >
              <span className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 py-1">
                <span className="min-w-0 break-words">
                  {suggestionName(suggestion.target)}
                </span>
                {suggestion.reasons.map((reason) => (
                  <span
                    key={reason.kind}
                    className="rounded-sm bg-surface-muted px-2 py-0.5 text-caption text-text-secondary"
                  >
                    {reasonLabel(reason)}
                  </span>
                ))}
              </span>
            </Checkbox>
          </li>
        ))}
      </ul>
      <p className="text-caption text-text-tertiary">
        건너뛰어도 문서가 만들어집니다. 나중에 오른쪽 패널 "연결"에서 더할 수
        있습니다.
      </p>
    </section>
  );
}
