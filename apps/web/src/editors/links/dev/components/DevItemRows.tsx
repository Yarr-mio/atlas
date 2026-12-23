import type { LinkView } from '@polaris/doc-model';
import { DevDocName } from '@/editors/links/dev/components/DevDocName';
import { OwnerField } from '@/editors/links/dev/components/OwnerField';
import type { DevItemView } from '@/editors/links/dev/hooks/dev-links-context';
import type { LinkScope } from '@/editors/links/hooks/link-scope';

const ROW_CLASS = 'border-b border-border-subtle px-4 py-3';
const LABEL_CLASS = 'w-20';

export interface DevItemRowsProps {
  scope: LinkScope;
  itemKey: string;
  item: DevItemView;
  onUnlink?: (link: LinkView) => void;
}

/** FR 연결 패널의 개발 줄(C01-1): 개발 담당 한 줄 뒤에 이은 개발 문서마다 한 줄 */
export function DevItemRows({
  scope,
  itemKey,
  item,
  onUnlink,
}: DevItemRowsProps) {
  return (
    <>
      <OwnerField
        scope={scope}
        itemKey={itemKey}
        assignee={item.assignee}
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
    </>
  );
}
