import {
  SCREEN_STATE_KIND_LABEL,
  type ScreenStateView,
} from '@polaris/doc-model';
import { ScreenStateKind } from '@polaris/schema';
import { Plus, X } from 'lucide-react';
import {
  SpecActions,
  SpecEmpty,
  SpecGroup,
} from '@/editors/design-canvas/panel/linked-spec/components/SpecGroup';
import { useSpecWriter } from '@/editors/design-canvas/panel/linked-spec/hooks/use-spec-writer';
import { Button, IconButton, Input, Select } from '@/ui';

const KIND_OPTIONS = ScreenStateKind.options.map((value) => ({
  value,
  label: SCREEN_STATE_KIND_LABEL[value],
}));

/** 상태 한 줄: 이름(실시간) · 종류 · 지우기(SP-2) */
function StateRow({ state, index }: { state: ScreenStateView; index: number }) {
  const writer = useSpecWriter();
  const label = `화면 상태 ${index + 1}`;
  return (
    <li aria-label={label} className="flex items-center gap-1">
      <Input
        aria-label={`${label} 이름`}
        placeholder="상태 이름"
        className="min-w-0 flex-1"
        value={state.name}
        onChange={(event) =>
          writer.updateState(state.id, { name: event.target.value })
        }
      />
      <Select
        label={`${label} 종류`}
        hideLabel
        size="sm"
        className="w-24"
        value={state.kind}
        options={KIND_OPTIONS}
        onChange={(kind) => writer.updateState(state.id, { kind })}
      />
      <IconButton
        label={`${label} 삭제`}
        size="sm"
        variant="ghost"
        icon={<X />}
        onClick={() => writer.removeState(state.id)}
      />
    </li>
  );
}

export interface StateListProps {
  owner: string;
  states: readonly ScreenStateView[];
}

/** 화면 상태 목록 · `상태 추가`(SP-1 · SP-2) */
export function StateList({ owner, states }: StateListProps) {
  const writer = useSpecWriter();
  return (
    <SpecGroup title="화면 상태" count={String(states.length)}>
      {states.length > 0 ? (
        <ul className="flex flex-col gap-1">
          {states.map((state, index) => (
            <StateRow key={state.id} state={state} index={index} />
          ))}
        </ul>
      ) : (
        <SpecEmpty>화면 상태가 없습니다.</SpecEmpty>
      )}
      <SpecActions>
        <Button
          variant="ghost"
          size="sm"
          leadingIcon={<Plus />}
          onClick={() =>
            writer.addState(owner, {
              name: '',
              kind: ScreenStateKind.enum.default,
            })
          }
        >
          상태 추가
        </Button>
      </SpecActions>
    </SpecGroup>
  );
}
