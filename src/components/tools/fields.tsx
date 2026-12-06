import type { ReactNode } from "react";

export const INPUT =
  "h-12 w-full rounded-2xl border border-ink/15 bg-white px-4 text-[17px] text-ink";

// A visibly labelled form field shared by the calculators.
export function Field({
  id,
  label,
  hint,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-[15px] font-semibold">
        {label}
      </label>
      {children}
      {hint ? <p className="text-[13px] text-muted">{hint}</p> : null}
    </div>
  );
}
