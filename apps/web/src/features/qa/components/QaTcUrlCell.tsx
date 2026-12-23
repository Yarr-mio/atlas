import { QA_TC_CELL_MAX } from '@polaris/schema';
import { Link } from 'lucide-react';
import { useState } from 'react';
import { QaTcCellInput } from '@/features/qa/components/QaTcCellInput';
import type { QaTcGridContext } from '@/features/qa/components/QaTcGridParts';
import type { QaTcLocation } from '@/features/qa/hooks/use-qa-tc-selection';
import type { QaTcPoint } from '@/features/qa/lib/qa-tc-selection-range';
import { qaTcUrlHref } from '@/features/qa/lib/qa-tc-url';
import { QA_TC_EMPTY_PANEL } from '@/features/qa/lib/qa-tc-view';

export function QaTcUrlCell({
  value,
  label,
  readOnly,
  location,
  ctx,
  point,
  panel,
  onEscape,
  write,
}: {
  value: string;
  label: string;
  readOnly: boolean;
  location: QaTcLocation;
  ctx?: QaTcGridContext;
  point?: QaTcPoint;
  panel?: boolean;
  onEscape?: () => void;
  write: (value: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const href = qaTcUrlHref(value);
  const showLink = href !== null && !editing;
  return (
    <div
      className={
        panel
          ? 'flex min-h-7 w-full min-w-0 items-center gap-1'
          : 'flex min-h-7 w-44 max-w-44 min-w-0 items-center gap-1 px-2 py-1'
      }
    >
      <button
        type="button"
        aria-label={`${label} 입력`}
        className="shrink-0 text-icon"
        disabled={readOnly}
        onClick={() => setEditing(true)}
      >
        <Link aria-hidden className="size-3.5" />
      </button>
      {showLink ? (
        <UrlLink href={href} value={value} />
      ) : (
        <UrlInput
          value={value}
          label={label}
          readOnly={readOnly}
          location={location}
          ctx={ctx}
          point={point}
          panel={panel}
          onEscape={onEscape}
          write={write}
          onDone={() => setEditing(false)}
        />
      )}
    </div>
  );
}

function UrlLink({ href, value }: { href: string; value: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="min-w-0 flex-1 truncate text-body-sm text-accent underline"
      onClick={(event) => event.stopPropagation()}
    >
      {value.trim()}
    </a>
  );
}

function UrlInput({
  value,
  label,
  readOnly,
  location,
  ctx,
  point,
  panel,
  onEscape,
  write,
  onDone,
}: {
  value: string;
  label: string;
  readOnly: boolean;
  location: QaTcLocation;
  ctx?: QaTcGridContext;
  point?: QaTcPoint;
  panel?: boolean;
  onEscape?: () => void;
  write: (value: string) => void;
  onDone: () => void;
}) {
  return (
    <div className="min-w-0 flex-1 [&_textarea]:break-all" onBlur={onDone}>
      <QaTcCellInput
        panel={panel}
        label={label}
        value={value}
        maxLength={QA_TC_CELL_MAX}
        multiline
        placeholder={panel ? QA_TC_EMPTY_PANEL : 'https://'}
        readOnly={readOnly}
        location={location}
        peers={ctx?.peers ?? []}
        onLocate={ctx?.onLocate ?? (() => undefined)}
        onWrite={write}
        onEscape={onEscape}
        point={point}
        autoFocus={value.trim() !== ''}
      />
    </div>
  );
}
