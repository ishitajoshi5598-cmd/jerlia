type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary";
};

export function Button({ variant = "primary", className = "", ...props }: ButtonProps) {
  const base =
    "inline-flex items-center justify-center px-6 py-3 text-sm tracking-wide transition-colors duration-150 disabled:opacity-50 disabled:cursor-not-allowed";
  const styles =
    variant === "primary"
      ? "bg-emerald-800 text-ivory-50 hover:bg-emerald-700"
      : "border border-ink-900 text-ink-900 hover:bg-ivory-100";
  return <button className={`${base} ${styles} ${className}`} {...props} />;
}
