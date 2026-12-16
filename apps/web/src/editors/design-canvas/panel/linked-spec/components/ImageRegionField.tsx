import type { ScreenDescriptionView, ScreenNodeView } from '@polaris/doc-model';
import type { ImageRegion } from '@polaris/schema';
import { type PointerEvent, useState } from 'react';
import { NumberField } from '@/editors/canvas';
import { useImageUrl } from '@/editors/design-canvas/hooks/image-url-context';
import { useSpecWriter } from '@/editors/design-canvas/panel/linked-spec/hooks/use-spec-writer';
import {
  percentPoint,
  type RegionPoint,
  regionBetween,
  withRegionField,
} from '@/editors/design-canvas/panel/linked-spec/lib/region-drag';
import { Button } from '@/ui';

const REGION_LABEL: Readonly<Record<keyof ImageRegion, string>> = {
  left: '왼쪽',
  top: '위',
  width: '너비',
  height: '높이',
};
const REGION_KEYS = Object.keys(REGION_LABEL) as (keyof ImageRegion)[];

const percentStyle = (region: ImageRegion) => ({
  left: `${region.left}%`,
  top: `${region.top}%`,
  width: `${region.width}%`,
  height: `${region.height}%`,
});

interface RegionDrawProps {
  image: ScreenNodeView;
  region: ImageRegion | null;
  onDraw: (region: ImageRegion) => void;
}

/** 이미지 미리보기 위에서 끌어 영역을 그린다. 끄는 동안 그리는 영역을 보이고 놓으면 쓴다 */
function RegionDraw({ image, region, onDraw }: RegionDrawProps) {
  const url = useImageUrl(image.asset);
  const [start, setStart] = useState<RegionPoint | null>(null);
  const [draft, setDraft] = useState<ImageRegion | null>(null);
  const pointAt = (event: PointerEvent<HTMLDivElement>) =>
    percentPoint(
      event.currentTarget.getBoundingClientRect(),
      event.clientX,
      event.clientY,
    );
  const shown = draft ?? region;
  return (
    <div
      role="img"
      aria-label="이미지 영역 그리기"
      className="relative w-full cursor-crosshair touch-none overflow-hidden rounded-control border border-border bg-surface-muted bg-cover bg-center"
      style={{
        aspectRatio: `${image.width || 1} / ${image.height || 1}`,
        backgroundImage: url ? `url("${url}")` : undefined,
      }}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        setStart(pointAt(event));
      }}
      onPointerMove={(event) =>
        start && setDraft(regionBetween(start, pointAt(event)))
      }
      onPointerUp={(event) => {
        const drawn = start && regionBetween(start, pointAt(event));
        setStart(null);
        setDraft(null);
        if (drawn) {
          onDraw(drawn);
        }
      }}
    >
      {shown && (
        <div
          data-image-region
          className="absolute border-2 border-accent bg-accent-subtle/40"
          style={percentStyle(shown)}
        />
      )}
    </div>
  );
}

export interface ImageRegionFieldProps {
  description: ScreenDescriptionView;
  image: ScreenNodeView;
}

/** 이미지 영역 지정(SP-5): 이미지 위에서 끌거나 왼쪽 · 위 · 너비 · 높이를 %로 적는다. 비우면 이미지 전체 */
export function ImageRegionField({
  description,
  image,
}: ImageRegionFieldProps) {
  const writer = useSpecWriter();
  const region = description.region;
  const write = (next: ImageRegion | null) =>
    writer.setRegion(description.id, next);
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-body-sm font-medium text-text">
        이미지 영역
      </legend>
      <RegionDraw image={image} region={region} onDraw={write} />
      <div className="grid grid-cols-2 gap-2">
        {REGION_KEYS.map((key) => (
          <NumberField
            key={key}
            label={REGION_LABEL[key]}
            suffix="%"
            value={region?.[key]}
            onChange={(value) =>
              value !== null && write(withRegionField(region, key, value))
            }
          />
        ))}
      </div>
      <p className="text-caption text-text-tertiary">
        {region
          ? '설명이 이미지의 이 영역을 가리킨다'
          : '영역이 없으면 이미지 전체'}
      </p>
      {region && (
        <Button
          variant="ghost"
          size="sm"
          className="self-start"
          onClick={() => write(null)}
        >
          영역 지우기
        </Button>
      )}
    </fieldset>
  );
}
