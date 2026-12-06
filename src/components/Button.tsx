import Link from "next/link";
import type { ReactNode } from "react";

const variants = {
  ink: "bg-ink text-paper hover:text-paper",
  paper: "bg-paper text-ink border border-ink/15",
  accent: "bg-accent text-ink hover:text-ink",
} as const;

export function Button({
  href,
  variant = "ink",
  children,
  className = "",
  ...rest
}: {
  href?: string;
  variant?: keyof typeof variants;
  children: ReactNode;
  className?: string;
} & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "className">) {
  const classes = `btn inline-flex h-11 items-center gap-2 rounded-full px-5 text-sm font-semibold ${variants[variant]} ${className}`;
  if (href !== undefined) {
    // Next's <Link> applies the base path to internal hrefs.
    return (
      <Link href={href} className={classes}>
        {children}
      </Link>
    );
  }
  return (
    <button type="button" className={classes} {...rest}>
      {children}
    </button>
  );
}
