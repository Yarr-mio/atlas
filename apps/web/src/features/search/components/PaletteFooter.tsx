import type { ReactNode } from 'react';

export function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="rounded-sm bg-surface-muted px-1.5 font-sans text-caption text-text-secondary">
      {children}
    </kbd>
  );
}

function Hint({ keys, label }: { keys: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5 text-caption text-text-tertiary">
      <Kbd>{keys}</Kbd>
      {label}
    </span>
  );
}

export function PaletteFooter() {
  return (
    <footer className="flex h-9 items-center gap-3.5 border-t border-border-subtle bg-surface-subtle px-4">
      <Hint keys="↑↓" label="이동" />
      <Hint keys="Enter" label="열기" />
    </footer>
  );
}
