import { useId, type ReactNode } from 'react';

const GROUP_TITLE = 'text-caption font-medium text-text-secondary';

interface PickerOptionProps {
  label: string;
  checked: boolean;
  onToggle: () => void;
}

/** 고를 수 있는 항목 하나: 체크하면 화면에 달고, 풀면 뗀다 */
export function PickerOption({ label, checked, onToggle }: PickerOptionProps) {
  return (
    <li>
      <label className="flex cursor-pointer items-center gap-2 rounded-control px-2 py-1.5 text-body-sm text-text hover:bg-surface-hover">
        <input
          type="checkbox"
          className="accent-accent"
          checked={checked}
          onChange={onToggle}
        />
        {label}
      </label>
    </li>
  );
}

/** 다른 길(요소 · 흐름 · 다른 문서)로 이미 이어진 항목 묶음. 체크 없이 보이기만 한다(SB-6) */
export function LinkedElsewhere({
  title,
  labels,
}: {
  title: string;
  labels: readonly { readonly id: string; readonly label: string }[];
}) {
  if (labels.length === 0) {
    return null;
  }
  return (
    <div className="flex flex-col gap-1">
      <p className={GROUP_TITLE}>{title}</p>
      <ul aria-label={title} className="flex flex-col">
        {labels.map(({ id, label }) => (
          <li key={id} className="px-2 py-1 text-body-sm text-text-secondary">
            {label}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** `＋ 기능 연결` 안 절 하나(PRD 요구사항 · 기능 명세) */
export function PickerSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-1">
      <p id={titleId} className={GROUP_TITLE}>
        {title}
      </p>
      {children}
    </section>
  );
}
