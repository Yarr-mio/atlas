export interface CheckRowProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

/** 고르기 창 아래의 켜고 끄는 줄(배열 · null 허용) */
export function CheckRow({ label, checked, onChange }: CheckRowProps) {
  return (
    <label className="flex h-8 items-center gap-2 border-t border-border-subtle px-2 text-body-sm text-text">
      <input
        type="checkbox"
        className="size-4 accent-accent"
        checked={checked}
        onChange={(event) => onChange(event.currentTarget.checked)}
      />
      {label}
    </label>
  );
}
