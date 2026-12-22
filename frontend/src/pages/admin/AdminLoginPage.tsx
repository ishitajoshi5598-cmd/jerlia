import { useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router";
import { useAdminAuth } from "../../lib/adminAuth";
import { useDocumentTitle } from "../../lib/useDocumentTitle";

export function AdminLoginPage() {
  useDocumentTitle("Admin login | Jerlia", { noindex: true });
  const { status, login } = useAdminAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const from = (location.state as { from?: string } | null)?.from || "/admin/products";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (status === "loading") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-parchment px-5">
        <p className="text-sm text-stone">Checking admin session...</p>
      </div>
    );
  }

  if (status === "authenticated") {
    return <Navigate to={from} replace />;
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(email.trim(), password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to log in.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-parchment text-olive">
      <main className="flex flex-1 items-center justify-center px-5 py-14">
        <div className="w-full max-w-md">
          <div className="flex flex-col items-center">
            <span
              aria-hidden="true"
              className="block h-20 w-16 rounded-t-[999px] border border-b-0 border-brass/40"
            />
            <p className="mt-4 font-display text-2xl tracking-[0.3em] text-olive">JERLIA</p>
            <p className="mt-1 text-[10px] uppercase tracking-[0.24em] text-brass">admin</p>
            <span className="mt-3 flex items-center gap-2 text-[8px] text-champagne" aria-hidden="true">
              <span className="h-px w-8 bg-champagne" />&#9670;<span className="h-px w-8 bg-champagne" />
            </span>
          </div>

          <div className="mt-6 rounded-[14px] border border-hairline bg-linen p-7 sm:p-9">
            <p className="text-[11px] uppercase tracking-[0.18em] text-brass">Protected area</p>
            <h1 className="mt-2 font-display text-3xl text-olive">Admin login</h1>
            <form onSubmit={onSubmit} className="mt-7 space-y-5">
              <div>
                <label htmlFor="admin-email" className="block text-sm text-olive">
                  Email
                </label>
                <input
                  id="admin-email"
                  type="email"
                  autoComplete="username"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="input-base mt-2"
                />
              </div>
              <div>
                <label htmlFor="admin-password" className="block text-sm text-olive">
                  Password
                </label>
                <input
                  id="admin-password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="input-base mt-2"
                />
              </div>
              {error && (
                <p className="text-sm text-red-800" role="alert">
                  {error}
                </p>
              )}
              <button type="submit" disabled={submitting} className="admin-btn-primary w-full">
                {submitting ? "Signing in..." : "Sign in"}
              </button>
            </form>
          </div>
        </div>
      </main>
    </div>
  );
}
