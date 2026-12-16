import { AssetPreview } from '@/editors/design-canvas/assets/components/AssetPreview';
import { UI_ASSET_DRAG_TYPE } from '@/editors/design-canvas/assets/hooks/use-ui-asset-drop';
import type { UiAsset } from '@/editors/design-canvas/assets/lib/ui-asset-types';

export interface AssetCardProps {
  asset: UiAsset;
  onInsert: (asset: UiAsset) => void;
}

/** 미리보기 카드(CV-3): 누르면 보이는 가운데에, 끌어 캔버스에 놓으면 그 자리에 넣는다 */
export function AssetCard({ asset, onInsert }: AssetCardProps) {
  return (
    <button
      type="button"
      draggable
      aria-label={asset.name}
      onClick={() => onInsert(asset)}
      onDragStart={(event) => {
        event.dataTransfer.setData(UI_ASSET_DRAG_TYPE, asset.id);
        event.dataTransfer.effectAllowed = 'copy';
      }}
      className="flex cursor-grab flex-col gap-2 rounded-control border border-border-subtle bg-surface-subtle p-2 text-left hover:border-border-strong hover:bg-surface-hover focus-visible:shadow-focus focus-visible:outline-none"
    >
      <AssetPreview asset={asset} />
      <span className="truncate text-caption text-text-secondary">
        {asset.name}
      </span>
    </button>
  );
}
