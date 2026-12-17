import { Layers, Plus } from 'lucide-react';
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
  return 'planning' in icon
    ? PLANNING_KIND_ICON[icon.planning]
    : COMMAND_ICON[icon.command];
}
