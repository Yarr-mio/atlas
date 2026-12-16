import { ScreenNodeType } from '@polaris/schema';
import type { ReactNode } from 'react';
import type {
  UiAsset,
  UiAssetColor,
  UiAssetPart,
} from '@/editors/design-canvas/assets/lib/ui-asset-types';
import { diamondPoints } from '@/editors/design-canvas/lib/diamond';
import { LINE_STROKE_WIDTH } from '@/editors/design-canvas/lib/stroke-style';
import { HALF } from '@/shared/geometry';

const paint = (color: UiAssetColor | undefined, fallback: UiAssetColor) =>
  `var(--color-${color ?? fallback})`;

/** SVG 도형 선 두께 기본값(ShapeNode와 같다) */
const SVG_STROKE_WIDTH = 1;
const ANCHOR = { left: 'start', center: 'middle', right: 'end' } as const;
const ALIGN_AT = { left: 0, center: 1 / HALF, right: 1 } as const;

function textPart(part: UiAssetPart): ReactNode {
  const align = part.design?.textAlign ?? 'left';
  return (
    <text
      x={part.x + part.width * ALIGN_AT[align]}
      y={part.y + part.height / HALF}
      textAnchor={ANCHOR[align]}
      dominantBaseline="central"
      fontSize={part.design?.fontSize}
      fontWeight={part.design?.fontWeight}
      fill={paint(part.design?.textColor, 'text')}
      className="text-body"
    >
      {part.text}
    </text>
  );
}

function shapePart(part: UiAssetPart): ReactNode {
  const style = {
    fill: paint(part.design?.fill, 'surface'),
    stroke: paint(part.design?.strokeColor, 'border-strong'),
    strokeWidth: part.design?.strokeWidth ?? SVG_STROKE_WIDTH,
  };
  const { x, y, width, height } = part;
  if (part.type === ScreenNodeType.enum.ellipse) {
    return (
      <ellipse
        cx={x + width / HALF}
        cy={y + height / HALF}
        rx={width / HALF}
        ry={height / HALF}
        style={style}
      />
    );
  }
  if (part.type === ScreenNodeType.enum.diamond) {
    return <polygon points={diamondPoints(part)} style={style} />;
  }
  return (
    <rect
      x={x}
      y={y}
      width={width}
      height={height}
      rx={part.design?.cornerRadius}
      style={style}
    />
  );
}

function linePart(part: UiAssetPart): ReactNode {
  return (
    <polyline
      points={(part.points ?? [])
        .map((point) => `${part.x + point.x},${part.y + point.y}`)
        .join(' ')}
      fill="none"
      stroke={paint(part.design?.strokeColor, 'text')}
      strokeWidth={part.design?.strokeWidth ?? LINE_STROKE_WIDTH}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  );
}

function partOf(part: UiAssetPart): ReactNode {
  if (part.type === ScreenNodeType.enum.text) {
    return textPart(part);
  }
  return part.points ? linePart(part) : shapePart(part);
}

/** 미리보기 카드 그림: 에셋 레이어를 카드 안에 비율대로 줄여 그린다(장식이라 읽지 않는다) */
export function AssetPreview({ asset }: { asset: UiAsset }) {
  return (
    <svg
      aria-hidden
      viewBox={`0 0 ${asset.width} ${asset.height}`}
      preserveAspectRatio="xMidYMid meet"
      className="h-14 w-full overflow-visible"
    >
      {asset.parts.map((part, index) => (
        <g key={index}>{partOf(part)}</g>
      ))}
    </svg>
  );
}
