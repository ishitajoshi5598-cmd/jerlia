import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ErrorState } from "../../components/ErrorState";
import { useAdminAuth } from "../../lib/adminAuth";
import { adminGetStonePrices, adminSaveStonePrices } from "../../lib/adminApi";
import { useUnsavedChanges } from "../../lib/adminLeave";
import {
  STONE_CARATS,
  STONE_CLARITIES,
  STONE_COLOURS,
  STONE_TYPES,
  type StoneType,
} from "../../lib/stones";
import {
  pricesFromForm,
  priceKey,
  pricesToForm,
  type StonePriceForm,
} from "../../lib/stonePriceForm";
import { useDocumentTitle } from "../../lib/useDocumentTitle";

/** One table of prices: weights down the side, clarity across the top. */
function PriceTable({
  caption,
  type,
  colour,
  clarities,
  form,
  wrong,
  onChange,
}: {
  caption: string;
  type: StoneType;
  colour: string;
  clarities: { value: string; label: string }[];
  form: StonePriceForm;
  wrong: string | null;
  onChange: (key: string, value: string) => void;
}) {
  return (
    <table className="w-full table-fixed border border-line bg-white text-sm">
      <caption className="pb-2 text-left font-medium text-midnight">{caption}</caption>
      <thead>
        <tr className="border-b border-line text-left text-stone">
          <th scope="col" className="w-16 px-2 py-2 font-normal">
            Carat
          </th>
          {clarities.map((clarity) => (
            <th key={clarity.value} scope="col" className="px-1.5 py-2 font-normal">
              {clarity.label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {STONE_CARATS.map((carat) => (
          <tr key={carat} className="border-b border-line last:border-b-0">
            <th scope="row" className="px-2 py-1.5 text-left font-normal text-midnight">
              {carat}
            </th>
            {clarities.map((clarity) => {
              const key = priceKey({ type, carat, colour, clarity: clarity.value });
              return (
                <td key={clarity.value} className="p-1">
                  <input
                    id={key}
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    value={form[key] ?? ""}
                    onChange={(event) => onChange(key, event.target.value)}
                    aria-label={[caption, carat, clarity.value && `${clarity.value} clarity`]
                      .filter(Boolean)
                      .join(", ")}
                    aria-invalid={wrong === key}
                    className={`min-h-[44px] w-full min-w-0 border bg-white px-2 text-sm tabular-nums text-midnight ${
                      wrong === key ? "border-danger" : "border-field"
                    }`}
                  />
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function AdminStonePricesPage() {
  useDocumentTitle("Stone prices | Jerlia Admin", { noindex: true });
  const { csrfToken } = useAdminAuth();
  const [form, setForm] = useState<StonePriceForm | null>(null);
  const [type, setType] = useState<StoneType>("LAB_DIAMOND");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [wrong, setWrong] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saves, setSaves] = useState(0);
  const clearLeaveGuard = useUnsavedChanges({ form, saves }, form !== null);

  const load = useCallback(() => {
    setLoadError(null);
    adminGetStonePrices()
      .then((prices) => setForm(pricesToForm(prices)))
      .catch((err: unknown) =>
        setLoadError(err instanceof Error ? err.message : "Unable to load the stone prices."),
      );
  }, []);
  useEffect(load, [load]);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!form || !csrfToken) return;
    const result = pricesFromForm(form);
    if (!result.ok) {
      setWrong(result.key);
      setType(result.type);
      setMessage({
        ok: false,
        text: "Enter the marked price in dollars, for example 850 or 850.50.",
      });
      window.requestAnimationFrame(() => document.getElementById(result.key)?.focus());
      return;
    }
    setWrong(null);
    setSaving(true);
    setMessage(null);
    try {
      setForm(pricesToForm(await adminSaveStonePrices(result.prices, csrfToken)));
      clearLeaveGuard();
      setSaves((count) => count + 1);
      setMessage({ ok: true, text: "Stone prices saved. Customers see them now." });
    } catch (err) {
      setMessage({
        ok: false,
        text: err instanceof Error ? err.message : "Unable to save the stone prices.",
      });
    } finally {
      setSaving(false);
    }
  }

  const filled = (value: StoneType) =>
    Object.entries(form ?? {}).filter(([key, price]) => key.startsWith(`${value}|`) && price.trim())
      .length;

  return (
    <div>
      <h1 className="font-serif text-4xl text-midnight">Stone prices</h1>
      <p className="mt-4 max-w-2xl text-sm leading-7 text-midnight">
        The price of each centre stone in US dollars. It is added to the price of the setting. Leave
        a box empty if you do not sell that stone. The price is the same for every shape.
      </p>

      {loadError ? (
        <ErrorState message={loadError} onRetry={load} />
      ) : !form ? (
        <p className="mt-8 text-sm text-stone">Loading the prices…</p>
      ) : (
        <form onSubmit={save} noValidate className="mt-6">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Stone type">
            {STONE_TYPES.map((entry) => (
              <button
                key={entry.value}
                type="button"
                aria-pressed={type === entry.value}
                onClick={() => setType(entry.value)}
                className={`min-h-[44px] border px-4 text-sm text-midnight ${
                  type === entry.value
                    ? "border-blue bg-mist"
                    : "border-line bg-white hover:border-blue"
                }`}
              >
                {entry.plural} ({filled(entry.value)})
              </button>
            ))}
          </div>

          <div className="mt-6 grid gap-6 xl:grid-cols-3">
            {(type === "MOISSANITE"
              ? [{ value: "", caption: "Moissanite, by diamond size" }]
              : STONE_COLOURS.map((colour) => ({
                  value: colour.value,
                  caption: `Colour ${colour.value}`,
                }))
            ).map((colour) => (
              <PriceTable
                key={`${type}${colour.value}`}
                caption={colour.caption}
                type={type}
                colour={colour.value}
                clarities={
                  type === "MOISSANITE"
                    ? [{ value: "", label: "Price" }]
                    : STONE_CLARITIES.map(({ value }) => ({ value, label: value }))
                }
                form={form}
                wrong={wrong}
                onChange={(key, value) => {
                  setForm({ ...form, [key]: value });
                  setMessage(null);
                  if (wrong === key) setWrong(null);
                }}
              />
            ))}
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-4">
            <button type="submit" disabled={saving} className="admin-btn-primary">
              {saving ? "Saving…" : "Save prices"}
            </button>
            {message ? (
              <p
                role={message.ok ? "status" : "alert"}
                className={`text-sm ${message.ok ? "text-midnight" : "text-danger"}`}
              >
                {message.text}
              </p>
            ) : null}
          </div>
        </form>
      )}
    </div>
  );
}
