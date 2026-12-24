import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { useDocumentTitle } from "../../lib/useDocumentTitle";
import { ResponsiveImage } from "../../components/ResponsiveImage";
import { useAdminAuth } from "../../lib/adminAuth";
import { useUnsavedChanges } from "../../lib/adminLeave";
import {
  adminRequest,
  adminUploadImage,
  type AdminStoreSettings,
  type AdminTrustItem,
} from "../../lib/adminApi";
import type { TrustIcon } from "../../lib/checkoutApi";
import {
  DEFAULT_ADMIN_RING_PAGE_SECTIONS,
  RING_BOX_ICON_OPTIONS,
  type AdminRingPageSections,
  type RingBoxIcon,
  type RingBoxItem,
} from "../../lib/ringPageTypes";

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
  { icon: "receipt", label: "Duties shown at checkout", enabled: true },
  { icon: "hand", label: "Handcrafted in India", enabled: true },
  { icon: "lock", label: "Secure payment", enabled: true },
];

function cloneRingSections(value: AdminRingPageSections): AdminRingPageSections {
  return {
    promise: { ...value.promise, boxItems: value.promise.boxItems.map((item) => ({ ...item })) },
    timeline: { ...value.timeline, steps: value.timeline.steps.map((step) => ({ ...step })) },
  };
}

