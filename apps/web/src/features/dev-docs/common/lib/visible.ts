import { type DevDocCommonDoc, isFixedDevDocKind } from '@polaris/schema';
import {
  commonDocVisible,
  type TreeFilterContext,
} from '@/features/dev-docs/filters';

/**
 * 사이드바 필터(D-8)를 공통 문서 묶음에 건다: 내 담당은 문서 담당, 상태 필터는 자유 문서만.
 * 레포 필터와는 상관없다(묶음은 늘 보임)
 */
export function visibleCommonDocs(
  docs: readonly DevDocCommonDoc[],
  context: TreeFilterContext,
): DevDocCommonDoc[] {
  return docs.filter((doc) =>
    commonDocVisible(
      {
        assigneeIds: doc.assigneeIds,
        statusApplies: !isFixedDevDocKind(doc.kind),
        status: doc.status,
      },
      context,
    ),
  );
}
