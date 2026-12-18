import { DELETED_LABEL } from '@/editors/links/lib/link-labels';

/** 지운 항목 표시(TR-5): "삭제된 항목"과 그 아래 마지막 "코드 · 이름" */
export function DeletedName({ name }: { name: string }) {
  return (
    <>
      <p className="text-body-sm text-text-tertiary">{DELETED_LABEL}</p>
      {name !== '' && <p className="text-caption text-text-tertiary">{name}</p>}
    </>
  );
}