const DEFAULT_RETURNS_LINE = "See our Returns policy";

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
  const [ringSections, setRingSections] = useState<AdminRingPageSections>(() =>
    cloneRingSections(DEFAULT_ADMIN_RING_PAGE_SECTIONS)
  );
  const [ringImageUploading, setRingImageUploading] = useState(false);
  const [ringImageError, setRingImageError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const clearLeaveGuard = useUnsavedChanges(
    {
      shippingFeeDollars,
      importDutyPercent,
      sellerLegalName,
      sellerAddress,
      sellerGstin,
      sellerIec,
      sellerLutReference,
      sellerCountryOfOrigin,
      engravingPriceDollars,
      trustItems,
      returnsLineText,
      ringSections,
    },
    settings !== null
  );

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
    setRingSections(
      cloneRingSections(loaded.ringPageSections ?? DEFAULT_ADMIN_RING_PAGE_SECTIONS)
    );
  }, []);

  function updateTrustItem(index: number, patch: Partial<AdminTrustItem>) {
    setTrustItems((prev) => prev.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  }

  function updatePromise(patch: Partial<AdminRingPageSections["promise"]>) {
    setRingSections((prev) => ({ ...prev, promise: { ...prev.promise, ...patch } }));
  }

  function updatePromiseBoxItems(updater: (items: RingBoxItem[]) => RingBoxItem[]) {
    setRingSections((prev) => ({
      ...prev,
      promise: { ...prev.promise, boxItems: updater(prev.promise.boxItems) },
    }));
  }

  function updateBoxItem(index: number, patch: Partial<RingBoxItem>) {
    updatePromiseBoxItems((items) => items.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  }

  function addBoxItem() {
    updatePromiseBoxItems((items) => {
      if (items.length >= 6) return items;
      const used = new Set(items.map((item) => item.icon));
      const nextIcon = RING_BOX_ICON_OPTIONS.find((option) => !used.has(option.value));
      if (!nextIcon) return items;
      return [...items, { icon: nextIcon.value, label: nextIcon.label, enabled: false }];
    });
  }

  function removeBoxItem(index: number) {
    updatePromiseBoxItems((items) => items.filter((_, i) => i !== index));
  }

  function updateTimeline(patch: Partial<AdminRingPageSections["timeline"]>) {
    setRingSections((prev) => ({ ...prev, timeline: { ...prev.timeline, ...patch } }));
  }

  function updateTimelineStep(index: number, patch: Partial<AdminRingPageSections["timeline"]["steps"][number]>) {
    updateTimeline({
      steps: ringSections.timeline.steps.map((step, i) => (i === index ? { ...step, ...patch } : step)),
    });
  }

  async function onRingImageChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !csrfToken) return;
    setRingImageError(null);
    if (file.size > 5 * 1024 * 1024) {
      setRingImageError("Image must be 5 MB or smaller.");
      return;
    }
    setRingImageUploading(true);
    try {
      const uploaded = await adminUploadImage(file, csrfToken);
      updatePromise({ imageUrl: uploaded.url });
    } catch (err) {
      setRingImageError(err instanceof Error ? err.message : "Unable to upload image.");
    } finally {
      setRingImageUploading(false);
    }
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

    const promise = ringSections.promise;
    if (!promise.label.trim()) {
      setSaveError("Ring page label is required.");
      return;
    }
    if (!promise.heading.trim()) {
      setSaveError("Ring page heading is required.");
      return;
    }
    if (!promise.text.trim()) {
      setSaveError("Ring page text is required.");
      return;
    }
    if (promise.caption.length > 200) {
      setSaveError("Ring page image caption must be 200 characters or fewer.");
      return;
    }
    if (promise.boxItems.length > 6) {
      setSaveError("You can show up to 6 box items.");
      return;
    }
    if (promise.boxItems.some((item) => !item.label.trim())) {
      setSaveError("Every box item needs a label.");
      return;
    }
    if (new Set(promise.boxItems.map((item) => item.icon)).size !== promise.boxItems.length) {
      setSaveError("Each box icon can only be used once.");
      return;
    }
    const timeline = ringSections.timeline;
    if (timeline.steps.length !== 4) {
      setSaveError("The timeline must have four steps.");
      return;
    }
    if (timeline.steps.some((step) => !step.timing.trim() || !step.title.trim() || !step.text.trim())) {
      setSaveError("Every timeline step needs timing, a title and a line of text.");
      return;
    }
    if (!timeline.deliveryDaysText.trim()) {
      setSaveError("Delivery estimate text is required.");
      return;
    }
    const defaultDispatch = String(timeline.defaultDispatchDays).trim();
    if (!/^\d+$/.test(defaultDispatch) || Number(defaultDispatch) < 1 || Number(defaultDispatch) > 90) {
      setSaveError("Default dispatch days must be a whole number from 1 to 90.");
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
          ringPageSections: {
            promise: {
              imageUrl: promise.imageUrl,
              caption: promise.caption.trim(),
              label: promise.label.trim(),
              heading: promise.heading.trim(),
              text: promise.text.trim(),
              boxItems: promise.boxItems.map((item) => ({
                icon: item.icon,
                label: item.label.trim(),
                enabled: item.enabled,
              })),
            },
            timeline: {
              steps: timeline.steps.map((step) => ({
                timing: step.timing.trim(),
                title: step.title.trim(),
                text: step.text.trim(),
              })),
              deliveryDaysText: timeline.deliveryDaysText.trim(),
              defaultDispatchDays: Number(defaultDispatch),
            },
          },
        },
      });
      applyLoadedSettings(res.settings);
      setSavedMessage("Store settings saved. New orders and product pages will use these values.");
      clearLeaveGuard();
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Unable to save checkout settings.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-3xl">
      <p className="text-[13px] text-stone">Store</p>
      <h1 className="mt-2 font-serif text-4xl text-midnight">Store settings</h1>
      <p className="mt-4 text-sm leading-7 text-midnight">
        Set the flat shipping fee for US addresses, the import duty percentage included in every
        order, and the seller details printed on Indian export invoices. Checkout amounts are stored
        on each order when the customer checks out, and the server calculates the Razorpay amount
        from them.
      </p>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border border-line bg-paper p-5">
        <div>
          <h2 className="font-serif text-2xl text-midnight">Pages</h2>
          <p className="mt-1 text-sm text-midnight">Add your own pages to the shop.</p>
        </div>
        <Link to="/admin/settings/pages" className="admin-btn-secondary">
          Manage pages
        </Link>
      </div>

      {loading && <p className="mt-8 text-sm text-midnight">Loading checkout settings…</p>}

      {!loading && loadError && (
        <div className="mt-8 border border-line bg-paper p-6">
          <p className="text-sm text-midnight">{loadError}</p>
          <button type="button" onClick={() => void load()} className="mt-3 text-sm text-midnight underline underline-offset-4">
            Try again
          </button>
        </div>
      )}

      {!loading && !loadError && (
        <>
          <div
            className={`mt-8 border p-4 text-sm ${
              settings?.configured
                ? "border-line bg-mist text-midnight"
                : "border-champagne bg-champagne/25 text-midnight"
            }`}
            role="status"
          >
            {settings?.configured ? (
              <>Checkout is active. Customers currently see {settings.shippingFeeDollars} USD shipping and {settings.importDutyPercent}% import duty.</>
            ) : (
              <>Checkout is disabled until these settings are saved for the first time. Both values start at zero; saving even zero values enables checkout.</>
            )}
          </div>

          <form onSubmit={onSubmit} noValidate className="mt-6 border border-line bg-paper p-6 space-y-6">
            <div>
              <label htmlFor="settings-shipping-fee" className="block text-sm text-midnight">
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
                className="mt-2 w-full sm:max-w-xs border border-line bg-white px-4 py-3 text-sm text-midnight"
              />
              <p className="mt-2 text-xs text-stone">Flat fee added once per order. Enter 0.00 for free shipping.</p>
            </div>

            <div>
              <label htmlFor="settings-import-duty" className="block text-sm text-midnight">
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
                className="mt-2 w-full sm:max-w-xs border border-line bg-white px-4 py-3 text-sm text-midnight"
              />
              <p className="mt-2 text-xs text-stone">
                Up to 2 decimals, 0 to 100. Shown to customers as &ldquo;US import duties included&rdquo;.
              </p>
            </div>

            <div className="border-t border-line pt-6">
              <h2 className="font-serif text-2xl text-midnight">Product page configurator</h2>
              <p className="mt-2 text-sm leading-7 text-midnight">
                These settings appear on every ring page: optional engraving price, the four-item trust
                row and the returns line under the add-to-bag buttons.
              </p>

              <div className="mt-5 space-y-6">
                <div>
                  <label htmlFor="settings-engraving-price" className="block text-sm text-midnight">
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
                    className="mt-2 w-full sm:max-w-xs border border-line bg-white px-4 py-3 text-sm text-midnight"
                  />
                  <p className="mt-2 text-xs text-stone">
                    Added once per ring when the customer enters engraving text. Enter 0.00 for complimentary engraving.
                  </p>
                </div>

                <div>
                  <label htmlFor="settings-returns-line" className="block text-sm text-midnight">
                    Returns line
                  </label>
                  <input
                    id="settings-returns-line"
                    name="returnsLineText"
                    type="text"
                    value={returnsLineText}
                    onChange={(e) => setReturnsLineText(e.target.value)}
                    maxLength={200}
                    className="mt-2 w-full border border-line bg-white px-4 py-3 text-sm text-midnight"
                  />
                  <p className="mt-2 text-xs text-stone">
                    Shown on ring pages and links to your Returns page. Up to 200 characters.
                  </p>
                </div>

                <div>
                  <p className="text-sm text-midnight">Trust row (4 items)</p>
                  <p className="mt-1 text-xs text-stone">
                    Choose an icon, write a short factual label and switch each item on or off. Avoid unverified claims.
                  </p>
                  <div className="mt-3 space-y-4">
                    {trustItems.map((item, index) => (
                      <div key={index} className="border border-line bg-white p-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <p className="text-[13px] font-medium text-stone">
                            Item {index + 1}
                          </p>
                          <label className="inline-flex min-h-[44px] items-center gap-2 text-sm text-midnight">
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
                            <label htmlFor={`trust-item-${index}-icon`} className="block text-xs text-midnight">
                              Icon
                            </label>
                            <select
                              id={`trust-item-${index}-icon`}
                              value={item.icon}
                              onChange={(e) => updateTrustItem(index, { icon: e.target.value as TrustIcon })}
                              className="mt-1 min-h-[44px] w-full border border-line bg-paper px-3 py-2 text-sm text-midnight"
                            >
                              {TRUST_ICON_OPTIONS.map((option) => (
                                <option key={option.value} value={option.value}>
                                  {option.label}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label htmlFor={`trust-item-${index}-label`} className="block text-xs text-midnight">
                              Label
                            </label>
                            <input
                              id={`trust-item-${index}-label`}
                              type="text"
                              value={item.label}
                              onChange={(e) => updateTrustItem(index, { label: e.target.value })}
                              maxLength={80}
                              className="mt-1 min-h-[44px] w-full border border-line bg-paper px-3 py-2 text-sm text-midnight"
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
              <h2 className="font-serif text-2xl text-midnight">Ring page sections</h2>
              <p className="mt-2 text-sm leading-7 text-midnight">
                Content for the two editable sections below the ring configurator: what arrives with your
                ring and how your ring reaches you. The timeline label, heading and contact line are fixed
                copy; edit the step timings, titles, lines, delivery estimate and default dispatch days
                below. The &ldquo;Pair it with&rdquo; cards are chosen on each product under Products in the admin.
              </p>

              <div className="mt-7">
                <h3 className="font-serif text-xl text-midnight">What arrives with your ring</h3>
                <p className="mt-1 text-xs leading-6 text-stone">
                  Hidden when there is no image and no switched-on box item. A certificate is never shown
                  unless you switch it on.
                </p>

                <div className="mt-5">
                  <p className="text-sm text-midnight">Portrait image</p>
                  <div className="mt-3 flex flex-wrap items-start gap-4">
                    {ringSections.promise.imageUrl ? (
                      <ResponsiveImage
                        src={ringSections.promise.imageUrl}
                        alt="Ring page section preview"
                        width={96}
                        height={120}
                        sizes="96px"
                        className="aspect-[4/5] w-24 border border-line bg-white object-cover"
                      />
                    ) : (
                      <div className="flex aspect-[4/5] w-24 items-center justify-center border border-dashed border-line bg-white px-2 text-center text-[11px] leading-4 text-stone">
                        No image yet
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <label htmlFor="ring-promise-image-upload" className="block text-sm text-midnight">
                        Upload image
                      </label>
                      <input
                        id="ring-promise-image-upload"
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={(e) => { void onRingImageChange(e); }}
                        disabled={ringImageUploading || !csrfToken}
                        className="mt-2 block w-full text-sm text-midnight file:mr-4 file:min-h-[44px] file:border file:border-line file:bg-white file:px-4 file:text-midnight"
                      />
                      <p className="mt-2 text-xs text-stone">JPG, PNG or WebP only, up to 5 MB. File contents are verified on the server.</p>
                      {ringImageUploading && <p className="mt-2 text-sm text-midnight" role="status">Uploading…</p>}
                      {ringImageError && <p className="mt-2 text-sm text-danger" role="alert">{ringImageError}</p>}
                      {ringSections.promise.imageUrl && (
                        <button
                          type="button"
                          onClick={() => updatePromise({ imageUrl: null })}
                          className="mt-2 inline-flex min-h-[44px] items-center text-sm text-danger underline underline-offset-4"
                        >
                          Remove image
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="ring-promise-caption" className="block text-sm text-midnight">Image caption</label>
                    <input
                      id="ring-promise-caption"
                      type="text"
                      value={ringSections.promise.caption}
                      onChange={(e) => updatePromise({ caption: e.target.value })}
                      maxLength={200}
                      placeholder="Optional tiny caption under the image"
                      className="mt-2 w-full border border-line bg-white px-4 py-3 text-sm text-midnight"
                    />
                  </div>
                  <div>
                    <label htmlFor="ring-promise-label" className="block text-sm text-midnight">Small gold label</label>
                    <input
                      id="ring-promise-label"
                      type="text"
                      value={ringSections.promise.label}
                      onChange={(e) => updatePromise({ label: e.target.value })}
                      maxLength={60}
                      className="mt-2 w-full border border-line bg-white px-4 py-3 text-sm text-midnight"
                    />
                  </div>
                </div>

                <div className="mt-5 space-y-5">
                  <div>
                    <label htmlFor="ring-promise-heading" className="block text-sm text-midnight">Heading</label>
                    <input
                      id="ring-promise-heading"
                      type="text"
                      value={ringSections.promise.heading}
                      onChange={(e) => updatePromise({ heading: e.target.value })}
                      maxLength={120}
                      className="mt-2 w-full border border-line bg-white px-4 py-3 text-sm text-midnight"
                    />
                  </div>
                  <div>
                    <label htmlFor="ring-promise-text" className="block text-sm text-midnight">One line of text</label>
                    <input
                      id="ring-promise-text"
                      type="text"
                      value={ringSections.promise.text}
                      onChange={(e) => updatePromise({ text: e.target.value })}
                      maxLength={200}
                      className="mt-2 w-full border border-line bg-white px-4 py-3 text-sm text-midnight"
                    />
                  </div>
                </div>

                <div className="mt-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-sm text-midnight">In the box items ({ringSections.promise.boxItems.length} of 6)</p>
                      <p className="mt-1 text-xs text-stone">Switch items on to show them. Each icon can be used once.</p>
                    </div>
                    <button
                      type="button"
                      onClick={addBoxItem}
                      disabled={ringSections.promise.boxItems.length >= 6}
                      className="inline-flex min-h-[44px] items-center border border-midnight bg-paper px-4 text-sm font-medium text-midnight hover:bg-white disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Add box item
                    </button>
                  </div>
                  <div className="mt-3 space-y-4">
                    {ringSections.promise.boxItems.map((item, index) => (
                      <div key={index} className="border border-line bg-white p-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <p className="text-[13px] font-medium text-stone">Item {index + 1}</p>
                          <div className="flex flex-wrap items-center gap-3">
                            <label className="inline-flex min-h-[44px] items-center gap-2 text-sm text-midnight">
                              <input
                                id={`ring-box-item-${index}-enabled`}
                                type="checkbox"
                                checked={item.enabled}
                                onChange={(e) => updateBoxItem(index, { enabled: e.target.checked })}
                              />
                              Show on ring page
                            </label>
                            <button
                              type="button"
                              onClick={() => removeBoxItem(index)}
                              className="inline-flex min-h-[44px] items-center text-sm text-danger underline underline-offset-4"
                            >
                              Remove
                            </button>
                          </div>
                        </div>
                        <div className="mt-2 grid grid-cols-1 gap-4 sm:grid-cols-[12rem_1fr]">
                          <div>
                            <label htmlFor={`ring-box-item-${index}-icon`} className="block text-xs text-midnight">Icon</label>
                            <select
                              id={`ring-box-item-${index}-icon`}
                              value={item.icon}
                              onChange={(e) => updateBoxItem(index, { icon: e.target.value as RingBoxIcon })}
                              className="mt-1 min-h-[44px] w-full border border-line bg-paper px-3 py-2 text-sm text-midnight"
                            >
                              {RING_BOX_ICON_OPTIONS.map((option) => (
                                <option
                                  key={option.value}
                                  value={option.value}
                                  disabled={ringSections.promise.boxItems.some(
                                    (other, otherIndex) => otherIndex !== index && other.icon === option.value
                                  )}
                                >
                                  {option.label}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label htmlFor={`ring-box-item-${index}-label`} className="block text-xs text-midnight">Label</label>
                            <input
                              id={`ring-box-item-${index}-label`}
                              type="text"
                              value={item.label}
                              onChange={(e) => updateBoxItem(index, { label: e.target.value })}
                              maxLength={60}
                              className="mt-1 min-h-[44px] w-full border border-line bg-paper px-3 py-2 text-sm text-midnight"
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="mt-8 border-t border-line pt-6">
                <h3 className="font-serif text-xl text-midnight">How your ring reaches you</h3>
                <p className="mt-1 text-xs leading-6 text-stone">
                  Use <code>{"{dispatchDays}"}</code> in a step to insert the product&apos;s dispatch days
                  (or the store default below) and <code>{"{deliveryDaysText}"}</code> to insert the delivery estimate.
                  Ready-to-ship products hide the &ldquo;We make it&rdquo; step automatically.
                </p>

                <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="ring-timeline-delivery" className="block text-sm text-midnight">Delivery estimate text</label>
                    <input
                      id="ring-timeline-delivery"
                      type="text"
                      value={ringSections.timeline.deliveryDaysText}
                      onChange={(e) => updateTimeline({ deliveryDaysText: e.target.value })}
                      maxLength={60}
                      className="mt-2 w-full border border-line bg-white px-4 py-3 text-sm text-midnight"
                    />
                  </div>
                  <div>
                    <label htmlFor="ring-timeline-default-days" className="block text-sm text-midnight">Default dispatch days</label>
                    <input
                      id="ring-timeline-default-days"
                      type="number"
                      min={1}
                      max={90}
                      step={1}
                      value={ringSections.timeline.defaultDispatchDays}
                      onChange={(e) => updateTimeline({ defaultDispatchDays: Number(e.target.value) })}
                      className="mt-2 min-h-[44px] w-full border border-line bg-white px-4 py-3 text-sm text-midnight"
                    />
                    <p className="mt-1 text-xs text-stone">Used when a product has no valid dispatch days.</p>
                  </div>
                </div>

                <div className="mt-5 space-y-4">
                  {ringSections.timeline.steps.map((step, index) => (
                    <div key={index} className="border border-line bg-white p-4">
                      <p className="text-[13px] font-medium text-stone">
                        Step {String(index + 1).padStart(2, "0")}
                      </p>
                      <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-[14rem_1fr]">
                        <div>
                          <label htmlFor={`ring-timeline-step-${index}-timing`} className="block text-xs text-midnight">Gold timing label</label>
                          <input
                            id={`ring-timeline-step-${index}-timing`}
                            type="text"
                            value={step.timing}
                            onChange={(e) => updateTimelineStep(index, { timing: e.target.value })}
                            maxLength={40}
                            className="mt-1 min-h-[44px] w-full border border-line bg-paper px-3 py-2 text-sm text-midnight"
                          />
                        </div>
                        <div>
                          <label htmlFor={`ring-timeline-step-${index}-title`} className="block text-xs text-midnight">Bold title</label>
                          <input
                            id={`ring-timeline-step-${index}-title`}
                            type="text"
                            value={step.title}
                            onChange={(e) => updateTimelineStep(index, { title: e.target.value })}
                            maxLength={80}
                            className="mt-1 min-h-[44px] w-full border border-line bg-paper px-3 py-2 text-sm text-midnight"
                          />
                        </div>
                      </div>
                      <div className="mt-3">
                        <label htmlFor={`ring-timeline-step-${index}-text`} className="block text-xs text-midnight">Short line</label>
                        <input
                          id={`ring-timeline-step-${index}-text`}
                          type="text"
                          value={step.text}
                          onChange={(e) => updateTimelineStep(index, { text: e.target.value })}
                          maxLength={200}
                          className="mt-1 min-h-[44px] w-full border border-line bg-paper px-3 py-2 text-sm text-midnight"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="border-t border-line pt-6">
              <h2 className="font-serif text-2xl text-midnight">Seller details for export invoices</h2>
              <p className="mt-2 text-sm leading-7 text-midnight">
                Printed as the exporter on each paid order&apos;s Indian export invoice. Invoice
                download stays blocked until every field below is saved. This is not tax advice:
                check with your CA before using these invoices.
              </p>
              {settings && (
                <p
                  className={`mt-3 text-sm ${
                    settings.sellerDetailsComplete ? "text-midnight" : "text-midnight"
                  }`}
                  role="status"
                >
                  {settings.sellerDetailsComplete
                    ? "Seller details are complete, so export invoices can be downloaded."
                    : "Seller details are incomplete, so export invoice downloads are blocked."}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="settings-seller-legal-name" className="block text-sm text-midnight">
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
                className="mt-2 w-full border border-line bg-white px-4 py-3 text-sm text-midnight"
              />
            </div>

            <div>
              <label htmlFor="settings-seller-address" className="block text-sm text-midnight">
                Business address
              </label>
              <textarea
                id="settings-seller-address"
                name="sellerAddress"
                rows={3}
                value={sellerAddress}
                onChange={(e) => setSellerAddress(e.target.value)}
                maxLength={500}
                className="mt-2 w-full border border-line bg-white px-4 py-3 text-sm text-midnight"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label htmlFor="settings-seller-gstin" className="block text-sm text-midnight">
                  GSTIN
                </label>
                <input
                  id="settings-seller-gstin"
                  name="sellerGstin"
                  type="text"
                  value={sellerGstin}
                  onChange={(e) => setSellerGstin(e.target.value)}
                  maxLength={50}
                  className="mt-2 w-full border border-line bg-white px-4 py-3 text-sm text-midnight"
                />
              </div>
              <div>
                <label htmlFor="settings-seller-iec" className="block text-sm text-midnight">
                  IEC
                </label>
                <input
                  id="settings-seller-iec"
                  name="sellerIec"
                  type="text"
                  value={sellerIec}
                  onChange={(e) => setSellerIec(e.target.value)}
                  maxLength={50}
                  className="mt-2 w-full border border-line bg-white px-4 py-3 text-sm text-midnight"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label htmlFor="settings-seller-lut" className="block text-sm text-midnight">
                  LUT reference
                </label>
                <input
                  id="settings-seller-lut"
                  name="sellerLutReference"
                  type="text"
                  value={sellerLutReference}
                  onChange={(e) => setSellerLutReference(e.target.value)}
                  maxLength={100}
                  className="mt-2 w-full border border-line bg-white px-4 py-3 text-sm text-midnight"
                />
              </div>
              <div>
                <label htmlFor="settings-seller-origin" className="block text-sm text-midnight">
                  Country of origin
                </label>
                <input
                  id="settings-seller-origin"
                  name="sellerCountryOfOrigin"
                  type="text"
                  value={sellerCountryOfOrigin}
                  onChange={(e) => setSellerCountryOfOrigin(e.target.value)}
                  maxLength={100}
                  className="mt-2 w-full border border-line bg-white px-4 py-3 text-sm text-midnight"
                />
              </div>
            </div>

            {saveError && (
              <p className="text-sm text-danger" role="alert">{saveError}</p>
            )}
            {savedMessage && (
              <p className="text-sm text-midnight" role="status">{savedMessage}</p>
            )}

            <div className="flex flex-wrap items-center gap-4">
              <button
                type="submit"
                disabled={saving || !csrfToken}
                className="inline-flex items-center justify-center px-6 py-3 text-sm bg-midnight text-white hover:bg-midnight disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {saving ? "Saving…" : "Save settings"}
              </button>
              {settings && (
                <span className="text-xs text-stone">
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
