export interface TeamMarkProps {
  name: string;
}

export function TeamMark({ name }: TeamMarkProps) {
  return (
    <span
      aria-hidden
      className="inline-flex size-6 shrink-0 items-center justify-center rounded-sm bg-surface-inverse text-caption font-medium text-text-inverse"
    >
      {name.trim().charAt(0).toUpperCase()}
    </span>
  );
}
