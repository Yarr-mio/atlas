import type { LinkView } from '@polaris/doc-model';
import { ContractName } from '@/editors/links/dev/components/ContractName';
import { DevDocName } from '@/editors/links/dev/components/DevDocName';
import { OwnerField } from '@/editors/links/dev/components/OwnerField';
import type { DevItemView } from '@/editors/links/dev/hooks/dev-links-context';
import { CONTRACT_ROW_LABEL } from '@/editors/links/dev/lib/contract-labels';
import { contractKey } from '@/editors/links/dev/lib/contract-rows';
import type { LinkScope } from '@/editors/links/hooks/link-scope';

const ROW_CLASS = 'border-b border-border-subtle px-4 py-3';
const LABEL_CLASS = 'w-20';
const UNKNOWN_CONTRACT = 'API · 테이블';

export interface DevItemRowsProps {
  scope: LinkScope;
  item: DevItemView;
  onUnlink?: (link: LinkView) => void;
}

/** FR 연결 패널의 개발 줄(C01-1): 개발 담당 한 줄 뒤에 이은 개발 문서 · 엔드포인트 · 테이블마다 한 줄 */
export function DevItemRows({ scope, item, onUnlink }: DevItemRowsProps) {
  return (
    <>
      <OwnerField
        scope={scope}
        item={item}
        label="개발 담당"
        labelClass={LABEL_CLASS}
        className={ROW_CLASS}
      />
      {item.docs.length > 0 && (
        <ul aria-label="연결된 개발 문서">
          {item.docs.map((row) => (
            <li
              key={row.devDocId}
              className={`flex items-start gap-3 ${ROW_CLASS}`}
            >
              <span
                className={`shrink-0 text-body-sm text-text-tertiary ${LABEL_CLASS}`}
              >
                개발 문서
              </span>
              <DevDocName
                row={row}
                onUnlink={onUnlink && (() => onUnlink(row.link))}
              />
            </li>
          ))}
        </ul>
      )}
      {item.contracts.length > 0 && (
        <ul aria-label="연결된 API · 테이블">
          {item.contracts.map((row) => (
            <li
              key={contractKey(row)}
              className={`flex items-start gap-3 ${ROW_CLASS}`}
            >
              <span
                className={`shrink-0 text-body-sm text-text-tertiary ${LABEL_CLASS}`}
              >
                {row.kind ? CONTRACT_ROW_LABEL[row.kind] : UNKNOWN_CONTRACT}
              </span>
              <ContractName
                scope={scope}
                row={row}
                onUnlink={onUnlink && (() => onUnlink(row.link))}
              />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
