import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Layout } from "../components/Layout";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { readCart, clearCart } from "../lib/cart";
import { fetchCartQuote, mergeCartWithQuote, cartSubtotalCents, lineIssue, type CartLine } from "../lib/cartApi";
import { formatPriceCents } from "../lib/format";
import { PAYMENT_METHOD, PAYMENT_METHOD_LABEL } from "../lib/payment";

type FormData = {
  name: string;
  email: string;
  phone: string;
  line1: string;
  line2: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
};

type FormErrors = Partial<Record<keyof FormData, string>> & { form?: string };

const emptyForm: FormData = {
  name: "",
  email: "",
  phone: "",
  line1: "",
  line2: "",
  city: "",
  state: "",
  postalCode: "",
  country: "United States",
};

function validate(values: FormData): FormErrors {
  const errors: FormErrors = {};
  if (!values.name.trim()) errors.name = "Name is required.";
  else if (values.name.trim().length > 120) errors.name = "Name is too long.";
  if (!values.email.trim()) errors.email = "Email is required.";
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) errors.email = "Enter a valid email address.";
  if (!values.phone.trim()) errors.phone = "Phone number is required.";
  else if (values.phone.trim().length < 7) errors.phone = "Enter a valid phone number.";
  if (!values.line1.trim()) errors.line1 = "Address line 1 is required.";
  if (!values.city.trim()) errors.city = "City is required.";
  if (!values.postalCode.trim()) errors.postalCode = "Postal code is required.";
  if (!values.country.trim()) errors.country = "Country is required.";
  return errors;
}

function makeIdempotencyKey(): string {
  // Stable for this checkout attempt; stored in sessionStorage so a refresh
  // or retry reuses it (preventing duplicate orders).
  const keyName = "jerlia_checkout_idempotency_key";
  const existing = sessionStorage.getItem(keyName);
  if (existing) return existing;
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes).map((b) => b.toString(16).padStart(2, "0")).join("");
  const key = `chk_${hex}`;
  sessionStorage.setItem(keyName, key);
  return key;
}

function clearIdempotencyKey() {
  sessionStorage.removeItem("jerlia_checkout_idempotency_key");
}

