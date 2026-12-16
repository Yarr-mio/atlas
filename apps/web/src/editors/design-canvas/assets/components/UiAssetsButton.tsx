import { LayoutGrid } from 'lucide-react';
import { useId, useRef, useState } from 'react';
import { AssetPanel } from '@/editors/design-canvas/assets/components/AssetPanel';
import type { InsertUiAsset } from '@/editors/design-canvas/assets/hooks/use-ui-asset-insert';
import { Button } from '@/ui';

/** 오른쪽 위 `UI 에셋`(CV-3): 누르면 아래에 에셋 패널을 열고 닫는다. 넣어도 패널은 열어 둔다(이어 넣기) */
export function UiAssetsButton({ insert }: { insert: InsertUiAsset }) {
  const panelId = useId();
  const [open, setOpen] = useState(false);
  const anchorRef = useRef<HTMLDivElement>(null);
  return (
    <div ref={anchorRef} className="relative">
      <Button
        size="sm"
        variant="secondary"
        leadingIcon={<LayoutGrid />}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => setOpen((was) => !was)}
      >
        UI 에셋
      </Button>
      {open && (
        <AssetPanel
          id={panelId}
          anchorRef={anchorRef}
          onInsert={(asset) => insert(asset)}
          onClose={() => setOpen(false)}
        />
      )}
    </div>
  );
}
