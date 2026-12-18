import { useCallback, useEffect, useState } from "react";
import { useDocumentTitle } from "../../lib/useDocumentTitle";
import { useAdminAuth } from "../../lib/adminAuth";
import { adminRequest, type AdminStoreSettings, type AdminTrustItem } from "../../lib/adminApi";
import type { TrustIcon } from "../../lib/checkoutApi";

const DOLLARS_PATTERN = /^\d+(?:\.\d{1,2})?$/;
const PERCENT_PATTERN = /^\d{1,3}(?:\.\d{1,2})?$/;

const TRUST_ICON_OPTIONS: { value: TrustIcon; label: string }[] = [
  { value: "shield", label: "Shield" },
  { value: "receipt", label: "Receipt" },
  { value: "hand", label: "Hand" },
  { value: "lock", label: "Lock" },
  { value: "truck", label: "Truck" },
  { value: "gem", label: "Gem" },
];

const DEFAULT_TRUST_ITEMS: AdminTrustItem[] = [
  { icon: "shield", label: "Insured shipping to the USA", enabled: true },
  { icon: "receipt", label: "Duties included at checkout", enabled: true },
  { icon: "hand", label: "Handcrafted in India", enabled: true },
  { icon: "lock", label: "Secure payment", enabled: true },
];

const DEFAULT_RETURNS_LINE = "Easy returns – see our Returns policy";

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
  const [engravingPriceDollars, setEngravingPriceDollars] = useState("");
  const [trustItems, setTrustItems] = useState<AdminTrustItem[]>(DEFAULT_TRUST_ITEMS);
  const [returnsLineText, setReturnsLineText] = useState(DEFAULT_RETURNS_LINE);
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
    setEngravingPriceDollars(loaded.engravingPriceDollars ?? "0.00");
    setTrustItems(
      Array.isArray(loaded.trustItems) && loaded.trustItems.length === 4
        ? loaded.trustItems.map((item) => ({ ...item }))
        : DEFAULT_TRUST_ITEMS.map((item) => ({ ...item }))
    );
    setReturnsLineText(loaded.returnsLineText || DEFAULT_RETURNS_LINE);
  }, []);

  function updateTrustItem(index: number, patch: Partial<AdminTrustItem>) {
    setTrustItems((prev) => prev.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  }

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
    const engraving = engravingPriceDollars.trim();
    if (!DOLLARS_PATTERN.test(engraving)) {
      setSaveError("Engraving price must be a dollar amount with up to 2 decimals (for example 0.00).");
      return;
    }
    if (trustItems.some((item) => item.label.trim().length === 0)) {
      setSaveError("Every trust row item needs a label.");
      return;
    }
    if (trustItems.some((item) => item.label.trim().length > 80)) {
      setSaveError("Trust row labels must be 80 characters or fewer.");
      return;
    }
    const returnsLine = returnsLineText.trim();
    if (!returnsLine) {
      setSaveError("Returns line text is required.");
      return;
    }
    if (returnsLine.length > 200) {
      setSaveError("Returns line text must be 200 characters or fewer.");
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
          engravingPriceDollars: engraving,
          trustItems: trustItems.map((item) => ({
            icon: item.icon,
            label: item.label.trim(),
            enabled: item.enabled,
          })),
          returnsLineText: returnsLine,
        },
      });
      applyLoadedSettings(res.settings);
      setSavedMessage("Store settings saved. New orders and product pages will use these values.");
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
              <h2 className="font-serif text-2xl text-ink-900">Product page configurator</h2>
              <p className="mt-2 text-sm leading-7 text-ink-700">
                These settings appear on every ring page: optional engraving price, the four-item trust
                row and the returns line under the add-to-bag buttons.
              </p>

              <div className="mt-5 space-y-6">
                <div>
                  <label htmlFor="settings-engraving-price" className="block text-sm text-ink-900">
                    Engraving price per ring (USD)
                  </label>
                  <input
                    id="settings-engraving-price"
                    name="engravingPriceDollars"
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    value={engravingPriceDollars}
                    onChange={(e) => setEngravingPriceDollars(e.target.value)}
                    placeholder="0.00"
                    className="mt-2 w-full sm:max-w-xs border border-line bg-ivory-50 px-4 py-3 text-sm text-ink-900"
                  />
                  <p className="mt-2 text-xs text-ink-500">
                    Added once per ring when the customer enters engraving text. Enter 0.00 for complimentary engraving.
                  </p>
                </div>

                <div>
                  <label htmlFor="settings-returns-line" className="block text-sm text-ink-900">
                    Returns line
                  </label>
                  <input
                    id="settings-returns-line"
                    name="returnsLineText"
                    type="text"
                    value={returnsLineText}
                    onChange={(e) => setReturnsLineText(e.target.value)}
                    maxLength={200}
                    className="mt-2 w-full border border-line bg-ivory-50 px-4 py-3 text-sm text-ink-900"
                  />
                  <p className="mt-2 text-xs text-ink-500">
                    Shown on ring pages and links to your Returns page. Up to 200 characters.
                  </p>
                </div>

                <div>
                  <p className="text-sm text-ink-900">Trust row (4 items)</p>
                  <p className="mt-1 text-xs text-ink-500">
                    Choose an icon, write a short factual label and switch each item on or off. Avoid unverified claims.
                  </p>
                  <div className="mt-3 space-y-4">
                    {trustItems.map((item, index) => (
                      <div key={index} className="border border-line bg-ivory-50 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <p className="text-xs font-medium uppercase tracking-wideish text-ink-500">
                            Item {index + 1}
                          </p>
                          <label className="inline-flex min-h-[44px] items-center gap-2 text-sm text-ink-900">
                            <input
                              id={`trust-item-${index}-enabled`}
                              type="checkbox"
                              checked={item.enabled}
                              onChange={(e) => updateTrustItem(index, { enabled: e.target.checked })}
                            />
                            Show on product page
                          </label>
                        </div>
                        <div className="mt-2 grid grid-cols-1 gap-4 sm:grid-cols-[10rem_1fr]">
                          <div>
                            <label htmlFor={`trust-item-${index}-icon`} className="block text-xs text-ink-700">
                              Icon
                            </label>
                            <select
                              id={`trust-item-${index}-icon`}
                              value={item.icon}
                              onChange={(e) => updateTrustItem(index, { icon: e.target.value as TrustIcon })}
                              className="mt-1 min-h-[44px] w-full border border-line bg-paper px-3 py-2 text-sm text-ink-900"
                            >
                              {TRUST_ICON_OPTIONS.map((option) => (
                                <option key={option.value} value={option.value}>
                                  {option.label}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label htmlFor={`trust-item-${index}-label`} className="block text-xs text-ink-700">
                              Label
                            </label>
                            <input
                              id={`trust-item-${index}-label`}
                              type="text"
                              value={item.label}
                              onChange={(e) => updateTrustItem(index, { label: e.target.value })}
                              maxLength={80}
                              className="mt-1 min-h-[44px] w-full border border-line bg-paper px-3 py-2 text-sm text-ink-900"
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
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