export function CheckoutPage() {
  useDocumentTitle("Checkout | Jerlia");
  const navigate = useNavigate();
  const [form, setForm] = useState<FormData>(emptyForm);
  const [errors, setErrors] = useState<FormErrors>({});
  const [touched, setTouched] = useState<Partial<Record<keyof FormData, boolean>>>({});
  const [submitting, setSubmitting] = useState(false);
  const [lines, setLines] = useState<CartLine[]>([]);
  const [loadingCart, setLoadingCart] = useState(true);
  const [cartError, setCartError] = useState<string | null>(null);
  const [idempotencyKey] = useState(() => makeIdempotencyKey());

  const loadCart = useCallback(async () => {
    const cart = readCart();
    if (cart.length === 0) {
      setLines([]);
      setLoadingCart(false);
      return;
    }
    setLoadingCart(true);
    setCartError(null);
    try {
      const quotes = await fetchCartQuote(cart.map((c) => c.variantId));
      setLines(mergeCartWithQuote(cart, quotes));
    } catch (e) {
      setCartError(e instanceof Error ? e.message : "Unable to load cart.");
    } finally {
      setLoadingCart(false);
    }
  }, []);

  useEffect(() => { void loadCart(); }, [loadCart]);

  const hasLines = lines.length > 0;
  const issues = useMemo(() => lines.map((l) => lineIssue(l)).filter((x): x is string => Boolean(x)), [lines]);
  const hasIssues = issues.length > 0;
  const subtotal = cartSubtotalCents(lines);

  function setField<K extends keyof FormData>(key: K, value: FormData[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  function onBlur(key: keyof FormData) {
    setTouched((prev) => ({ ...prev, [key]: true }));
    const nextErrors = validate(form);
    if (nextErrors[key]) setErrors((prev) => ({ ...prev, [key]: nextErrors[key] }));
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const nextErrors = validate(form);
    setErrors(nextErrors);
    setTouched({ name: true, email: true, phone: true, line1: true, line2: true, city: true, state: true, postalCode: true, country: true });
    if (Object.keys(nextErrors).length > 0) return;
    if (!hasLines || hasIssues) return;

    const cart = readCart();
    if (cart.length === 0) {
      setErrors({ form: "Your cart is empty." });
      return;
    }

    setSubmitting(true);
    setErrors({});
    try {
      const apiBase = import.meta.env.VITE_API_URL || "http://localhost:4000";
      const res = await fetch(`${apiBase}/api/orders`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idempotencyKey,
          paymentMethod: PAYMENT_METHOD,
          customer: {
            name: form.name.trim(),
            email: form.email.trim(),
            phone: form.phone.trim(),
          },
          shippingAddress: {
            line1: form.line1.trim(),
            line2: form.line2.trim() || undefined,
            city: form.city.trim(),
            state: form.state.trim() || undefined,
            postalCode: form.postalCode.trim(),
            country: form.country.trim(),
          },
          // Only variantId + quantity. No prices sent.
          items: cart.map((c) => ({ variantId: c.variantId, quantity: c.quantity })),
        }),
      });

      const body = await res.json().catch(() => null);

      if (!res.ok) {
        if (res.status === 409) {
          setErrors({ form: "Some items in your cart are no longer available in the requested quantity. Please review your cart." });
        } else if (res.status === 400 && body?.details) {
          setErrors({ form: "Please check your details and try again." });
        } else {
          setErrors({ form: body?.error || "We couldn't place your order. Please try again." });
        }
        // Refresh cart quote so the user sees current stock/issues.
        await loadCart();
        return;
      }

      const orderNumber: string | undefined = body?.order?.orderNumber;
      if (!orderNumber) {
        setErrors({ form: "Order was placed but confirmation could not be loaded. Please contact us." });
        return;
      }

      // Clear cart only after the order succeeds.
      clearCart();
      clearIdempotencyKey();
      navigate(`/order-confirmation/${encodeURIComponent(orderNumber)}`, { replace: true, state: { fromCheckout: true } });
    } catch {
      setErrors({ form: "We couldn't place your order. Please check your connection and try again." });
    } finally {
      setSubmitting(false);
    }
  }

  const field = (
    key: keyof FormData,
    label: string,
    opts?: { type?: string; autoComplete?: string; required?: boolean; placeholder?: string }
  ) => {
    const id = `checkout-${key}`;
    const error = touched[key] ? errors[key] : undefined;
    const required = opts?.required !== false;
    return (
      <div>
        <label htmlFor={id} className="block text-sm text-ink-900">
          {label} {required ? <span className="text-red-800">*</span> : <span className="text-ink-500">(optional)</span>}
        </label>
        <input
          id={id}
          name={key}
          type={opts?.type ?? "text"}
          autoComplete={opts?.autoComplete}
          required={required}
          placeholder={opts?.placeholder}
          value={form[key]}
          onChange={(e) => setField(key, e.target.value)}
          onBlur={() => onBlur(key)}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          className="mt-2 w-full border border-line bg-ivory-50 px-4 py-3 text-sm text-ink-900 placeholder:text-ink-500"
        />
        {error && <p id={`${id}-error`} className="mt-2 text-sm text-red-800" role="status">{error}</p>}
      </div>
    );
  };

  return (
    <Layout>
      <main className="container-page py-14 md:py-20">
        <p className="text-xs tracking-wideish uppercase text-ink-500">Secure checkout</p>
        <h1 className="mt-4 font-serif text-4xl md:text-5xl text-ink-900">Checkout</h1>
        <p className="mt-4 text-base text-ink-700">Payment method: <span className="text-ink-900">{PAYMENT_METHOD_LABEL}</span>. You pay when your order arrives.</p>

        {loadingCart && <p className="mt-10 text-sm text-ink-700">Loading your cart...</p>}

        {!loadingCart && cartError && (
          <div className="mt-10 border border-line bg-ivory-100 p-6 max-w-2xl">
            <p className="text-sm text-ink-900">{cartError}</p>
            <button type="button" onClick={() => void loadCart()} className="mt-3 text-sm text-emerald-800 underline underline-offset-4">Try again</button>
          </div>
        )}

        {!loadingCart && !cartError && !hasLines && (
          <div className="mt-10 max-w-2xl">
            <p className="text-base text-ink-700">Your cart is empty.</p>
            <Link to="/rings" className="mt-6 inline-flex items-center justify-center px-6 py-3 text-sm tracking-wide bg-emerald-800 text-ivory-50 hover:bg-emerald-700">
              Browse rings
            </Link>
          </div>
        )}

        {!loadingCart && !cartError && hasLines && (
          <div className="mt-10 grid gap-10 lg:grid-cols-12">
            <section className="lg:col-span-7">
              <form onSubmit={onSubmit} noValidate className="space-y-8">
                <fieldset className="space-y-5">
                  <legend className="font-serif text-2xl text-ink-900">Contact</legend>
                  {field("name", "Full name", { autoComplete: "name" })}
                  {field("email", "Email", { type: "email", autoComplete: "email" })}
                  {field("phone", "Phone", { type: "tel", autoComplete: "tel", placeholder: "+1 555 000 0000" })}
                </fieldset>

                <fieldset className="space-y-5 border-t border-line pt-8">
                  <legend className="font-serif text-2xl text-ink-900">Shipping address</legend>
                  {field("line1", "Address line 1", { autoComplete: "address-line1" })}
                  {field("line2", "Address line 2", { autoComplete: "address-line2", required: false })}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    {field("city", "City", { autoComplete: "address-level2" })}
                    {field("state", "State / Province", { autoComplete: "address-level1", required: false })}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    {field("postalCode", "Postal code", { autoComplete: "postal-code" })}
                    {field("country", "Country", { autoComplete: "country-name" })}
                  </div>
                </fieldset>

                {hasIssues && (
                  <div className="border border-red-200 bg-red-50 p-4 text-sm text-red-800" role="status">
                    <p>Some items need attention before you can place the order:</p>
                    <ul className="mt-2 list-disc pl-5 space-y-1">
                      {issues.map((msg, i) => <li key={i}>{msg}</li>)}
                    </ul>
                    <Link to="/cart" className="mt-3 inline-block underline underline-offset-4">Return to cart</Link>
                  </div>
                )}

                {errors.form && (
                  <p className="text-sm text-red-800" role="alert">{errors.form}</p>
                )}

                <button
                  type="submit"
                  disabled={submitting || hasIssues}
                  className="w-full sm:w-auto inline-flex items-center justify-center px-8 py-3 text-sm tracking-wide bg-emerald-800 text-ivory-50 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {submitting ? "Placing order..." : `Place order (${PAYMENT_METHOD_LABEL})`}
                </button>
                <p className="text-xs text-ink-500">No online payment is taken. We will confirm shipping and delivery details with you.</p>
              </form>
            </section>

            <aside className="lg:col-span-5" aria-label="Order summary">
              <div className="border border-line bg-ivory-100 p-6">
                <h2 className="font-serif text-2xl text-ink-900">Order summary</h2>
                <ul className="mt-6 divide-y divide-line">
                  {lines.map((line) => {
                    const q = line.quote;
                    return (
                      <li key={line.variantId} className="py-4 flex items-start justify-between gap-4 text-sm">
                        <div>
                          <p className="text-ink-900">{q?.product.name ?? "Unavailable item"}</p>
                          <p className="text-ink-500">{q ? `Size ${q.ringSize}` : `Variant #${line.variantId}`} · Qty {line.quantity}</p>
                          {lineIssue(line) && <p className="mt-1 text-red-800">{lineIssue(line)}</p>}
                        </div>
                        <p className="text-ink-900 whitespace-nowrap">
                          {q ? formatPriceCents(q.unitPriceCents * line.quantity) : "—"}
                        </p>
                      </li>
                    );
                  })}
                </ul>
                <dl className="mt-6 space-y-3 text-sm border-t border-line pt-4">
                  <div className="flex items-center justify-between">
                    <dt className="text-ink-700">Subtotal</dt>
                    <dd className="text-ink-900">{formatPriceCents(subtotal)}</dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-ink-700">Shipping</dt>
                    <dd className="text-ink-500">To be confirmed</dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-ink-700">Tax</dt>
                    <dd className="text-ink-500">To be confirmed</dd>
                  </div>
                  <div className="flex items-center justify-between border-t border-line pt-3">
                    <dt className="text-ink-900">Total</dt>
                    <dd className="text-ink-900">{formatPriceCents(subtotal)}</dd>
                  </div>
                </dl>
                <p className="mt-4 text-xs text-ink-500">Prices are confirmed on the server. Shipping and tax will be confirmed before dispatch.</p>
              </div>
            </aside>
          </div>
        )}
      </main>
    </Layout>
  );
}
