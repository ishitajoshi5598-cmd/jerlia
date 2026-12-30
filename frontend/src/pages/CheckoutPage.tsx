import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Link, useNavigate } from "react-router";
import { Layout } from "../components/Layout";
import { FakePaymentScreen } from "../components/FakePaymentScreen";
import { LineOptions } from "../components/LineOptions";
import { ProblemDialog, type Problem } from "../components/ProblemDialog";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { API_BASE } from "../lib/apiBase";
import { readCart, clearCart } from "../lib/cart";
import { fetchCartQuote, mergeCartWithQuote, cartSubtotalCents, lineIssue, type CartLine } from "../lib/cartApi";
import { cityInput, cityProblem, phoneDigits, phoneInput, phoneProblem, zipInput } from "../lib/contactRules";
import { formatPriceCents } from "../lib/format";
import { describeSize } from "../lib/categories";
import { PAYMENT_METHOD } from "../lib/payment";
import { US_COUNTRY_NAME, US_STATES, US_ZIP_PATTERN } from "../lib/usStates";
import {
  calculateImportDutyCents,
  fetchStoreSettings,
  type StoreSettings,
} from "../lib/checkoutApi";
import {
  loadRazorpayCheckout,
  type RazorpayFailureResponse,
  type RazorpaySuccessResponse,
} from "../lib/razorpay";

type FormData = {
  name: string;
  email: string;
  phone: string;
  line1: string;
  line2: string;
  city: string;
  state: string;
  postalCode: string;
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
};

function validate(values: FormData): FormErrors {
  const errors: FormErrors = {};
  if (!values.name.trim()) errors.name = "Name is required.";
  else if (values.name.trim().length > 120) errors.name = "Name is too long.";
  if (!values.email.trim()) errors.email = "Email is required.";
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) errors.email = "Enter a valid email address.";
  const phone = phoneProblem(values.phone);
  if (phone) errors.phone = phone;
  if (!values.line1.trim()) errors.line1 = "Address line 1 is required.";
  const city = cityProblem(values.city);
  if (city) errors.city = city;
  if (!values.state.trim()) errors.state = "Select a US state.";
  else if (!US_STATES.some((s) => s.code === values.state)) errors.state = "Select a valid US state.";
  if (!values.postalCode.trim()) errors.postalCode = "ZIP code is required.";
  else if (!US_ZIP_PATTERN.test(values.postalCode.trim())) {
    errors.postalCode = "Enter a valid US ZIP code (12345 or 12345-6789).";
  }
  return errors;
}

const IDEMPOTENCY_STORAGE_KEY = "jerlia_checkout_idempotency_key";

function makeIdempotencyKey(): string {
  // Stable for this checkout attempt; stored in sessionStorage so a refresh
  // or retry reuses it (preventing duplicate orders).
  const existing = sessionStorage.getItem(IDEMPOTENCY_STORAGE_KEY);
  if (existing) return existing;
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes).map((b) => b.toString(16).padStart(2, "0")).join("");
  const key = `chk_${hex}`;
  sessionStorage.setItem(IDEMPOTENCY_STORAGE_KEY, key);
  return key;
}

function resetIdempotencyKey(): string {
  sessionStorage.removeItem(IDEMPOTENCY_STORAGE_KEY);
  return makeIdempotencyKey();
}

function clearIdempotencyKey() {
  sessionStorage.removeItem(IDEMPOTENCY_STORAGE_KEY);
}

type RazorpayPaymentSession = {
  provider: "razorpay";
  keyId: string;
  razorpayOrderId: string;
  amountCents: number;
  currency: string;
  stockReservationExpiresAt: string | null;
};

type FakePaymentSession = {
  provider: "fake";
  fakeOrderId: string;
  amountCents: number;
  currency: string;
  stockReservationExpiresAt: string | null;
};

type PaymentSession = RazorpayPaymentSession | FakePaymentSession;

type CreateOrderResponse = {
  order: {
    orderNumber: string;
    status: string;
    paymentStatus: string | null;
    totalCents: number;
    currency: string;
  };
  payment: PaymentSession | null;
  idempotent: boolean;
};

class OrderRequestError extends Error {
  status: number;
  details: { reason?: string; [key: string]: unknown } | undefined;

