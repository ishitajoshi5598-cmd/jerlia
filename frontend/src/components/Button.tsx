type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary";
};

export function Button({ variant = "primary", className = "", ...props }: ButtonProps) {
  const styles = variant === "primary" ? "btn-primary" : "btn-secondary";
  return <button className={`${styles} ${className}`} {...props} />;
}
