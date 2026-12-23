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

type Props = {
  /** "dark" sits on midnight, "light" sits on paper. */
  tone?: "dark" | "light";
  /** Short helper under the field instead of the full consent sentence. */
  compact?: boolean;
  className?: string;
};

/**
 * Shared newsletter field used by the home page and the footer. It talks to
 * the same /api/newsletter endpoint and keeps its own status message.
 */
export function NewsletterForm({ tone = "light", compact = false, className = "" }: Props) {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<SubmitStatus>("idle");
  const [message, setMessage] = useState("");
  const submittingRef = useRef(false);
  const dark = tone === "dark";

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
      setMessage("You're on the list. We'll be in touch.");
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
    <form onSubmit={(event) => void handleSubmit(event)} className={className} noValidate>
      <div className="flex flex-col gap-2 sm:flex-row">
        <label htmlFor={compact ? "footer-newsletter-email" : "newsletter-email"} className="sr-only">
          Email address
        </label>
        <input
          id={compact ? "footer-newsletter-email" : "newsletter-email"}
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          required
          placeholder="Your email address"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          disabled={submitting}
          className={
            dark
              ? "min-h-[48px] w-full flex-1 border border-paper/30 bg-transparent px-3 py-3 text-sm text-paper placeholder:text-paper/60 focus-visible:border-champagne focus-visible:outline-none focus-visible:ring-0 focus-visible:shadow-none"
              : "min-h-[48px] w-full flex-1 border border-line bg-white px-3 py-3 text-sm text-midnight placeholder:text-stone focus-visible:border-blue"
          }
          aria-describedby={compact ? undefined : "newsletter-consent"}
        />
        <button
          type="submit"
          className={dark ? "btn-on-dark shrink-0" : "btn-primary shrink-0"}
          disabled={submitting}
        >
          {submitting ? "Subscribing..." : "Subscribe"}
        </button>
      </div>

      {compact ? null : (
        <p
          id="newsletter-consent"
          className={`mt-3 text-xs leading-5 ${dark ? "text-paper/75" : "text-stone"}`}
        >
          By subscribing, I agree to receive email updates from Jerlia. I can unsubscribe at any
          time. See the{" "}
          <Link
            to="/privacy"
            className={`inline-flex min-h-[44px] items-center underline underline-offset-4 ${
              dark ? "text-paper decoration-paper/50" : "text-midnight decoration-blue/50"
            }`}
          >
            Privacy Policy
          </Link>
          .
        </p>
      )}

      {message ? (
        <p
          role={status === "error" ? "alert" : "status"}
          aria-live="polite"
          className={
            status === "error"
              ? dark
                ? "mt-3 inline-block bg-paper px-3 py-2 text-sm text-midnight"
                : "mt-3 inline-block bg-midnight px-3 py-2 text-sm text-paper"
              : `mt-3 text-sm font-medium ${dark ? "text-serenity" : "text-blue"}`
          }
        >
          {message}
        </p>
      ) : null}
    </form>
  );
}
