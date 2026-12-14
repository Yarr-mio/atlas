import type { CellFormatOption } from '@polaris/doc-model';
import type { ChangeEvent, KeyboardEvent } from 'react';
import { CellFormatMenu } from '@/editors/policy/CellFormatMenu';
import { CELL_PLACEHOLDER } from '@/editors/policy/policy-config';
import { useSlashMenu } from '@/editors/policy/use-slash-menu';

const ENTER = 'Enter';
const ESCAPE = 'Escape';

export interface CellEditorProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  onFormat: (option: CellFormatOption) => void;
  onDone: () => void;
}

/** 셀 바로 편집(POL-21). 쓰는 즉시 문서에 반영하고, Enter · Esc · 다른 곳 누르기로 끝낸다 */
export function CellEditor({
  label,
  value,
  onChange,
  onFormat,
  onDone,
}: CellEditorProps) {
  const menu = useSlashMenu({ value, onChange, onFormat });

  const handleChange = (event: ChangeEvent<HTMLTextAreaElement>) => {
    const { value: next, selectionStart } = event.currentTarget;
    onChange(next);
    menu.track(next, selectionStart);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.nativeEvent.isComposing || menu.handleKey(event)) {
      return;
    }
    if (event.key === ESCAPE || (event.key === ENTER && !event.shiftKey)) {
      event.preventDefault();
      event.stopPropagation();
      onDone();
    }
  };

  return (
    <div className="relative">
      <textarea
        aria-label={label}
        autoFocus
        rows={1}
        value={value}
        placeholder={CELL_PLACEHOLDER}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        onBlur={onDone}
        className="nodrag nopan nowheel block w-full resize-none bg-transparent [field-sizing:content] outline-none placeholder:text-text-placeholder"
      />
      {menu.open && (
        <CellFormatMenu
          choices={menu.choices}
          active={menu.active}
          onChoose={menu.choose}
        />
      )}
    </div>
  );
}
