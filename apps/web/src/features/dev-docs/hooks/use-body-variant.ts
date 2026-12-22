import type { DevDocHead } from '@polaris/schema';
import { useCallback, useState } from 'react';
import type { DevDocSearch } from '@/features/dev-docs/lib/doc-search';
import {
  type BodyVariant,
  DEFAULT_BODY_VARIANT,
  otherVariant,
} from '@/features/dev-docs/lib/variant';

export interface BodyVariantState {
  variant: BodyVariant;
  /** 공통 자유 문서는 사람용 · AI용 구분 없는 본문 하나(공통 문서 5절): 탭이 없다 */
  single: boolean;
  pick: (variant: BodyVariant) => void;
  /** 이 버전에 `[[문서#제목]]`의 제목이 없을 때 다른 버전에서 한 번 찾는다 */
  onHeadingMissing: () => void;
}

/** 보고 있는 본문 버전(사람용 · AI용). 머리의 밑줄 탭(D1)과 본문이 함께 쓴다 */
export function useBodyVariant(
  head: DevDocHead,
  search: DevDocSearch,
): BodyVariantState {
  const [picked, setPicked] = useState<BodyVariant>(
    search.variant ?? DEFAULT_BODY_VARIANT,
  );
  const [lookedElsewhere, setLookedElsewhere] = useState(false);
  const single = head.branch === null;
  const variant = single ? DEFAULT_BODY_VARIANT : picked;
  const other = otherVariant(variant);
  const hasOther = !single && head.documents[other] !== null;
  const onHeadingMissing = useCallback(() => {
    if (hasOther && !lookedElsewhere) {
      setLookedElsewhere(true);
      setPicked(other);
    }
  }, [hasOther, lookedElsewhere, other]);
  return { variant, single, pick: setPicked, onHeadingMissing };
}
