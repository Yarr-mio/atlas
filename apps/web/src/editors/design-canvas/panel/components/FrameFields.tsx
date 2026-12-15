import type { ScreenNodeView } from '@polaris/doc-model';
import { SizeFields } from '@/editors/design-canvas/panel/components/SizeFields';
import {
  PANEL_SECTION,
  PANEL_SECTION_TITLE,
} from '@/editors/design-canvas/panel/components/PanelSections';
import { useScreenWriter } from '@/editors/design-canvas/panel/hooks/use-screen-writer';
import {
  CUSTOM_SIZE,
  FRAME_PRESETS,
  type FrameSizeChoice,
  frameSizeChoice,
  sizeText,
} from '@/editors/design-canvas/panel/lib/frame-presets';
import { Input, Select, type SelectOption } from '@/ui';

const SIZE_OPTIONS: SelectOption<FrameSizeChoice>[] = [
  ...FRAME_PRESETS.map((preset) => ({
    value: preset.value,
    label: `${preset.label} · ${sizeText(preset.width, preset.height)}`,
  })),
  { value: CUSTOM_SIZE, label: '직접 입력' },
];

/** 크기: 목록(CV+1) 또는 직접(CV-14) */
function FrameSizeField({ frame }: { frame: ScreenNodeView }) {
  const write = useScreenWriter(frame.id);
  return (
    <>
      <Select
        label="크기"
        value={frameSizeChoice(frame.width, frame.height)}
        options={SIZE_OPTIONS}
        onChange={(value) => {
          const preset = FRAME_PRESETS.find((item) => item.value === value);
          if (preset) {
            write.size({ width: preset.width, height: preset.height });
          }
        }}
      />
      <SizeFields node={frame} />
    </>
  );
}

/** 프레임 속성(CV-31 · C10): 이름 · 화면 ID · 화면 경로 · 크기 · 시작 화면 */
export function FrameFields({ frame }: { frame: ScreenNodeView }) {
  const write = useScreenWriter(frame.id);
  return (
    <section className={PANEL_SECTION}>
      <h3 className={PANEL_SECTION_TITLE}>프레임 속성</h3>
      <Input
        label="프레임 이름 *"
        value={frame.name}
        error={
          frame.name.trim() === '' ? '프레임 이름을 입력하세요.' : undefined
        }
        onChange={(event) => write.patch({ name: event.target.value })}
      />
      <Input
        label="화면 ID"
        placeholder="예: AL-04"
        value={frame.screenId ?? ''}
        onChange={(event) => write.patch({ screenId: event.target.value })}
      />
      <Input
        label="화면 경로"
        placeholder="예: 알림톡 / 공고 홈"
        value={frame.screenPath ?? ''}
        onChange={(event) => write.patch({ screenPath: event.target.value })}
      />
      <FrameSizeField frame={frame} />
      <label className="flex items-center gap-2 text-body-sm text-text">
        <input
          type="checkbox"
          className="size-4 accent-accent"
          checked={frame.start === true}
          onChange={(event) => write.start(event.currentTarget.checked)}
        />
        시작 화면으로 지정
      </label>
      <p className="text-caption text-text-tertiary">
        스토리보드 카드의 화면 코드 · 이름 · 경로는 이 칸의 값을 씁니다.
      </p>
    </section>
  );
}
