import { useViewportStore } from '@xyflow/react';
import { useEffect, useState } from 'react';
import { isBelowLod } from '@/editors/canvas/lib/canvas-config';
import { useExpiringState } from '@/shared/use-expiring-state';

const NOTICE_MS = 4000;

/** 축소해서 노드 내용이 생략될 때마다 잠깐 켜지는 안내. 직접 닫으면 이 캔버스에서는 다시 켜지 않는다 */
export function useOmittedNotice(hasNodes: boolean) {
  const belowLod = useViewportStore(isBelowLod);
  const [dismissed, setDismissed] = useState(false);
  const [shown, setShown] = useExpiringState<true>(NOTICE_MS);
  const wanted = belowLod && hasNodes && !dismissed;
  useEffect(() => {
    setShown(wanted ? true : undefined);
  }, [wanted, setShown]);
  return {
    open: wanted && shown === true,
    dismiss: () => setDismissed(true),
  };
}
