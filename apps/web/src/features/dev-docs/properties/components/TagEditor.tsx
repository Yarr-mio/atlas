import { Plus, X } from 'lucide-react';
import { type FocusEvent, type KeyboardEvent, useRef, useState } from 'react';
import { IconButton, Input } from '@/ui';

const ENTER = 'Enter';
const ESCAPE = 'Escape';
const TAG_LABEL = '태그 추가';

function TagChip({ tag, onRemove }: { tag: string; onRemove: () => void }) {
  return (
    <span className="inline-flex h-6 items-center rounded-control bg-surface-muted pl-2 text-body-sm text-text">
      {tag}
      <IconButton
        label={`태그 ${tag} 빼기`}
        icon={<X aria-hidden />}
        variant="ghost"
        size="sm"
        onClick={onRemove}
      />
    </span>
  );
}

/**
 * 태그 입력 칸. Enter · 포커스 잃음은 친 글을 태그로 더하고, Esc는 버린다.
 * 더할 수 없으면(onAdd가 이유를 줌) 친 글을 둔 채 이유를 보인다
 */
function TagInput({
  onAdd,
  onClose,
}: {
  onAdd: (text: string) => string | null;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const cancelled = useRef(false);
  const add = (text: string) => {
    const found = onAdd(text);
    setProblem(found);
    return found === null;
  };
  const blur = (event: FocusEvent<HTMLInputElement>) => {
    if (cancelled.current || add(event.currentTarget.value)) {
      onClose();
    }
  };
  const keyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === ESCAPE) {
      cancelled.current = true;
      onClose();
      return;
    }
    if (event.key !== ENTER || event.nativeEvent.isComposing) {
      return;
    }
    event.preventDefault();
    if (add(event.currentTarget.value)) {
      setDraft('');
    }
  };
  return (
    <Input
      autoFocus
      aria-label={TAG_LABEL}
      placeholder={TAG_LABEL}
      value={draft}
      error={problem ?? undefined}
      className={problem ? 'w-full' : 'w-28'}
      onChange={(event) => {
        setDraft(event.currentTarget.value);
        setProblem(null);
      }}
      onKeyDown={keyDown}
      onBlur={blur}
    />
  );
}

/** 태그 칩 + `＋`(누르면 그 자리에 입력 칸) */
export function TagEditor({
  tags,
  onAdd,
  onRemove,
}: {
  tags: readonly string[];
  onAdd: (text: string) => string | null;
  onRemove: (tag: string) => void;
}) {
  const [adding, setAdding] = useState(false);
  return (
    <div className="flex flex-wrap items-center gap-1">
      {tags.map((tag) => (
        <TagChip key={tag} tag={tag} onRemove={() => onRemove(tag)} />
      ))}
      {adding ? (
        <TagInput onAdd={onAdd} onClose={() => setAdding(false)} />
      ) : (
        <IconButton
          label={TAG_LABEL}
          icon={<Plus aria-hidden />}
          variant="ghost"
          size="sm"
          onClick={() => setAdding(true)}
        />
      )}
    </div>
  );
}
