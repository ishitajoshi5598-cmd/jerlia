import { Link, type LinkProps } from "react-router-dom";

type Props = LinkProps & { variant?: "primary" | "secondary"; className?: string };

export function LinkButton({ variant = "primary", className = "", ...props }: Props) {
  const base =
    "inline-flex items-center justify-center px-6 py-3 text-sm tracking-wide transition-colors duration-150";
  const styles =
    variant === "primary"
      ? "bg-emerald-800 text-ivory-50 hover:bg-emerald-700"
      : "border border-ink-900 text-ink-900 hover:bg-ivory-100";
  return <Link className={`${base} ${styles} ${className}`} {...props} />;
}