  constructor(status: number, message: string, details?: { reason?: string }) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export function CheckoutPage() {
  useDocumentTitle("Checkout | Aaveri", { noindex: true });
  const navigate = useNavigate();
  const [form, setForm] = useState<FormData>(emptyForm);
  const [errors, setErrors] = useState<FormErrors>({});
  const [popup, setPopup] = useState<{ title: string; problems: Problem[] } | null>(null);
  const [touched, setTouched] = useState<Partial<Record<keyof FormData, boolean>>>({});
  const [submitting, setSubmitting] = useState(false);
  const [lines, setLines] = useState<CartLine[]>([]);
  const [loadingCart, setLoadingCart] = useState(true);
  const [cartError, setCartError] = useState<string | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState(() => makeIdempotencyKey());
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [settingsLoading, setSettingsLoading] = useState(true);
  const [settingsError, setSettingsError] = useState<string | null>(null);
  const [fakePayment, setFakePayment] = useState<{
    orderNumber: string;
    session: FakePaymentSession;
  } | null>(null);
  const formErrorRef = useRef<HTMLParagraphElement | null>(null);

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
      const quotes = await fetchCartQuote(cart);
      setLines(mergeCartWithQuote(cart, quotes));
    } catch (e) {
      setCartError(e instanceof Error ? e.message : "Unable to load cart.");
    } finally {
      setLoadingCart(false);
    }
  }, []);

  const loadSettings = useCallback(async () => {
    setSettingsLoading(true);
    setSettingsError(null);
    try {
      const loaded = await fetchStoreSettings();
      setSettings(loaded);
    } catch (e) {
      setSettings(null);
      setSettingsError(e instanceof Error ? e.message : "Unable to load checkout settings.");
    } finally {
      setSettingsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCart();
    void loadSettings();
  }, [loadCart, loadSettings]);

  // Checkout errors (for example after a failed or closed payment) pop up, and
  // stay above the submit button afterwards. While Razorpay is open it shows
  // its own message, so the pop-up waits until that window is gone.
  const formError = submitting ? undefined : errors.form;
  useEffect(() => {
    if (formError) setPopup({ title: "Order not placed", problems: [{ message: formError }] });
  }, [formError]);

  /** Leaves the pop-up at the field to fix, or at the message by the button. */
  function closePopup(fieldId?: string) {
    // The page behind cannot take focus until the pop-up is really gone.
    flushSync(() => setPopup(null));
    const target = fieldId ? document.getElementById(fieldId) : formErrorRef.current;
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ behavior: "instant", block: "center" });
  }

  const hasLines = lines.length > 0;
  const issues = useMemo(() => lines.map((l) => lineIssue(l)).filter((x): x is string => Boolean(x)), [lines]);
  const hasIssues = issues.length > 0;
  const subtotal = cartSubtotalCents(lines);
  const shippingCents = settings?.shippingFeeCents ?? 0;
  const importDutyCents = settings ? calculateImportDutyCents(subtotal, settings.importDutyRateBps) : 0;
  const totalCents = subtotal + shippingCents + importDutyCents;

  const checkoutBlockedReason = settingsLoading
    ? null
    : settingsError
      ? null
      : !settings
        ? "Checkout is currently unavailable. Please try again later."
        : !settings.configured
          ? "Checkout is not available yet: our flat US shipping fee and import duty settings have not been configured."
          : !settings.onlinePaymentAvailable
            ? "Online payment is currently unavailable. Please try again later."
            : null;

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

  async function requestOrder(key: string): Promise<CreateOrderResponse> {
    const cart = readCart();
    const res = await fetch(`${API_BASE}/api/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        idempotencyKey: key,
        paymentMethod: PAYMENT_METHOD,
        customer: {
          name: form.name.trim(),
          email: form.email.trim(),
          phone: `+1${phoneDigits(form.phone)}`,
        },
        shippingAddress: {
          line1: form.line1.trim(),
          line2: form.line2.trim() || undefined,
          city: form.city.trim(),
          state: form.state,
          postalCode: form.postalCode.trim(),
          country: US_COUNTRY_NAME,
        },
        // Only variant configuration + quantity. No prices or amounts are sent.
        items: cart.map((c) => ({
          variantId: c.variantId,
          sizeToConfirm: c.sizeToConfirm,
          quantity: c.quantity,
          selectedOptions: c.selectedOptions,
          stone: c.stone ?? undefined,
          engravingText: c.engravingText,
        })),
      }),
    });

    const body = await res.json().catch(() => null);
    if (!res.ok) {
      throw new OrderRequestError(
        res.status,
        body?.error || "We couldn't start your order. Please try again.",
        body?.details
      );
    }
    return body as CreateOrderResponse;
  }

  function goToConfirmation(orderNumber: string) {
    // Clear the cart and checkout key only after verified payment.
    clearCart();
    clearIdempotencyKey();
    setFakePayment(null);
    navigate(`/order-confirmation/${encodeURIComponent(orderNumber)}`, {
      replace: true,
      state: { fromCheckout: true },
    });
  }

  async function verifyPayment(orderNumber: string, response: RazorpaySuccessResponse) {
    try {
      const res = await fetch(
        `${API_BASE}/api/orders/${encodeURIComponent(orderNumber)}/payment/verify`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_order_id: response.razorpay_order_id,
            razorpay_signature: response.razorpay_signature,
          }),
        }
      );
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(body?.error || "We couldn't verify your payment.");
      }
      if (body?.order?.paymentStatus !== "PAID") {
        throw new Error("Your payment has not been confirmed yet.");
      }

      goToConfirmation(orderNumber);
    } catch (e) {
      setSubmitting(false);
      const message = e instanceof Error ? e.message : "We couldn't verify your payment.";
      setErrors({
        form: `${message} Your order number is ${orderNumber}. If money was deducted, our payment provider will still confirm it. Check the order confirmation page before trying again.`,
      });
    }
  }

  async function verifyFakePayment(orderNumber: string, session: FakePaymentSession) {
    try {
      const res = await fetch(
        `${API_BASE}/api/orders/${encodeURIComponent(orderNumber)}/payment/fake/verify`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ fake_order_id: session.fakeOrderId }),
        }
      );
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(body?.error || "We couldn't verify your test payment.");
      }
      if (body?.order?.paymentStatus !== "PAID") {
        throw new Error("Your test payment has not been confirmed yet.");
      }

      goToConfirmation(orderNumber);
    } catch (e) {
      setFakePayment(null);
      setSubmitting(false);
      const message = e instanceof Error ? e.message : "We couldn't verify your test payment.";
      setErrors({
        form: `${message} Your order number is ${orderNumber}. Check the order confirmation page before trying again.`,
      });
    }
  }

  async function failFakePayment(orderNumber: string, session: FakePaymentSession) {
    try {
      const res = await fetch(
        `${API_BASE}/api/orders/${encodeURIComponent(orderNumber)}/payment/fake/fail`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ fake_order_id: session.fakeOrderId }),
        }
      );
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(body?.error || "We couldn't record the failed test payment.");
      }
      setFakePayment(null);
      setSubmitting(false);
      setErrors({
        form: "Test payment failed. Your items are reserved for 30 minutes, so you can try again.",
      });
    } catch (e) {
      setFakePayment(null);
      setSubmitting(false);
      const message = e instanceof Error ? e.message : "We couldn't record the failed test payment.";
      setErrors({ form: `${message} Your order number is ${orderNumber}.` });
    }
  }

  function closeFakePayment() {
    setFakePayment(null);
    setSubmitting(false);
    setErrors({
      form: "Payment was not completed. Your items are reserved for 30 minutes, so you can try again.",
    });
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const nextErrors = validate(form);
    setErrors(nextErrors);
    setTouched({
      name: true,
      email: true,
      phone: true,
      line1: true,
      line2: true,
      city: true,
      state: true,
      postalCode: true,
    });
    const problems = (Object.keys(emptyForm) as (keyof FormData)[]).flatMap((key) => {
      const message = nextErrors[key];
      return message ? [{ message, fieldId: `checkout-${key}` }] : [];
    });
    if (problems.length > 0) {
      setPopup({ title: "Please check your details", problems });
      return;
    }
    if (!hasLines || hasIssues) return;
    if (!settings || !settings.configured || !settings.onlinePaymentAvailable) {
      setErrors({ form: checkoutBlockedReason || "Checkout is currently unavailable." });
      return;
    }

    const cart = readCart();
    if (cart.length === 0) {
      setErrors({ form: "Your cart is empty." });
      return;
    }

    setSubmitting(true);
    setErrors({});
    let modalOpened = false;
    try {
      let body: CreateOrderResponse | null = null;
      let activeKey = idempotencyKey;
      for (let attempt = 0; attempt < 2; attempt += 1) {
        try {
          body = await requestOrder(activeKey);
          break;
        } catch (err) {
          if (err instanceof OrderRequestError && attempt === 0 && err.details?.reason === "ORDER_EXPIRED") {
            // The previous unpaid checkout window elapsed and its stock was
            // released; start a fresh order with a new idempotency key.
            activeKey = resetIdempotencyKey();
            setIdempotencyKey(activeKey);
            continue;
          }
          if (err instanceof OrderRequestError && attempt === 0 && err.details?.reason === "ORDER_PENDING") {
            await new Promise((resolve) => setTimeout(resolve, 700));
            continue;
          }
          throw err;
        }
      }
      if (!body) throw new Error("We couldn't start your order. Please try again.");

      const orderNumber = body.order?.orderNumber;
      if (!orderNumber) {
        throw new Error("We couldn't start your order. Please try again.");
      }

      // A repeated idempotent request can return an order that is already paid.
      if (!body.payment) {
        if (body.order.paymentStatus === "PAID") {
          goToConfirmation(orderNumber);
          return;
        }
        throw new Error("Unable to start online payment. Please try again.");
      }

      const payment = body.payment;
      if (payment.provider === "fake") {
        setFakePayment({ orderNumber, session: payment });
        modalOpened = true;
        return;
      }

      await loadRazorpayCheckout();
      const RazorpayCtor = window.Razorpay;
      if (!RazorpayCtor) {
        throw new Error("Unable to load Razorpay Checkout. Please try again.");
      }

      const rzp = new RazorpayCtor({
        key: payment.keyId,
        amount: payment.amountCents,
        currency: payment.currency,
        name: "Aaveri",
        description: `Order ${orderNumber}`,
        order_id: payment.razorpayOrderId,
        prefill: {
          name: form.name.trim(),
          email: form.email.trim(),
          contact: `+1${phoneDigits(form.phone)}`,
        },
        notes: { orderNumber },
        theme: { color: "#285928" },
        retry: { enabled: true },
        handler: (response) => {
          void verifyPayment(orderNumber, response);
        },
        modal: {
          ondismiss: () => {
            setSubmitting(false);
            setErrors({
              form: "Payment was not completed. Your items are reserved for 30 minutes, so you can try again.",
            });
          },
        },
      });
      rzp.on("payment.failed", (failure: RazorpayFailureResponse) => {
        setErrors({
          form:
            failure?.error?.description ||
            "Payment failed. Please check your payment details and try again.",
        });
      });
      rzp.open();
      modalOpened = true;
    } catch (err) {
      if (err instanceof OrderRequestError) {
        const reason = err.details?.reason;
        if (reason === "CHECKOUT_NOT_CONFIGURED") {
          setErrors({ form: "Checkout is not available yet: shipping and import duty settings have not been configured." });
        } else if (reason === "PAYMENT_NOT_CONFIGURED") {
          setErrors({ form: "Online payment is currently unavailable. Please try again later." });
        } else if (reason === "ORDER_EXPIRED") {
          setErrors({ form: "Your previous checkout expired. Please review your cart and try again." });
        } else if (err.status === 409) {
          setErrors({ form: "Some items in your cart are no longer available in the requested quantity. Please review your cart." });
        } else if (err.status === 400) {
          setErrors({ form: "Please check your details and try again." });
        } else {
          setErrors({ form: err.message || "We couldn't start your order. Please try again." });
        }
        // Refresh cart quote so the user sees current stock/issues.
        await loadCart();
      } else {
        setErrors({
          form:
            err instanceof Error
              ? err.message
              : "We couldn't start your order. Please check your connection and try again.",
        });
      }
    } finally {
      if (!modalOpened) setSubmitting(false);
    }
  }

  const field = (
    key: keyof FormData,
    label: string,
    opts?: {
      type?: string;
      autoComplete?: string;
      required?: boolean;
      placeholder?: string;
      hint?: string;
      inputMode?: "numeric";
      /** Leaves out characters that can never belong in this box. */
      clean?: (value: string, previous: string) => string;
    }
  ) => {
    const id = `checkout-${key}`;
    const error = touched[key] ? errors[key] : undefined;
    const required = opts?.required !== false;
    return (
      <div>
        <label htmlFor={id} className="block text-sm text-midnight">
          {label} {required ? <span className="text-danger">*</span> : <span className="text-stone">(optional)</span>}
        </label>
        <input
          id={id}
          name={key}
          type={opts?.type ?? "text"}
          autoComplete={opts?.autoComplete}
          required={required}
          placeholder={opts?.placeholder}
          value={form[key]}
          inputMode={opts?.inputMode}
          onChange={(e) =>
            setField(key, opts?.clean ? opts.clean(e.target.value, form[key]) : e.target.value)
          }
          onBlur={() => onBlur(key)}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : opts?.hint ? `${id}-hint` : undefined}
          className="input-base mt-2"
        />
        {opts?.hint && !error && (
          <p id={`${id}-hint`} className="mt-2 text-sm text-stone">
            {opts.hint}
          </p>
        )}
        {error && <p id={`${id}-error`} className="mt-2 text-sm text-danger" role="status">{error}</p>}
      </div>
    );
  };

  return (
    <Layout hideBackLink={Boolean(fakePayment)}>
      {popup && !fakePayment ? <ProblemDialog {...popup} onClose={closePopup} /> : null}
      <main className="container-page py-12 md:py-20">
        <h1 className="font-display text-4xl leading-[1.04] text-midnight sm:text-5xl md:text-6xl">Checkout</h1>
        <p className="mt-4 text-base leading-7 text-stone">
          Payment method:{" "}
          <span className="text-midnight">
            {settings?.paymentProvider === "fake" ? "Test payment (no real money)" : "Pay online with Razorpay"}
          </span>
          . Your order is confirmed only after payment is verified.
        </p>

        {!settingsLoading && settingsError && (
          <div className="mt-8 max-w-2xl border-y border-line py-6">
            <p className="text-sm text-midnight">{settingsError}</p>
            <button type="button" onClick={() => void loadSettings()} className="text-link mt-3 text-sm">
              Try again
            </button>
          </div>
        )}

        {!settingsLoading && !settingsError && checkoutBlockedReason && (
          <div className="mt-8 max-w-3xl border border-champagne bg-champagne/25 p-5 text-sm text-midnight" role="alert">
            {checkoutBlockedReason}
          </div>
        )}

        {loadingCart && <p className="mt-10 text-sm text-stone">Loading your cart…</p>}

        {!loadingCart && cartError && (
          <div className="mt-10 max-w-2xl border-y border-line py-6">
            <p className="text-sm text-midnight">{cartError}</p>
            <button type="button" onClick={() => void loadCart()} className="text-link mt-3 text-sm">Try again</button>
          </div>
        )}

        {!loadingCart && !cartError && !hasLines && (
          <section className="mt-10 max-w-3xl border border-line bg-mist p-6 md:p-10" aria-labelledby="checkout-empty-heading">
            <h2 id="checkout-empty-heading" className="max-w-xl font-display text-3xl leading-tight text-midnight md:text-4xl">
              Add a piece before checkout
            </h2>
            <p className="mt-3 max-w-xl text-base leading-7 text-stone">
              Your bag is empty. Choose a piece, select your details and return here when you are
              ready.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link to="/" className="btn-primary">
                Shop by category
              </Link>
              <Link to="/rings" className="btn-secondary">
                Shop rings
              </Link>
              <Link to="/cart" className="btn-secondary">
                View bag
              </Link>
            </div>
          </section>
        )}

        {!loadingCart && !cartError && hasLines && (
          <div className="mt-10 grid gap-10 lg:grid-cols-12">
            <section className="lg:col-span-7">
              <form onSubmit={onSubmit} noValidate className="space-y-8">
                <fieldset className="space-y-5">
                  <legend className="text-sm font-medium text-midnight">Contact</legend>
                  {field("name", "Full name", { autoComplete: "name" })}
                  {field("email", "Email", { type: "email", autoComplete: "email" })}
                  {field("phone", "Phone", {
                    type: "tel",
                    autoComplete: "tel",
                    inputMode: "numeric",
                    clean: phoneInput,
                    placeholder: "5550000000",
                    hint: "10-digit US number, numbers only",
                  })}
                </fieldset>

                <fieldset className="space-y-5 border-t border-line pt-8">
                  <legend className="text-sm font-medium text-midnight">Shipping address</legend>
                  <p className="text-sm text-stone">We currently ship to addresses in the United States only.</p>
                  {field("line1", "Address line 1", { autoComplete: "address-line1" })}
                  {field("line2", "Address line 2", { autoComplete: "address-line2", required: false })}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    {field("city", "City", {
                      autoComplete: "address-level2",
                      clean: cityInput,
                      hint: "Letters only",
                    })}
                    <div>
                      <label htmlFor="checkout-state" className="block text-sm text-midnight">
                        State <span className="text-danger">*</span>
                      </label>
                      <select
                        id="checkout-state"
                        name="state"
                        autoComplete="address-level1"
                        required
                        value={form.state}
                        onChange={(e) => setField("state", e.target.value)}
                        onBlur={() => onBlur("state")}
                        aria-invalid={Boolean(touched.state && errors.state)}
                        aria-describedby={touched.state && errors.state ? "checkout-state-error" : undefined}
                        className="input-base mt-2"
                      >
                        <option value="">Select state</option>
                        {US_STATES.map((s) => (
                          <option key={s.code} value={s.code}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                      {touched.state && errors.state && (
                        <p id="checkout-state-error" className="mt-2 text-sm text-danger" role="status">{errors.state}</p>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    {field("postalCode", "ZIP code", {
                      autoComplete: "postal-code",
                      inputMode: "numeric",
                      clean: zipInput,
                      placeholder: "12345",
                      hint: "5 or 9 digits, numbers only",
                    })}
                    <div>
                      <label htmlFor="checkout-country" className="block text-sm text-midnight">Country</label>
                      <input
                        id="checkout-country"
                        name="country"
                        type="text"
                        autoComplete="country-name"
                        value={US_COUNTRY_NAME}
                        readOnly
                        aria-readonly="true"
                        className="input-base mt-2 bg-mist text-stone"
                      />
                    </div>
                  </div>
                </fieldset>

                <fieldset className="space-y-3 border-t border-line pt-8">
                  <legend className="text-sm font-medium text-midnight">Payment</legend>
                  {settings?.paymentProvider === "fake" ? (
                    <p className="text-sm text-stone">
                      After you continue, a test payment screen opens where you can simulate success, failure, or closing without paying. No real money is charged, and payment is still verified on our server before your order is confirmed.
                    </p>
                  ) : (
                    <>
                      <p className="text-sm text-stone">
                        After you continue, Razorpay&apos;s secure checkout opens to complete payment. Payment is verified on our server before your order is confirmed.
                      </p>
                      <p className="text-xs text-stone">
                        Billing details entered in Razorpay may be international. Shipping addresses must be in the United States.
                      </p>
                    </>
                  )}
                </fieldset>

                {hasIssues && (
                  <div className="border border-danger/30 bg-danger-soft p-4 text-sm text-danger" role="status">
                    <p>Some items need attention before you can place the order:</p>
                    <ul className="mt-2 list-disc pl-5 space-y-1">
                      {issues.map((msg, i) => <li key={i}>{msg}</li>)}
                    </ul>
                    <Link to="/cart" className="mt-3 inline-block underline underline-offset-4">Return to cart</Link>
                  </div>
                )}

                {errors.form && (
                  <p ref={formErrorRef} tabIndex={-1} className="text-sm text-danger" role="alert">
                    {errors.form}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting || hasIssues || settingsLoading || Boolean(checkoutBlockedReason) || !settings}
                  className="btn-primary w-full sm:w-auto"
                >
                  {submitting
                    ? settings?.paymentProvider === "fake"
                      ? "Starting test payment…"
                      : "Starting secure payment…"
                    : settings && settings.configured && settings.onlinePaymentAvailable
                      ? settings.paymentProvider === "fake"
                        ? `Pay ${formatPriceCents(totalCents)} with test payment`
                        : `Pay ${formatPriceCents(totalCents)} with Razorpay`
                      : settings?.paymentProvider === "fake"
                        ? "Pay with test payment"
                        : "Pay with Razorpay"}
                </button>
                <p className="text-xs text-stone">
                  Prices, shipping and import duty are calculated on the server.
                </p>
                <nav aria-label="Store policies" className="text-xs leading-6 text-stone">
                  Before placing your order, review our{" "}
                  <Link className="text-link inline-flex min-h-[44px] min-w-[44px] items-center justify-center text-midnight" to="/shipping">Shipping</Link>,{" "}
                  <Link className="text-link inline-flex min-h-[44px] min-w-[44px] items-center justify-center text-midnight" to="/returns">Returns</Link>,{" "}
                  <Link className="text-link inline-flex min-h-[44px] min-w-[44px] items-center justify-center text-midnight" to="/contact">Contact</Link>,{" "}
                  <Link className="text-link inline-flex min-h-[44px] min-w-[44px] items-center justify-center text-midnight" to="/terms">Terms and Conditions</Link>{" "}
                  and{" "}
                  <Link className="text-link inline-flex min-h-[44px] min-w-[44px] items-center justify-center text-midnight" to="/privacy">Privacy Policy</Link>{" "}
                  pages.
                </nav>
              </form>
            </section>

            <aside className="lg:col-span-5" aria-label="Order summary">
              <div className="border-t border-line pt-6 lg:sticky lg:top-24">
                <h2 className="text-sm font-medium text-midnight">Order summary</h2>
                <ul className="mt-6 divide-y divide-line">
                  {lines.map((line) => {
                    const q = line.quote;
                    return (
                      <li key={line.key} className="py-4 flex items-start justify-between gap-4 text-sm">
                        <div>
                          <p className="text-midnight">{q?.product?.name ?? "Unavailable item"}</p>
                          <p className="text-stone">
                            {[
                              q
                                ? (describeSize(q.sizeType, q.ringSize) ??
                                  `Variant ${line.variantId}`)
                                : `Variant ${line.variantId}`,
                              `quantity ${line.quantity}`,
                            ].join(", ")}
                          </p>
                          <LineOptions
                            options={q?.selectedOptions ?? []}
                            engravingText={q?.engravingText ?? line.item.engravingText}
                          />
                          {q?.sizeType === "RING" && line.item.sizeToConfirm ? (
                            <p className="mt-1 text-stone">
                              We will contact you to confirm the ring size.
                            </p>
                          ) : null}
                          {lineIssue(line) && <p className="mt-1 text-danger">{lineIssue(line)}</p>}
                        </div>
                        <p className="text-midnight whitespace-nowrap">
                          {q ? formatPriceCents(q.unitPriceCents * line.quantity) : "—"}
                        </p>
                      </li>
                    );
                  })}
                </ul>
                <dl className="mt-6 space-y-3 text-sm border-t border-line pt-4">
                  <div className="flex items-center justify-between">
                    <dt className="text-stone">Subtotal</dt>
                    <dd className="text-midnight tabular-nums">{formatPriceCents(subtotal)}</dd>
                  </div>
                  {settingsLoading ? (
                    <div className="text-stone">Loading shipping and duties…</div>
                  ) : settingsError || !settings ? (
                    <div className="text-stone">Shipping and duties unavailable</div>
                  ) : (
                    <>
                      <div className="flex items-center justify-between gap-4">
                        <dt className="text-stone">Shipping (flat US fee)</dt>
                        <dd className="text-midnight tabular-nums">{formatPriceCents(shippingCents)}</dd>
                      </div>
                      <div className="flex items-start justify-between gap-4">
                        <dt className="text-stone">
                          US import duties included
                          <span className="block text-xs text-stone">{settings.importDutyPercent}% of subtotal</span>
                        </dt>
                        <dd className="text-midnight whitespace-nowrap tabular-nums">{formatPriceCents(importDutyCents)}</dd>
                      </div>
                      <div className="flex items-center justify-between border-t border-line pt-3">
                        <dt className="text-midnight">Total</dt>
                        <dd className="text-midnight tabular-nums">{formatPriceCents(totalCents)}</dd>
                      </div>
                    </>
                  )}
                </dl>
                <p className="mt-4 text-xs text-stone">
                  Shipping is a flat fee for US addresses, and US import duties are included in the total shown. Final amounts are confirmed on the server when you continue.
                </p>
              </div>
            </aside>
          </div>
        )}
      </main>
      {fakePayment && (
        <FakePaymentScreen
          orderNumber={fakePayment.orderNumber}
          amountCents={fakePayment.session.amountCents}
          currency={fakePayment.session.currency}
          onPay={() => verifyFakePayment(fakePayment.orderNumber, fakePayment.session)}
          onFail={() => failFakePayment(fakePayment.orderNumber, fakePayment.session)}
          onClose={closeFakePayment}
        />
      )}
    </Layout>
  );
}
