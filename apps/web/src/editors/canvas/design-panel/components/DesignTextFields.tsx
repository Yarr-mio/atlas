import {
  ColorField,
  NumberField,
} from '@/editors/canvas/design-panel/components/design-fields';
import {
  ALIGN_OPTIONS,
  DEFAULT_OPTION,
  FONT_OPTIONS,
  optionValue,
  WEIGHT_OPTIONS,
} from '@/editors/canvas/design-panel/lib/design-options';
import type {
  DesignValues,
  DesignWrite,
} from '@/editors/canvas/design-panel/lib/design-field-keys';
import { Select } from '@/ui';

export const DESIGN_GROUP_TITLE =
  'text-caption font-semibold text-text-secondary';
export const DESIGN_GRID = 'grid grid-cols-2 gap-3';

export interface DesignFieldsProps {
  design: DesignValues;
  write: DesignWrite;
}

/** 텍스트 칸(FL-8 · FL+3 · CV-30): 글꼴 · 굵기 · 크기 · 행간 · 자간 · 색 · 정렬 */
export function DesignTextFields({ design, write }: DesignFieldsProps) {
  const { fontWeight } = design;
  return (
    <section className="flex flex-col gap-3">
      <h4 className={DESIGN_GROUP_TITLE}>텍스트</h4>
      <Select
        label="글꼴"
        value={design.font ?? DEFAULT_OPTION}
        options={FONT_OPTIONS}
        onChange={(value) => write({ font: optionValue(value) })}
      />
      <div className={DESIGN_GRID}>
        <Select
          label="굵기"
          value={fontWeight === undefined ? DEFAULT_OPTION : String(fontWeight)}
          options={WEIGHT_OPTIONS}
          onChange={(value) => {
            const weight = optionValue(value);
            write({ fontWeight: weight === null ? null : Number(weight) });
          }}
        />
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
      <div className={DESIGN_GRID}>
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
