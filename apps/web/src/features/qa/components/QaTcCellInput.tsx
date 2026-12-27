import {
  lazy,
  Suspense,
  useId,
  useRef,
  useState,
  type ClipboardEvent,
  type CompositionEvent,
  type KeyboardEvent,
} from 'react';
import { useQaTcAutoHeight } from '@/features/qa/hooks/use-qa-tc-auto-height';
import {
  selectionClass,
  useQaTcCellKeys,
} from '@/features/qa/hooks/qa-tc-grid-context';
import { useQaTcMentionContext } from '@/features/qa/hooks/qa-tc-mention-context';
import { useQaTcMentionInput } from '@/features/qa/hooks/use-qa-tc-mention-input';
import type { QaTcPoint } from '@/features/qa/lib/qa-tc-selection-range';
import {
  peersAt,
  type QaTcLocation,
  type QaTcPeerSelection,
} from '@/features/qa/hooks/use-qa-tc-selection';
import { QaTcMentionTags } from '@/features/qa/components/QaTcMentionTags';
import { CellFrame } from '@/features/qa/components/QaTcCellFrame';
import {
  copyMentionSelection,
  pastedMentionValue,
  selectionOf,
} from '@/features/qa/lib/qa-tc-mention-input-clipboard';
import { cx, Input, TextArea } from '@/ui';

const MentionList = lazy(async () => ({
  default: (await import('@/features/qa/components/QaTcMentionList'))
    .QaTcMentionList,
}));

const ESCAPE_KEY = 'Escape';

const CELL_FIELD =
  '[&>div]:min-h-0 [&>div]:rounded-none [&>div]:border [&>div]:border-transparent [&>div]:bg-transparent [&>div]:px-2 [&>div]:py-1 [&_textarea]:text-body-sm [&_input]:text-body-sm';

const FIELD_FOCUS =
  '[&>div]:focus-within:border-border-focus [&>div]:focus-within:shadow-focus';

const CELL_FOCUS =
  '[&>div]:focus-within:border-transparent [&>div]:focus-within:shadow-none';

const PANEL_FIELD =
  '[&>div]:min-h-6 [&>div]:rounded-none [&>div]:border-transparent [&>div]:bg-transparent [&>div]:px-0 [&>div]:py-0 [&>div]:shadow-none [&>div]:focus-within:border-transparent [&>div]:focus-within:shadow-focus [&_textarea]:min-h-6 [&_textarea]:text-body [&_input]:text-body [&_textarea]:field-sizing-content [&_textarea]:overflow-hidden [&_textarea]:whitespace-pre-wrap';

type Field = HTMLInputElement | HTMLTextAreaElement;

export interface QaTcCellInputProps {
  label: string;
  value: string;
  maxLength: number;
  readOnly: boolean;
  multiline?: boolean;
  placeholder?: string;
  autoFocus?: boolean;
  location: QaTcLocation;
  peers: readonly QaTcPeerSelection[];
  onWrite: (value: string) => void;
  onLocate: (location: QaTcLocation | null) => void;
  onEscape?: () => void;
  point?: QaTcPoint;
  /** 일반 열과 비고의 담당자 태그 */
  mention?: boolean;
  /** 패널 입력, 포커스일 때만 편집 표시 */
  panel?: boolean;
}

function placeCaret(field: Field, caret: number | undefined) {
  if (caret === undefined) {
    return;
  }
  requestAnimationFrame(() => field.setSelectionRange(caret, caret));
}

function mentionClipboard(context: {
  props: QaTcCellInputProps;
  input: ReturnType<typeof useQaTcMentionInput>;
  members: ReturnType<typeof useQaTcMentionContext>['members'];
  mention: boolean;
  editing: boolean;
}) {
  const { props, input, members, mention } = context;
  const onCopy = (event: ClipboardEvent<Field>) => {
    if (mention && context.editing) {
      copyMentionSelection(event, event.currentTarget, input, members);
    }
  };
  return {
    onCopy,
    onCut: (event: ClipboardEvent<Field>) => {
      if (!context.editing) {
        return;
      }
      onCopy(event);
      const range = selectionOf(event.currentTarget);
      if (mention && !props.readOnly && range.start !== range.end) {
        event.preventDefault();
        input.replace(range, '');
      }
    },
    onPaste: (event: ClipboardEvent<Field>) => {
      if (!context.editing) {
        return;
      }
      const pasted = pastedMentionValue(event, mention, members);
      if (pasted === null || props.readOnly) {
        return;
      }
      event.preventDefault();
      input.replace(selectionOf(event.currentTarget), pasted);
    },
  };
}

function mentionKeyDown(
  event: KeyboardEvent<Field>,
  input: ReturnType<typeof useQaTcMentionInput>,
  onEscape?: () => void,
) {
  const action = input.onKeyDown(event);
  if (action) {
    action();
    return;
  }
  if (event.key === ESCAPE_KEY) {
    onEscape?.();
  }
}

