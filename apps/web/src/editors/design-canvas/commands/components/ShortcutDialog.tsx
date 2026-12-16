import { useMemo } from 'react';
import { isMacPlatform } from '@/editors/design-canvas/commands/lib/command-keys';
import {
  commandSections,
  mouseSection,
  selectionSection,
  type ShortcutSection,
  toolSection,
} from '@/editors/design-canvas/commands/lib/shortcut-table';
import { Dialog } from '@/ui';

function Section({ section }: { section: ShortcutSection }) {
  return (
    <section aria-label={section.title} className="flex flex-col gap-1">
      <h3 className="text-body-sm font-semibold text-text">{section.title}</h3>
      <table className="w-full text-body-sm">
        <tbody>
          {section.rows.map((row) => (
            <tr key={row.label} className="h-7">
              <th
                scope="row"
                className="text-left font-normal text-text-secondary"
              >
                {row.label}
              </th>
              <td className="text-right">
                <kbd className="font-sans text-caption text-text">
                  {row.keys}
                </kbd>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

/** 단축키 표(CV-27 · CV+5): 운영체제에 맞는 키 글자로 편집 명령 · 도구 · 고르기 · 마우스 조작 */
export function ShortcutDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const sections = useMemo(() => {
    const mac = isMacPlatform();
    return [
      ...commandSections(mac),
      toolSection(mac),
      selectionSection(mac),
      mouseSection(mac),
    ];
  }, []);
  return (
    <Dialog open={open} onClose={onClose} title="단축키" size="large">
      <div className="grid max-h-[70vh] grid-cols-2 gap-x-8 gap-y-5 overflow-y-auto">
        {sections.map((section) => (
          <Section key={section.title} section={section} />
        ))}
      </div>
    </Dialog>
  );
}
