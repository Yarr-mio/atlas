import { FileCode2, Layers, Plus } from 'lucide-react';
import type { ReactNode } from 'react';
import { PLANNING_KIND_ICON } from '@/features/app-shell';
import type {
  EntryIcon,
  PaletteCommand,
} from '@/features/search/lib/palette-entries';

const COMMAND_ICON: Readonly<Record<PaletteCommand, ReactNode>> = {
  projects: <Layers aria-hidden />,
  'new-project': <Plus aria-hidden />,
};

export function EntryIconView({ icon }: { icon: EntryIcon }) {
  if ('planning' in icon) {
    return PLANNING_KIND_ICON[icon.planning];
  }
  return 'command' in icon ? (
    COMMAND_ICON[icon.command]
  ) : (
    <FileCode2 aria-hidden />
  );
}