function cellEditing(
  props: QaTcCellInputProps,
  keys: ReturnType<typeof useQaTcCellKeys>,
  panelFocus: boolean,
) {
  if (props.panel) {
    return panelFocus;
  }
  return props.point === undefined || keys.isEditing(props.point);
}

function useCellMention(props: QaTcCellInputProps, anchor: string) {
  const mention = props.mention === true;
  const input = useQaTcMentionInput({
    remote: props.value,
    onWrite: props.onWrite,
    maxLength: props.maxLength,
    enabled: mention,
  });
  const { members } = useQaTcMentionContext();
  const keys = useQaTcCellKeys();
  const [panelFocus, setPanelFocus] = useState(false);
  const editing = cellEditing(props, keys, panelFocus);
  const track = (field: Field) =>
    input.trackQuery(field.value, field.selectionStart ?? field.value.length);

  const clipboard = mentionClipboard({
    props,
    input,
    members,
    mention,
    editing,
  });

  return {
    input,
    anchor,
    showTags: mention && !editing && input.view.mentions.length > 0,
    handlers: {
      value: input.view.text,
      maxLength: props.maxLength,
      'data-qa-tc-mention-open': input.listOpen || undefined,
      style: { anchorName: anchor },
      className:
        mention && !editing && input.view.mentions.length > 0
          ? '[&_textarea]:text-transparent! [&_input]:text-transparent! [&_textarea]:caret-transparent [&_input]:caret-transparent'
          : undefined,
      onFocus: (event: { currentTarget: Field }) => {
        setPanelFocus(props.panel === true);
        props.onLocate(props.location);
        track(event.currentTarget);
      },
      onBlur: () => {
        setPanelFocus(false);
        input.blur();
        props.onLocate(null);
      },
      onChange: (event: { currentTarget: Field }) => {
        input.change(event.currentTarget.value);
        track(event.currentTarget);
      },
      onKeyDown: (event: KeyboardEvent<Field>) =>
        mentionKeyDown(event, input, props.onEscape),
      onKeyUp: (event: KeyboardEvent<Field>) => track(event.currentTarget),
      onClick: (event: { currentTarget: Field }) => track(event.currentTarget),
      ...clipboard,
      onCompositionStart: () => input.compositionStart(),
      onCompositionEnd: (event: CompositionEvent<Field>) =>
        input.compositionEnd(event.currentTarget.value),
    },
  };
}

export function QaTcCellInput(props: QaTcCellInputProps) {
  const { label, readOnly, multiline = false, placeholder, autoFocus } = props;
  const here = peersAt(props.peers, props.location);
  const keys = useQaTcCellKeys();
  const marks = selectionClass(keys, props.point);
  const frame = useRef<HTMLDivElement>(null);
  const anchor = `--qa-tc-mention-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const cell = useCellMention(props, anchor);
  useQaTcAutoHeight(frame, cell.input.view.text, multiline && !props.panel);
  const fieldClass = props.panel
    ? PANEL_FIELD
    : cx(CELL_FIELD, props.point ? CELL_FOCUS : FIELD_FOCUS);
  const shared = {
    'aria-label': label,
    readOnly,
    placeholder,
    autoFocus,
    ...cell.handlers,
  };
  return (
    <CellFrame point={props.point} marks={marks} peers={here} frame={frame}>
      {multiline ? (
        <TextArea
          {...shared}
          rows={1}
          className={cx(
            fieldClass,
            !props.panel &&
              '[&>div]:py-2 [&_textarea]:field-sizing-content [&_textarea]:overflow-hidden [&_textarea]:whitespace-pre-wrap',
            cell.showTags &&
              'absolute inset-0 [&>div]:h-full [&_textarea]:h-full',
            shared.className,
          )}
        />
      ) : (
        <Input
          {...shared}
          className={cx(
            fieldClass,
            cell.showTags && 'absolute inset-0',
            shared.className,
          )}
        />
      )}
      {cell.showTags && (
        <QaTcMentionTags view={cell.input.view} multiline={multiline} />
      )}
      <MentionPopup cell={cell} readOnly={readOnly} />
    </CellFrame>
  );
}

function MentionPopup({
  cell,
  readOnly,
}: {
  cell: ReturnType<typeof useCellMention>;
  readOnly: boolean;
}) {
  const { input, anchor } = cell;
  if (!input.query || readOnly || !propsMention(input)) {
    return null;
  }
  return (
    <Suspense fallback={null}>
      <MentionList
        query={input.query.query}
        active={input.active}
        anchor={anchor}
        onPick={(member) => {
          const caret = input.pick(member);
          const field = document.activeElement;
          if (
            field instanceof HTMLTextAreaElement ||
            field instanceof HTMLInputElement
          ) {
            placeCaret(field, caret);
          }
        }}
        onDismiss={input.closeList}
      />
    </Suspense>
  );
}

function propsMention(input: { query: unknown }) {
  return input.query !== null;
}
