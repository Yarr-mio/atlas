import { useApiSpec } from '@/editors/api-spec/hooks/api-spec-context';

/** 두 사람이 동시에 만들어 이름이 겹친 항목의 안내. 둘 다 남아 있어 사람이 정한다 */
export function DuplicateNotice({ id }: { id: string }) {
  const { duplicates } = useApiSpec();
  return duplicates.has(id) ? (
    <p
      role="alert"
      className="rounded-control bg-status-warning-bg px-3 py-2 text-body-sm text-status-warning-fg"
    >
      같은 이름의 항목이 또 있습니다. 하나를 지우거나 이름을 바꿔 주세요.
      내보내기에는 먼저 있던 것만 담깁니다.
    </p>
  ) : null;
}
