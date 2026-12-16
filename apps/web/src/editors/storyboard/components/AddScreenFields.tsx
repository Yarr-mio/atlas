import type { FramePreset } from '@/editors/design-canvas';
import {
  SCREEN_SIZE_HELP,
  SCREEN_SIZE_OPTIONS,
} from '@/editors/storyboard/lib/screen-sizes';
import { Input, Select } from '@/ui';

/** 화면 추가 창에 적는 중인 것 */
export interface ScreenDraft {
  name: string;
  size: FramePreset['value'];
  screenId: string;
  screenPath: string;
}

export interface AddScreenFieldsProps {
  draft: ScreenDraft;
  onChange: (draft: ScreenDraft) => void;
}

/** 화면 추가 창 칸(C07): 화면 이름 · 프레임 크기(안내 포함) · 화면 ID · 화면 경로 */
export function AddScreenFields({ draft, onChange }: AddScreenFieldsProps) {
  return (
    <>
      <Input
        label="화면 이름 *"
        placeholder="예: 공고 상세"
        value={draft.name}
        autoFocus
        onChange={(event) => onChange({ ...draft, name: event.target.value })}
      />
      <div className="flex flex-col gap-1.5">
        <Select
          label="프레임 크기"
          value={draft.size}
          options={SCREEN_SIZE_OPTIONS}
          onChange={(size) => onChange({ ...draft, size })}
        />
        <p className="text-caption text-text-tertiary">{SCREEN_SIZE_HELP}</p>
      </div>
      <Input
        label="화면 ID (선택)"
        placeholder="예: AL-02"
        value={draft.screenId}
        onChange={(event) =>
          onChange({ ...draft, screenId: event.target.value })
        }
      />
      <Input
        label="화면 경로 (선택)"
        placeholder="예: 알림톡 / 공고 홈 / 공고 상세"
        value={draft.screenPath}
        onChange={(event) =>
          onChange({ ...draft, screenPath: event.target.value })
        }
      />
    </>
  );
}
