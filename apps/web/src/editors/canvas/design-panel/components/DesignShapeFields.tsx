import { Fragment, type ReactNode } from 'react';
import {
  ColorField,
  NumberField,
} from '@/editors/canvas/design-panel/components/design-fields';
import {
  DESIGN_GRID,
  DESIGN_GROUP_TITLE,
  type DesignFieldsProps,
} from '@/editors/canvas/design-panel/components/DesignTextFields';
import {
  ALL_SHAPE_FIELDS,
  ShapeField,
} from '@/editors/canvas/design-panel/lib/design-field-keys';
import {
  DEFAULT_OPTION,
  optionValue,
  STROKE_OPTIONS,
} from '@/editors/canvas/design-panel/lib/design-options';
import { PERCENT } from '@/editors/canvas/lib/canvas-config';
import { Select } from '@/ui';

// 리뷰(2026-12-17): 따로 두던 PERCENT를 canvas-config 것으로 바꿨다

const toPercent = (value: number | undefined) =>
  value === undefined ? undefined : Math.round(value * PERCENT);
const fromPercent = (value: number | null) =>
  value === null ? null : value / PERCENT;

/** 칸마다 그리는 법(보이는 순서) */
const SHAPE_FIELD: Readonly<
  Record<ShapeField, (props: DesignFieldsProps) => ReactNode>
> = {
  [ShapeField.Fill]: ({ design, write }) => (
    <ColorField
      label="채우기"
      value={design.fill}
      themeToken="--color-surface"
      onChange={(fill) => write({ fill })}
    />
  ),
  [ShapeField.Opacity]: ({ design, write }) => (
    <NumberField
      label="불투명도"
      suffix="%"
      value={toPercent(design.opacity)}
      onChange={(value) => write({ opacity: fromPercent(value) })}
    />
  ),
  [ShapeField.CornerRadius]: ({ design, write }) => (
    <NumberField
      label="모서리 반경"
      suffix="px"
      value={design.cornerRadius}
      onChange={(cornerRadius) => write({ cornerRadius })}
    />
  ),
  [ShapeField.StrokeColor]: ({ design, write }) => (
    <ColorField
      label="선 색"
      value={design.strokeColor}
      themeToken="--color-border-strong"
      onChange={(strokeColor) => write({ strokeColor })}
    />
  ),
  [ShapeField.StrokeWidth]: ({ design, write }) => (
    <NumberField
      label="두께"
      suffix="px"
      value={design.strokeWidth}
      onChange={(strokeWidth) => write({ strokeWidth })}
    />
  ),
  [ShapeField.StrokeStyle]: ({ design, write }) => (
    <Select
      label="스타일"
      value={design.strokeStyle ?? DEFAULT_OPTION}
      options={STROKE_OPTIONS}
      onChange={(value) => write({ strokeStyle: optionValue(value) })}
    />
  ),
};

export interface DesignShapeFieldsProps extends DesignFieldsProps {
  /** 보일 칸. 없으면 모두 */
  fields?: ReadonlySet<ShapeField>;
}

/** 모양 칸(FL-8 · CV-30): 채우기 · 불투명도 · 모서리 반경 · 선 색 · 두께 · 스타일 중 그 종류에 맞는 것 */
export function DesignShapeFields({
  fields = ALL_SHAPE_FIELDS,
  ...props
}: DesignShapeFieldsProps) {
  return (
    <section className="flex flex-col gap-3">
      <h4 className={DESIGN_GROUP_TITLE}>모양</h4>
      <div className={DESIGN_GRID}>
        {Object.values(ShapeField)
          .filter((field) => fields.has(field))
          .map((field) => (
            <Fragment key={field}>{SHAPE_FIELD[field](props)}</Fragment>
          ))}
      </div>
    </section>
  );
}
