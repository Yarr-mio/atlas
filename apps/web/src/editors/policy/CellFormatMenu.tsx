import type { CellFormatChoice } from '@/editors/policy/cell-format-options';
import { cx } from '@/ui';

export interface CellFormatMenuProps {
  choices: readonly CellFormatChoice[];
  active: number;
  onChoose: (choice: CellFormatChoice) => void;
}

/** 셀 안 `/` "셀 서식" 메뉴. 방향키 · Enter는 입력칸이 처리하고 여기서는 그리기 · 누르기만 */
export function CellFormatMenu({
  choices,
  active,
  onChoose,
}: CellFormatMenuProps) {
  return (
    <div
      role="listbox"
      aria-label="셀 서식"
      className="absolute top-full left-0 z-10 mt-1 max-h-64 w-44 overflow-y-auto rounded-control border border-border-subtle bg-surface p-1 text-text shadow-popover"
    >
      {choices.length === 0 ? (
        <p className="px-2 py-1.5 text-body-sm text-text-tertiary">
          일치하는 서식이 없습니다
        </p>
      ) : (
        choices.map((choice, index) => (
          <button
            key={choice.option}
            type="button"
            role="option"
            aria-selected={index === active}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => onChoose(choice)}
            className={cx(
              'flex h-8 w-full items-center rounded-sm px-2 text-left text-body-sm hover:bg-surface-hover',
              index === active && 'bg-surface-hover',
            )}
          >
            {choice.label}
          </button>
        ))
      )}
    </div>
  );
}
