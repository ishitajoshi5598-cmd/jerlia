import { Link, type LinkProps } from "react-router";

type Props = LinkProps & { variant?: "primary" | "secondary"; className?: string };

export function LinkButton({ variant = "primary", className = "", ...props }: Props) {
  const styles = variant === "primary" ? "btn-primary" : "btn-secondary";
  return <Link className={`${styles} ${className}`} {...props} />;
}
