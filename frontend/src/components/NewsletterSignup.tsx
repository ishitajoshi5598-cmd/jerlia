import { useRef, useState } from "react";
import { Link } from "react-router";
import { API_BASE } from "../lib/apiBase";
import { ArchFrame, ArchPlaceholder } from "./Atelier";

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

/** 13. Newsletter signup on brass with linen text and an arch image. */
export function NewsletterSignup({ imageUrl }: { imageUrl?: string | null }) {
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
      className="grain-olive relative isolate overflow-hidden bg-brass py-16 text-linen md:py-24"
      aria-labelledby="newsletter-heading"
    >
      <div className="container-page">
        <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-16">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-linen">
              The Jerlia letter
            </p>
            <h2
              id="newsletter-heading"
              className="mt-4 font-display text-4xl leading-[1.05] text-linen md:text-5xl"
            >
              Stay in <em className="font-accent italic text-linen">touch</em>
            </h2>
            <p className="mt-5 max-w-lg text-sm leading-7 text-linen">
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
                  className="min-h-[48px] w-full flex-1 border border-linen/60 bg-olive/30 px-4 py-3 text-sm text-linen placeholder:text-linen focus-visible:border-linen focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-linen"
                  aria-describedby="newsletter-consent"
                />
                <button type="submit" className="btn-on-brass shrink-0" disabled={submitting}>
                  {submitting ? "Subscribing..." : "Subscribe"}
                </button>
              </div>

              <p
                id="newsletter-consent"
                className="mt-4 max-w-lg text-xs leading-5 text-linen"
              >
                By subscribing, I agree to receive email updates from Jerlia. I can unsubscribe at
                any time. See the{" "}
                <Link
                  to="/privacy"
                  className="inline-flex min-h-[44px] items-center text-linen underline decoration-linen/70 underline-offset-4 hover:decoration-linen"
                >
                  Privacy Policy
                </Link>
                .
              </p>

              {message ? (
                <p
                  role={status === "error" ? "alert" : "status"}
                  aria-live="polite"
                  className={
                    status === "error"
                      ? "mt-4 inline-block bg-linen px-3 py-2 text-sm text-olive"
                      : "mt-4 text-sm font-semibold text-linen"
                  }
                >
                  {message}
                </p>
              ) : null}
            </form>
          </div>

          <div className="min-w-0">
            <ArchFrame className="mx-auto aspect-[4/5] w-full max-w-[340px] shadow-[0_24px_60px_-32px_rgba(0,0,0,0.5)] lg:max-w-[400px]">
              {imageUrl ? (
                <img
                  src={imageUrl}
                  alt="Jerlia rings styled for the newsletter"
                  width={800}
                  height={1000}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover"
                />
              ) : (
                <ArchPlaceholder label="The Jerlia letter" />
              )}
            </ArchFrame>
          </div>
        </div>
      </div>
    </section>
  );
}
