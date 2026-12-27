import { QaIncidentFieldKind } from '@polaris/schema';
import { Trash2 } from 'lucide-react';
import type { EditorView } from 'prosemirror-view';
import {
  type ComponentType,
  type KeyboardEvent,
  useEffect,
  useRef,
} from 'react';
import { boxWithinEditor } from '@/editors/blocks';
import {
  DateControl,
  type FieldControlProps,
  OptionControl,
  PersonControl,
  UrlControl,
} from '@/editors/incident/components/FieldControls';
import {
  closeField,
  removeField,
  type SelectedField,
  writeField,
} from '@/editors/incident/lib/field-panel-plugin';
import { FIELD_EMPTY_LABEL } from '@/editors/incident/lib/field-tone';
import { fieldAttrsOf } from '@/editors/incident/lib/incident-schema';
import { Button } from '@/ui';
import { moveMenuFocus } from '@/ui/menu-navigation';

const PANEL_GAP = 4;
const PANEL_WIDTH = 224;
const ESCAPE = 'Escape';
const OPTION_SELECTOR = '[role="option"]';
const FIRST_CONTROL = 'input, [role="option"]';

const CONTROLS: Readonly<
  Record<QaIncidentFieldKind, ComponentType<FieldControlProps>>
> = {
  status: OptionControl,
  select: OptionControl,
  person: PersonControl,
  date: DateControl,
  url: UrlControl,
};

/** 열리면 첫 입력으로 포커스, 창과 편집기 밖을 누르면 닫기 */
function usePanelFocus(view: EditorView) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current
      ?.querySelector<HTMLElement>(FIRST_CONTROL)
      ?.focus({ preventScroll: true });
    const onPointerDown = ({ target }: PointerEvent) => {
      const inside =
        target instanceof Node &&
        (ref.current?.contains(target) || view.dom.contains(target));
      if (!inside && !view.isDestroyed) {
        closeField(view);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [view]);
  return ref;
}

/** 칸 바로 아래, 편집기 오른쪽을 넘지 않는 자리 */
function panelPosition(view: EditorView, pos: number) {
  const dom = view.nodeDOM(pos);
  if (!(dom instanceof HTMLElement)) {
    return null;
  }
  const box = boxWithinEditor(view, dom.getBoundingClientRect());
  const maxLeft = Math.max(0, view.dom.clientWidth - PANEL_WIDTH);
  return { top: box.bottom + PANEL_GAP, left: Math.min(box.left, maxLeft) };
}

export interface FieldPanelProps {
  view: EditorView;
  field: SelectedField;
}

/** 고른 칸의 입력 창, 종류별 입력과 삭제 */
export function FieldPanel({ view, field }: FieldPanelProps) {
  const ref = usePanelFocus(view);
  const attrs = fieldAttrsOf(field.node);
  const Control = CONTROLS[attrs.kind];
  const finish = () => {
    closeField(view);
    view.focus();
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === ESCAPE) {
      event.preventDefault();
      event.stopPropagation();
      finish();
      return;
    }
    moveMenuFocus(event, OPTION_SELECTOR);
  };
  const position = panelPosition(view, field.pos);
  return (
    <div
      ref={ref}
      role="dialog"
      aria-label={`${FIELD_EMPTY_LABEL[attrs.kind]} 칸 편집`}
      style={{ ...position, width: PANEL_WIDTH }}
      className="absolute z-10 flex flex-col gap-1 rounded-control border border-border bg-surface p-1 shadow-popover"
      onKeyDown={onKeyDown}
    >
      <Control
        attrs={attrs}
        onWrite={(value, label) => writeField(view, { value, label })}
        onDone={finish}
      />
      <Button
        variant="ghost"
        size="sm"
        className="self-start"
        onClick={() => {
          removeField(view);
          view.focus();
        }}
      >
        <Trash2 aria-hidden />칸 삭제
      </Button>
    </div>
  );
}
