import { useRef, useState } from "react";
import { Link } from "react-router";
import { API_BASE } from "../lib/apiBase";

type SubmitStatus = "idle" | "submitting" | "success" | "error";

type ApiErrorBody = {
  error?: string;
  details?: Array<{ message?: string }>;
};

function errorMessageFrom(data: ApiErrorBody | null): string {
  const details = Array.isArray(data?.details)
    ? data.details
        .map((detail) => detail?.message)
        .filter((message): message is string => Boolean(message))
        .join("; ")
    : "";
  return details || data?.error || "Unable to subscribe right now. Please try again.";
}

export function NewsletterSignup() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<SubmitStatus>("idle");
  const [message, setMessage] = useState("");
  const submittingRef = useRef(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submittingRef.current) return;

    const trimmed = email.trim();
    if (!trimmed) {
      setStatus("error");
      setMessage("Please enter your email address.");
      return;
    }

    submittingRef.current = true;
    setStatus("submitting");
    setMessage("");

    try {
      const res = await fetch(`${API_BASE}/api/newsletter`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: trimmed, consent: true }),
      });
      const data = (await res.json().catch(() => null)) as ApiErrorBody | null;
      if (!res.ok) {
        throw new Error(errorMessageFrom(data));
      }
      setStatus("success");
      setMessage("Thank you — you're on the list. We'll be in touch.");
      setEmail("");
    } catch (err) {
      setStatus("error");
      setMessage(
        err instanceof Error ? err.message : "Unable to subscribe right now. Please try again."
      );
    } finally {
      submittingRef.current = false;
    }
  }

  const submitting = status === "submitting";

  return (
    <section className="border-t border-line bg-ivory-50 py-16 md:py-20" aria-labelledby="newsletter-heading">
      <div className="container-page">
        <div className="mx-auto max-w-2xl text-center">
          <p className="label-caps">The Jerlia letter</p>
          <h2
            id="newsletter-heading"
            className="mt-3 font-serif text-4xl font-medium leading-[1.05] text-ink-900 md:text-5xl"
          >
            Stay in <em className="font-normal italic">touch</em>
          </h2>
          <p className="mx-auto mt-4 max-w-lg text-sm leading-7 text-ink-700">
            Occasional notes on new rings, the craft behind them and thoughtful ways to care for
            your jewellery.
          </p>

          <form onSubmit={(event) => void handleSubmit(event)} className="mt-8" noValidate>
            <div className="flex flex-col gap-3 sm:flex-row">
              <label htmlFor="newsletter-email" className="sr-only">
                Email address
              </label>
              <input
                id="newsletter-email"
                name="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                required
                placeholder="Your email address"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                disabled={submitting}
                className="input-base flex-1 bg-paper"
                aria-describedby="newsletter-consent"
              />
              <button type="submit" className="btn-primary shrink-0" disabled={submitting}>
                {submitting ? "Subscribing..." : "Subscribe"}
              </button>
            </div>

            <p id="newsletter-consent" className="mx-auto mt-4 max-w-lg text-xs leading-5 text-ink-600">
              By subscribing, I agree to receive email updates from Jerlia. I can unsubscribe at
              any time. See the{" "}
              <Link to="/privacy" className="text-link text-ink-900">
                Privacy Policy
              </Link>
              .
            </p>

            {message && (
              <p
                role={status === "error" ? "alert" : "status"}
                aria-live="polite"
                className={`mt-4 text-sm ${status === "error" ? "text-red-800" : "text-ink-900"}`}
              >
                {message}
              </p>
            )}
          </form>
        </div>
      </div>
    </section>
  );
}
