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

/** 14. Newsletter signup on sapphire with gold accents. */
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
      setMessage("Thank you \u2014 you're on the list. We'll be in touch.");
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
    <section
      className="grain-sapphire relative isolate overflow-hidden bg-sapphire py-16 text-pearl md:py-24"
      aria-labelledby="newsletter-heading"
    >
      <div className="container-page">
        <div className="mx-auto max-w-2xl text-center">
          <p className="label-gold text-gold-soft">The Jerlia letter</p>
          <h2
            id="newsletter-heading"
            className="mt-3 font-display text-4xl font-medium leading-[1.04] text-ivory-50 md:text-5xl"
          >
            Stay in <em className="font-accent italic">touch</em>
          </h2>
          <div className="mx-auto mt-5 h-px w-14 bg-gold" aria-hidden="true" />
          <p className="mx-auto mt-5 max-w-lg text-sm leading-7 text-pearl/80">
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
                className="min-h-[48px] w-full flex-1 border border-pearl/30 bg-sapphire-deep/60 px-4 py-3 text-sm text-pearl placeholder:text-pearl/45 focus-visible:border-gold"
                aria-describedby="newsletter-consent"
              />
              <button
                type="submit"
                className="btn-primary btn-on-dark shrink-0 border-pearl bg-pearl text-sapphire hover:border-gold-soft hover:bg-gold-soft"
                disabled={submitting}
              >
                {submitting ? "Subscribing..." : "Subscribe"}
              </button>
            </div>

            <p id="newsletter-consent" className="mx-auto mt-4 max-w-lg text-xs leading-5 text-pearl/60">
              By subscribing, I agree to receive email updates from Jerlia. I can unsubscribe at
              any time. See the{" "}
              <Link
                to="/privacy"
                className="text-gold-soft underline decoration-gold/60 underline-offset-4 hover:text-pearl"
              >
                Privacy Policy
              </Link>
              .
            </p>

            {message && (
              <p
                role={status === "error" ? "alert" : "status"}
                aria-live="polite"
                className={`mt-4 text-sm ${status === "error" ? "text-red-200" : "text-gold-soft"}`}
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
