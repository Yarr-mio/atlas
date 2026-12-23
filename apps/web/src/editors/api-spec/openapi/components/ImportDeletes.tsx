import type { ApiImportPlan } from '@polaris/doc-model';
import { deleteLines } from '@/editors/api-spec/openapi/lib/import-lines';

/** 지워지는 것(CM-9 미리보기). 맨 앞에, 많아도 줄이지 않고 모두 보인다 */
export function ImportDeletes({ plan }: { plan: ApiImportPlan }) {
  const lines = deleteLines(plan);
  return lines.length === 0 ? null : (
    <section aria-label="지울 항목">
      <h3 className="pb-1 text-caption font-medium text-text-danger">
        지울 항목 {lines.length}
      </h3>
      <ul className="flex flex-col gap-1">
        {lines.map(({ name, what, users }, index) => (
          <li key={index} className="flex min-w-0 gap-2 text-body-sm">
            <span className="min-w-0 font-mono break-all">{name}</span>
            <span className="shrink-0 text-text-tertiary">{what}</span>
            {users > 0 && (
              <span className="shrink-0 text-text-danger">
                쓰는 곳 {users}곳의 연결이 끊김
              </span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
