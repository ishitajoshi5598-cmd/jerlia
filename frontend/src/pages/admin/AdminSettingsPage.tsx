import { useCallback, useEffect, useState } from "react";
import { useDocumentTitle } from "../../lib/useDocumentTitle";
import { useAdminAuth } from "../../lib/adminAuth";
import { adminRequest, type AdminStoreSettings } from "../../lib/adminApi";

const DOLLARS_PATTERN = /^\d+(?:\.\d{1,2})?$/;
const PERCENT_PATTERN = /^\d{1,3}(?:\.\d{1,2})?$/;

export function AdminSettingsPage() {
  useDocumentTitle("Checkout settings | Jerlia Admin", { noindex: true });
  const { csrfToken } = useAdminAuth();

  const [settings, setSettings] = useState<AdminStoreSettings | null>(null);
  const [shippingFeeDollars, setShippingFeeDollars] = useState("");
  const [importDutyPercent, setImportDutyPercent] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await adminRequest<{ settings: AdminStoreSettings }>("/api/admin/settings");
      setSettings(res.settings);
      setShippingFeeDollars(res.settings.shippingFeeDollars);
      setImportDutyPercent(res.settings.importDutyPercent);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Unable to load checkout settings.");
      setSettings(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!csrfToken || saving) return;
    setSaveError(null);
    setSavedMessage(null);

    const shipping = shippingFeeDollars.trim();
    const duty = importDutyPercent.trim();
    if (!DOLLARS_PATTERN.test(shipping)) {
      setSaveError("Shipping fee must be a dollar amount with up to 2 decimals (for example 15.00).");
      return;
    }
    if (!PERCENT_PATTERN.test(duty) || Number(duty) > 100) {
      setSaveError("Import duty must be a percentage between 0 and 100 with up to 2 decimals.");
      return;
    }

    setSaving(true);
    try {
      const res = await adminRequest<{ settings: AdminStoreSettings }>("/api/admin/settings", {
        method: "PATCH",
        csrfToken,
        body: { shippingFeeDollars: shipping, importDutyPercent: duty },
      });
      setSettings(res.settings);
      setShippingFeeDollars(res.settings.shippingFeeDollars);
      setImportDutyPercent(res.settings.importDutyPercent);
      setSavedMessage("Checkout settings saved. New orders will use these amounts.");
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Unable to save checkout settings.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-3xl">
      <p className="text-xs tracking-wideish uppercase text-ink-500">Store</p>
      <h1 className="mt-2 font-serif text-4xl text-ink-900">Checkout settings</h1>
      <p className="mt-4 text-sm leading-7 text-ink-700">
        Set the flat shipping fee for US addresses and the import duty percentage included in every order.
        These amounts are stored on each order when the customer checks out, and the server calculates the
        Razorpay amount from them.
      </p>

      {loading && <p className="mt-8 text-sm text-ink-700">Loading checkout settings...</p>}

      {!loading && loadError && (
        <div className="mt-8 border border-line bg-ivory-100 p-6">
          <p className="text-sm text-ink-900">{loadError}</p>
          <button type="button" onClick={() => void load()} className="mt-3 text-sm text-emerald-800 underline underline-offset-4">
            Try again
          </button>
        </div>
      )}

      {!loading && !loadError && (
        <>
          <div
            className={`mt-8 border p-4 text-sm ${
              settings?.configured
                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                : "border-amber-300 bg-amber-50 text-amber-900"
            }`}
            role="status"
          >
            {settings?.configured ? (
              <>Checkout is active. Customers currently see {settings.shippingFeeDollars} USD shipping and {settings.importDutyPercent}% import duty.</>
            ) : (
              <>Checkout is disabled until these settings are saved for the first time. Both values start at zero; saving even zero values enables checkout.</>
            )}
          </div>

          <form onSubmit={onSubmit} noValidate className="mt-6 border border-line bg-ivory-100 p-6 space-y-6">
            <div>
              <label htmlFor="settings-shipping-fee" className="block text-sm text-ink-900">
                Flat US shipping fee (USD)
              </label>
              <input
                id="settings-shipping-fee"
                name="shippingFeeDollars"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={shippingFeeDollars}
                onChange={(e) => setShippingFeeDollars(e.target.value)}
                placeholder="0.00"
                className="mt-2 w-full sm:max-w-xs border border-line bg-ivory-50 px-4 py-3 text-sm text-ink-900"
              />
              <p className="mt-2 text-xs text-ink-500">Flat fee added once per order. Enter 0.00 for free shipping.</p>
            </div>

            <div>
              <label htmlFor="settings-import-duty" className="block text-sm text-ink-900">
                US import duty (% of merchandise subtotal)
              </label>
              <input
                id="settings-import-duty"
                name="importDutyPercent"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={importDutyPercent}
                onChange={(e) => setImportDutyPercent(e.target.value)}
                placeholder="0.00"
                className="mt-2 w-full sm:max-w-xs border border-line bg-ivory-50 px-4 py-3 text-sm text-ink-900"
              />
              <p className="mt-2 text-xs text-ink-500">
                Up to 2 decimals, 0 to 100. Shown to customers as &ldquo;US import duties included&rdquo;.
              </p>
            </div>

            {saveError && (
              <p className="text-sm text-red-800" role="alert">{saveError}</p>
            )}
            {savedMessage && (
              <p className="text-sm text-emerald-800" role="status">{savedMessage}</p>
            )}

            <div className="flex flex-wrap items-center gap-4">
              <button
                type="submit"
                disabled={saving || !csrfToken}
                className="inline-flex items-center justify-center px-6 py-3 text-sm tracking-wide bg-emerald-800 text-ivory-50 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {saving ? "Saving..." : "Save settings"}
              </button>
              {settings && (
                <span className="text-xs text-ink-500">
                  {settings.configured ? (
                    <>
                      Last saved {new Date(settings.updatedAt).toLocaleString("en-US", {
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                        hour: "numeric",
                        minute: "2-digit",
                      })}
                    </>
                  ) : (
                    "Never saved"
                  )}
                </span>
              )}
            </div>
          </form>
        </>
      )}
    </div>
  );
}
