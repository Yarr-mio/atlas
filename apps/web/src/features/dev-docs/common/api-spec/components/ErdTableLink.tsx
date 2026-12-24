import { selectErd } from '@polaris/doc-model';
import { DevDocKind } from '@polaris/schema';
import { Link } from '@tanstack/react-router';
import type { ErdLinkProps } from '@/editors/api-spec';
import {
  useDevDocHead,
  useDevDocTree,
} from '@/features/dev-docs/hooks/use-dev-docs';
import { devDocLink, type DevDocsParams } from '@/features/dev-docs/lib/links';
import { useCollabReader, useDocSelector } from '@/shared/collab';
import { Badge, cx, Select } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';

type ErdTableLinkProps = DevDocsParams &
  ErdLinkProps & {
    /** 협업 서버 주소. 기본은 같은 출처 API(테스트가 바꾼다) */
    collabUrl?: string;
  };

const NO_TABLE = '';

/** 공용 스키마와 ERD 테이블 잇기(D12-2 `ERD 연결`). 같은 프로젝트의 ERD 문서를 곁에서 읽는다 */
export function ErdTableLink({ ws, projectKey, ...link }: ErdTableLinkProps) {
  const { data: tree } = useDevDocTree(ws, projectKey);
  const erd = tree?.common.find(({ kind }) => kind === DevDocKind.enum.erd);
  return erd ? (
    <ErdDocLink ws={ws} projectKey={projectKey} erdDocId={erd.id} {...link} />
  ) : null;
}

type ErdDocLinkProps = ErdTableLinkProps & { erdDocId: string };

function ErdDocLink({ erdDocId, ...props }: ErdDocLinkProps) {
  const { data: head } = useDevDocHead(props.ws, props.projectKey, erdDocId);
  const documentId = head?.documents.structured;
  return documentId ? (
    <TableSelect {...props} erdDocId={erdDocId} documentId={documentId} />
  ) : null;
}

function TableSelect({
  ws,
  projectKey,
  erdDocId,
  documentId,
  tableId,
  onChange,
  collabUrl,
}: ErdDocLinkProps & { documentId: string }) {
  const { doc, synced } = useCollabReader(documentId, collabUrl);
  const { tables } = useDocSelector(doc, selectErd);
  const linked = tables.find(({ id }) => id === tableId);
  const options = [
    { value: NO_TABLE, label: '연결 안 함' },
    ...tables.map(({ id, name }) => ({ value: id, label: name })),
  ];
  return !synced ? null : (
    <div className="flex items-center gap-2">
      {linked && (
        <Link
          {...devDocLink({ ws, projectKey }, erdDocId)}
          search={{ heading: linked.name }}
          className={cx('flex rounded-full', FOCUS_RING)}
        >
          <Badge tone="review" className="px-2">
            테이블 {linked.name}
          </Badge>
        </Link>
      )}
      <Select
        label="ERD 테이블"
        hideLabel
        size="sm"
        className="w-fit"
        placeholder="지워진 테이블"
        value={tableId ?? NO_TABLE}
        options={options}
        onChange={(id) => onChange(id === NO_TABLE ? null : id)}
      />
    </div>
  );
}
