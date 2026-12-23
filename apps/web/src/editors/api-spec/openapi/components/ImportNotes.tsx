import type { OpenApiNote } from '@polaris/doc-model';
import { NOTE_LABEL } from '@/editors/api-spec/openapi/lib/note-labels';

const PLACE_SEPARATOR = ', ';

/** 파일에는 있지만 명세에 담지 못했거나 바꿔 담는 것. 조용히 빠뜨리지 않게 보인다 */
export function ImportNotes({ notes }: { notes: readonly OpenApiNote[] }) {
  return notes.length === 0 ? null : (
    <section
      aria-label="그대로 담지 못하는 것"
      className="flex flex-col gap-1 rounded-control bg-status-warning-bg px-3 py-2 text-body-sm text-status-warning-fg"
    >
      <h3 className="font-medium">그대로 담지 못하는 것</h3>
      <ul className="flex max-h-40 flex-col gap-1 overflow-y-auto">
        {notes.map(({ kind, count, places }) => (
          <li key={kind}>
            {NOTE_LABEL[kind]} {count}개
            <span className="block text-caption break-all">
              {places.join(PLACE_SEPARATOR)}
              {count > places.length && ` 그 밖에 ${count - places.length}곳`}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
