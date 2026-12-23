type Props = {
  id: string;
  value: number;
  stock: number;
  disabled?: boolean;
  onChange: (quantity: number) => void;
  maxQuantity?: number;
};

/**
 * Quantity selector for cart lines.
 *
 * The saved quantity is always shown, even when it is above the current stock
 * or above the per-order limit. Only quantities that can actually be bought are
 * offered as selectable options; choosing one updates the cart immediately.
 */
export function CartQuantitySelect({
  id,
  value,
  stock,
  disabled = false,
  onChange,
  maxQuantity = 10,
}: Props) {
  const available = Math.max(0, Math.min(stock, maxQuantity));
  const options = Array.from({ length: available }, (_, i) => i + 1);
  const showSavedQuantity = value > available;

  const savedLabel =
    stock <= 0
      ? `${value} (out of stock)`
      : value > maxQuantity && stock > maxQuantity
        ? `${value} (max ${maxQuantity} per order)`
        : `${value} (only ${stock} in stock)`;

  return (
    <select
      id={id}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="min-h-[44px] border border-line bg-paper px-3 py-2 text-sm text-midnight disabled:opacity-50"
      disabled={disabled || available === 0}
    >
      {showSavedQuantity && (
        <option value={value} disabled>
          {savedLabel}
        </option>
      )}
      {options.map((n) => (
        <option key={n} value={n}>
          {n}
        </option>
      ))}
    </select>
  );
}
