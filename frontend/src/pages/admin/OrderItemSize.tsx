import { useState } from "react";
import { useAdminAuth } from "../../lib/adminAuth";
import { adminConfirmRingSize, type AdminOrderDetail } from "../../lib/adminApi";
import { isSizeToConfirm } from "../../lib/ringSize";

/** The size of an ordered ring, or a way to fill it in when it came without one. */
export function OrderItemSize({
  order,
  item,
  onUpdated,
}: {
  order: AdminOrderDetail;
  item: AdminOrderDetail["items"][number];
  onUpdated: (order: AdminOrderDetail) => void;
}) {
  const { csrfToken } = useAdminAuth();
  const [variantId, setVariantId] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isSizeToConfirm(item.ringSize)) return <>{item.ringSize}</>;

  async function save() {
    if (!variantId) return setError("Choose a size.");
    if (!csrfToken) return setError("Your session is not ready. Reload the page and try again.");
    setSaving(true);
    setError(null);
    try {
      onUpdated(
        await adminConfirmRingSize(
          order.orderNumber,
          item.id,
          { variantId: Number(variantId), version: order.version },
          csrfToken,
        ),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save the size.");
    } finally {
      setSaving(false);
    }
  }

  const sizes = [...item.product.variants].sort((a, b) => Number(a.ringSize) - Number(b.ringSize));
  return (
    <div className="min-w-[11rem]">
      <p className="font-medium text-midnight">Not chosen yet</p>
      <p className="mt-1 text-xs leading-5">Ask the customer, then set it here.</p>
      <div className="mt-2 flex gap-2">
        <select
          aria-label={`Ring size for ${item.productName}`}
          value={variantId}
          onChange={(event) => setVariantId(event.target.value)}
          className="min-h-[44px] border border-line bg-white px-2 text-sm text-midnight"
        >
          <option value="">Size</option>
          {sizes.map((size) => (
            <option key={size.id} value={size.id}>
              {size.ringSize}
            </option>
          ))}
        </select>
        <button
          type="button"
          disabled={saving}
          onClick={() => void save()}
          className="admin-btn-secondary"
        >
          {saving ? "Saving…" : "Set size"}
        </button>
      </div>
      {error ? (
        <p role="alert" className="mt-2 text-xs text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
