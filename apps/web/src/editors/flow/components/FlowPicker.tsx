import type { FlowView } from '@polaris/doc-model';
import { Panel } from '@xyflow/react';
import { Info, Plus } from 'lucide-react';
import { Button, IconButton, Select } from '@/ui';

export interface FlowPickerProps {
  flows: readonly FlowView[];
  currentId: string;
  onChoose: (id: string) => void;
  onInfo: () => void;
  onAdd: () => void;
}

// 리뷰(2026-12-17): 이 파일 안에서만 쓰여 export를 뺐다
const flowName = (flow: FlowView): string => `${flow.letter} · ${flow.title}`;

/** 캔버스 왼쪽 위(FL-1): 흐름 드롭다운 · `흐름 정보`(ⓘ) · `새 흐름` */
export function FlowPicker({
  flows,
  currentId,
  onChoose,
  onInfo,
  onAdd,
}: FlowPickerProps) {
  return (
    <Panel position="top-left">
      <div className="flex items-center gap-2">
        <Select
          label="흐름"
          hideLabel
          value={currentId}
          options={flows.map((flow) => ({
            value: flow.id,
            label: flowName(flow),
          }))}
          onChange={onChoose}
          className="w-fit max-w-80 min-w-32 shadow-popover"
        />
        <IconButton
          label="흐름 정보"
          icon={<Info />}
          onClick={onInfo}
          className="shadow-popover"
        />
        <Button
          variant="secondary"
          leadingIcon={<Plus />}
          onClick={onAdd}
          className="shadow-popover"
        >
          새 흐름
        </Button>
      </div>
    </Panel>
  );
}
