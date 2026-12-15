import type { FlowStepView } from '@polaris/doc-model';
import { ChevronRight } from 'lucide-react';
import {
  ALIGN_OPTIONS,
  DEFAULT_OPTION,
  FONT_OPTIONS,
  optionValue,
  STROKE_OPTIONS,
  WEIGHT_OPTIONS,
} from '@/editors/flow/panel/lib/design-options';
import {
  ColorField,
  NumberField,
} from '@/editors/flow/panel/components/design-fields';
import { useDesignWriter } from '@/editors/flow/panel/hooks/use-design-writer';
import { Select } from '@/ui';

const PERCENT = 100;
const GROUP_TITLE = 'text-caption font-semibold text-text-secondary';
const GRID = 'grid grid-cols-2 gap-3';

const toPercent = (value: number | undefined) =>
  value === undefined ? undefined : Math.round(value * PERCENT);
const fromPercent = (value: number | null) =>
  value === null ? null : value / PERCENT;

function WeightField({ step }: { step: FlowStepView }) {
  const write = useDesignWriter(step.id);
  const { fontWeight } = step.design;
  return (
    <Select
      label="굵기"
      value={fontWeight === undefined ? DEFAULT_OPTION : String(fontWeight)}
      options={WEIGHT_OPTIONS}
      onChange={(value) => {
        const weight = optionValue(value);
        write({ fontWeight: weight === null ? null : Number(weight) });
      }}
    />
  );
}

/** 텍스트(FL-8 · FL+3): 글꼴 · 굵기 · 크기 · 행간 · 자간 · 색 · 정렬 */
function TextFields({ step }: { step: FlowStepView }) {
  const write = useDesignWriter(step.id);
  const { design } = step;
  return (
    <section className="flex flex-col gap-3">
      <h4 className={GROUP_TITLE}>텍스트</h4>
      <Select
        label="글꼴"
        value={design.font ?? DEFAULT_OPTION}
        options={FONT_OPTIONS}
        onChange={(value) => write({ font: optionValue(value) })}
      />
      <div className={GRID}>
        <WeightField step={step} />
        <NumberField
          label="크기"
          suffix="px"
          value={design.fontSize}
          onChange={(fontSize) => write({ fontSize })}
        />
        <NumberField
          label="행간"
          suffix="배"
          value={design.lineHeight}
          onChange={(lineHeight) => write({ lineHeight })}
        />
        <NumberField
          label="자간"
          suffix="px"
          value={design.letterSpacing}
          onChange={(letterSpacing) => write({ letterSpacing })}
        />
      </div>
      <div className={GRID}>
        <ColorField
          label="글자 색"
          value={design.textColor}
          themeToken="--color-text"
          onChange={(textColor) => write({ textColor })}
        />
        <Select
          label="정렬"
          value={design.textAlign ?? DEFAULT_OPTION}
          options={ALIGN_OPTIONS}
          onChange={(value) => write({ textAlign: optionValue(value) })}
        />
      </div>
    </section>
  );
}

/** 모양(FL-8): 채우기 · 불투명도 · 모서리 반경 · 선 색 · 두께 · 스타일 */
function ShapeFields({ step }: { step: FlowStepView }) {
  const write = useDesignWriter(step.id);
  const { design } = step;
  return (
    <section className="flex flex-col gap-3">
      <h4 className={GROUP_TITLE}>모양</h4>
      <div className={GRID}>
        <ColorField
          label="채우기"
          value={design.fill}
          themeToken="--color-surface"
          onChange={(fill) => write({ fill })}
        />
        <NumberField
          label="불투명도"
          suffix="%"
          value={toPercent(design.opacity)}
          onChange={(value) => write({ opacity: fromPercent(value) })}
        />
        <NumberField
          label="모서리 반경"
          suffix="px"
          value={design.cornerRadius}
          onChange={(cornerRadius) => write({ cornerRadius })}
        />
        <ColorField
          label="선 색"
          value={design.strokeColor}
          themeToken="--color-border-strong"
          onChange={(strokeColor) => write({ strokeColor })}
        />
        <NumberField
          label="두께"
          suffix="px"
          value={design.strokeWidth}
          onChange={(strokeWidth) => write({ strokeWidth })}
        />
        <Select
          label="스타일"
          value={design.strokeStyle ?? DEFAULT_OPTION}
          options={STROKE_OPTIONS}
          onChange={(value) => write({ strokeStyle: optionValue(value) })}
        />
      </div>
    </section>
  );
}

/** 디자인 속성 접힌 절(FL-8) */
export function StepDesignSection({ step }: { step: FlowStepView }) {
  return (
    <details className="group border-t border-border-subtle">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 [&::-webkit-details-marker]:hidden">
        <ChevronRight
          aria-hidden
          className="size-4 text-icon transition-transform group-open:rotate-90"
        />
        <span className="text-body font-semibold text-text">디자인 속성</span>
        <span className="text-caption text-text-tertiary">텍스트 · 모양</span>
      </summary>
      <div className="flex flex-col gap-5 px-4 pb-4">
        <TextFields step={step} />
        <ShapeFields step={step} />
      </div>
    </details>
  );
}
