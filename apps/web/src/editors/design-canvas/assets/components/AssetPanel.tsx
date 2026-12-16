import { Search, X } from 'lucide-react';
import { type RefObject, useState } from 'react';
import { AssetCard } from '@/editors/design-canvas/assets/components/AssetCard';
import { useAssetPanelPlace } from '@/editors/design-canvas/assets/hooks/use-asset-panel-place';
import { filterUiAssets } from '@/editors/design-canvas/assets/lib/asset-filter';
import {
  UI_ASSET_TABS,
  type UiAsset,
  UiAssetCategory,
} from '@/editors/design-canvas/assets/lib/ui-asset-types';
import { UI_ASSETS } from '@/editors/design-canvas/assets/lib/ui-assets';
import { cx, IconButton, Input } from '@/ui';

export const ASSET_SEARCH_PLACEHOLDER = '요소 검색 (예: 저장 알림)';
const EMPTY_TEXT = '찾는 요소가 없습니다';
const ESCAPE = 'Escape';

export interface AssetPanelProps {
  id: string;
  /** 창을 여는 단추 상자. 창은 그 아래에 캔버스 경계 안으로 맞춰 뜬다 */
  anchorRef: RefObject<HTMLElement | null>;
  onInsert: (asset: UiAsset) => void;
  onClose: () => void;
}

function CategoryTabs({
  value,
  onChange,
}: {
  value: UiAssetCategory;
  onChange: (category: UiAssetCategory) => void;
}) {
  return (
    <div role="tablist" aria-label="에셋 카테고리" className="flex gap-1">
      {UI_ASSET_TABS.map((tab) => (
        <button
          key={tab.id}
          type="button"
          role="tab"
          aria-selected={tab.id === value}
          onClick={() => onChange(tab.id)}
          className={cx(
            'rounded-sm px-2 py-1 text-caption',
            tab.id === value
              ? 'bg-surface-selected font-medium text-text-accent'
              : 'text-text-secondary hover:bg-surface-hover',
          )}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}

function PanelHeader({ onClose }: { onClose: () => void }) {
  return (
    <div className="flex items-center justify-between">
      <h2 className="text-body-sm font-medium">UI 에셋</h2>
      <IconButton
        size="sm"
        variant="ghost"
        label="UI 에셋 닫기"
        icon={<X />}
        onClick={onClose}
      />
    </div>
  );
}

/** 에셋 패널(CV-3): 검색 · 카테고리 탭 · 미리보기 카드. 캔버스 휠 · 끌기를 받지 않는다 */
export function AssetPanel({
  id,
  anchorRef,
  onInsert,
  onClose,
}: AssetPanelProps) {
  const place = useAssetPanelPlace(anchorRef);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<UiAssetCategory>(
    UiAssetCategory.All,
  );
  const shown = filterUiAssets(UI_ASSETS, category, query);
  return (
    <section
      id={id}
      role="dialog"
      aria-label="UI 에셋"
      style={place}
      onKeyDown={(event) => {
        if (event.key === ESCAPE) {
          event.stopPropagation();
          onClose();
        }
      }}
      className="nowheel nodrag nopan absolute top-full z-10 mt-2 flex max-h-[28rem] flex-col gap-3 rounded-card border border-border-subtle bg-surface p-3 text-text shadow-popover"
    >
      <PanelHeader onClose={onClose} />
      <Input
        aria-label="요소 검색"
        placeholder={ASSET_SEARCH_PLACEHOLDER}
        leadingIcon={<Search />}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      <CategoryTabs value={category} onChange={setCategory} />
      {shown.length > 0 ? (
        <ul
          aria-label="에셋 목록"
          className="grid grid-cols-2 gap-2 overflow-y-auto"
        >
          {shown.map((asset) => (
            <li key={asset.id} className="flex flex-col">
              <AssetCard asset={asset} onInsert={onInsert} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="py-6 text-center text-caption text-text-tertiary">
          {EMPTY_TEXT}
        </p>
      )}
    </section>
  );
}
