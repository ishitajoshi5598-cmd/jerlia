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

/** The letter form in the footer, on midnight. Posts to /api/newsletter. */
export function NewsletterForm({ className = "" }: { className?: string }) {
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
  const failed = status === "error";

  return (
    <form onSubmit={(event) => void handleSubmit(event)} className={className} noValidate>
      <label htmlFor="newsletter-email" className="label">
        Email address
      </label>
      <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
        <input
          id="newsletter-email"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          disabled={submitting}
          aria-invalid={failed}
          aria-describedby="newsletter-consent"
          className="min-h-[48px] w-full flex-1 border border-paper/50 bg-transparent px-3 py-3 text-base text-paper caret-paper"
        />
        <button type="submit" className="btn-on-dark shrink-0" disabled={submitting}>
          {submitting ? "Subscribing…" : "Subscribe"}
        </button>
      </div>
      <p id="newsletter-consent" className="mt-3 text-[13px] leading-5 text-paper/75">
        By subscribing you agree to emails from Jerlia. Unsubscribe whenever you like. See our{" "}
        <Link to="/privacy" className="text-paper underline decoration-paper/50 underline-offset-4">
          privacy policy
        </Link>
        .
      </p>
      {message ? (
        <p
          role={failed ? "alert" : "status"}
          className={
            failed
              ? "mt-3 inline-block bg-paper px-3 py-2 text-sm text-midnight"
              : "mt-3 text-sm font-medium text-serenity"
          }
        >
          {message}
        </p>
      ) : null}
    </form>
  );
}
