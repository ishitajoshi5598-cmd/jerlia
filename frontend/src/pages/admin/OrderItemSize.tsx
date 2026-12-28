import { useState } from "react";
import { useAdminAuth } from "../../lib/adminAuth";
import { adminConfirmRingSize, type AdminOrderDetail } from "../../lib/adminApi";
import { describeSize } from "../../lib/categories";
import { isSizeToConfirm } from "../../lib/ringSize";

/**
 * The size or length of an ordered piece, or a way to fill in a ring size
 * when the customer chose to confirm it later. Earrings show nothing.
 */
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

  const sizeType = item.sizeType ?? "RING";
  const sizeText = item.sizeText ?? describeSize(sizeType, item.ringSize);
  const sizeLabel = item.sizeLabel ?? (sizeType === "CHAIN_LENGTH" ? "Chain length" : "Ring size");

  if (sizeType !== "RING" || !isSizeToConfirm(item.ringSize)) {
    return <>{sizeText ?? ""}</>;
  }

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
          aria-label={`${sizeLabel} for ${item.productName}`}
          value={variantId}
          onChange={(event) => setVariantId(event.target.value)}
          className="min-h-[44px] border border-line bg-white px-2 text-sm text-midnight"
        >
          <option value="">{sizeLabel === "Ring size" ? "Size" : sizeLabel}</option>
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
