import { useCallback, useEffect, useState } from "react";
import { useDocumentTitle } from "../../lib/useDocumentTitle";
import { useAdminAuth } from "../../lib/adminAuth";
import { adminRequest, type AdminStoreSettings } from "../../lib/adminApi";

const DOLLARS_PATTERN = /^\d+(?:\.\d{1,2})?$/;
const PERCENT_PATTERN = /^\d{1,3}(?:\.\d{1,2})?$/;

export function AdminSettingsPage() {
  useDocumentTitle("Store settings | Jerlia Admin", { noindex: true });
  const { csrfToken } = useAdminAuth();

  const [settings, setSettings] = useState<AdminStoreSettings | null>(null);
  const [shippingFeeDollars, setShippingFeeDollars] = useState("");
  const [importDutyPercent, setImportDutyPercent] = useState("");
  const [sellerLegalName, setSellerLegalName] = useState("");
  const [sellerAddress, setSellerAddress] = useState("");
  const [sellerGstin, setSellerGstin] = useState("");
  const [sellerIec, setSellerIec] = useState("");
  const [sellerLutReference, setSellerLutReference] = useState("");
  const [sellerCountryOfOrigin, setSellerCountryOfOrigin] = useState("India");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);

  const applyLoadedSettings = useCallback((loaded: AdminStoreSettings) => {
    setSettings(loaded);
    setShippingFeeDollars(loaded.shippingFeeDollars);
    setImportDutyPercent(loaded.importDutyPercent);
    setSellerLegalName(loaded.sellerLegalName ?? "");
    setSellerAddress(loaded.sellerAddress ?? "");
    setSellerGstin(loaded.sellerGstin ?? "");
    setSellerIec(loaded.sellerIec ?? "");
    setSellerLutReference(loaded.sellerLutReference ?? "");
    setSellerCountryOfOrigin(loaded.sellerCountryOfOrigin || "India");
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await adminRequest<{ settings: AdminStoreSettings }>("/api/admin/settings");
      applyLoadedSettings(res.settings);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Unable to load checkout settings.");
      setSettings(null);
    } finally {
      setLoading(false);
    }
  }, [applyLoadedSettings]);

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
    const origin = sellerCountryOfOrigin.trim();
    if (!origin) {
      setSaveError("Country of origin is required for export invoices.");
      return;
    }

    setSaving(true);
    try {
      const res = await adminRequest<{ settings: AdminStoreSettings }>("/api/admin/settings", {
        method: "PATCH",
        csrfToken,
        body: {
          shippingFeeDollars: shipping,
          importDutyPercent: duty,
          sellerLegalName: sellerLegalName.trim(),
          sellerAddress: sellerAddress.trim(),
          sellerGstin: sellerGstin.trim(),
          sellerIec: sellerIec.trim(),
          sellerLutReference: sellerLutReference.trim(),
          sellerCountryOfOrigin: origin,
        },
      });
      applyLoadedSettings(res.settings);
      setSavedMessage("Checkout and seller settings saved. New orders will use these amounts.");
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Unable to save checkout settings.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-3xl">
      <p className="text-xs tracking-wideish uppercase text-ink-500">Store</p>
      <h1 className="mt-2 font-serif text-4xl text-ink-900">Store settings</h1>
      <p className="mt-4 text-sm leading-7 text-ink-700">
        Set the flat shipping fee for US addresses, the import duty percentage included in every
        order, and the seller details printed on Indian export invoices. Checkout amounts are stored
        on each order when the customer checks out, and the server calculates the Razorpay amount
        from them.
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

            <div className="border-t border-line pt-6">
              <h2 className="font-serif text-2xl text-ink-900">Seller details for export invoices</h2>
              <p className="mt-2 text-sm leading-7 text-ink-700">
                Printed as the exporter on each paid order&apos;s Indian export invoice. Invoice
                download stays blocked until every field below is saved. This is not tax advice —
                check with your CA before using these invoices.
              </p>
              {settings && (
                <p
                  className={`mt-3 text-sm ${
                    settings.sellerDetailsComplete ? "text-emerald-800" : "text-amber-900"
                  }`}
                  role="status"
                >
                  {settings.sellerDetailsComplete
                    ? "Seller details are complete — export invoices can be downloaded."
                    : "Seller details are incomplete — export invoice downloads are blocked."}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="settings-seller-legal-name" className="block text-sm text-ink-900">
                Legal name
              </label>
              <input
                id="settings-seller-legal-name"
                name="sellerLegalName"
                type="text"
                autoComplete="organization"
                value={sellerLegalName}
                onChange={(e) => setSellerLegalName(e.target.value)}
                maxLength={200}
                className="mt-2 w-full border border-line bg-ivory-50 px-4 py-3 text-sm text-ink-900"
              />
            </div>

            <div>
              <label htmlFor="settings-seller-address" className="block text-sm text-ink-900">
                Business address
              </label>
              <textarea
                id="settings-seller-address"
                name="sellerAddress"
                rows={3}
                value={sellerAddress}
                onChange={(e) => setSellerAddress(e.target.value)}
                maxLength={500}
                className="mt-2 w-full border border-line bg-ivory-50 px-4 py-3 text-sm text-ink-900"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label htmlFor="settings-seller-gstin" className="block text-sm text-ink-900">
                  GSTIN
                </label>
                <input
                  id="settings-seller-gstin"
                  name="sellerGstin"
                  type="text"
                  value={sellerGstin}
                  onChange={(e) => setSellerGstin(e.target.value)}
                  maxLength={50}
                  className="mt-2 w-full border border-line bg-ivory-50 px-4 py-3 text-sm text-ink-900"
                />
              </div>
              <div>
                <label htmlFor="settings-seller-iec" className="block text-sm text-ink-900">
                  IEC
                </label>
                <input
                  id="settings-seller-iec"
                  name="sellerIec"
                  type="text"
                  value={sellerIec}
                  onChange={(e) => setSellerIec(e.target.value)}
                  maxLength={50}
                  className="mt-2 w-full border border-line bg-ivory-50 px-4 py-3 text-sm text-ink-900"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label htmlFor="settings-seller-lut" className="block text-sm text-ink-900">
                  LUT reference
                </label>
                <input
                  id="settings-seller-lut"
                  name="sellerLutReference"
                  type="text"
                  value={sellerLutReference}
                  onChange={(e) => setSellerLutReference(e.target.value)}
                  maxLength={100}
                  className="mt-2 w-full border border-line bg-ivory-50 px-4 py-3 text-sm text-ink-900"
                />
              </div>
              <div>
                <label htmlFor="settings-seller-origin" className="block text-sm text-ink-900">
                  Country of origin
                </label>
                <input
                  id="settings-seller-origin"
                  name="sellerCountryOfOrigin"
                  type="text"
                  value={sellerCountryOfOrigin}
                  onChange={(e) => setSellerCountryOfOrigin(e.target.value)}
                  maxLength={100}
                  className="mt-2 w-full border border-line bg-ivory-50 px-4 py-3 text-sm text-ink-900"
                />
              </div>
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
