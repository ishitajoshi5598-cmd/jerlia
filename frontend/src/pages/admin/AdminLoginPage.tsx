import { useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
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
      <div className="min-h-screen bg-ivory-50 flex items-center justify-center px-5">
        <p className="text-sm text-ink-700">Checking admin session...</p>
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
    <div className="min-h-screen bg-ivory-50 text-ink-900 flex flex-col">
      <header className="border-b border-line">
        <div className="container-page py-5">
          <span className="font-serif text-2xl tracking-[0.08em]">Jerlia</span>{" "}
          <span className="text-xs uppercase tracking-wideish text-ink-500">Admin</span>
        </div>
      </header>
      <main className="flex-1 flex items-center justify-center px-5 py-14">
        <div className="w-full max-w-md border border-line bg-ivory-100 p-7 sm:p-9">
          <p className="text-xs tracking-wideish uppercase text-ink-500">Protected area</p>
          <h1 className="mt-3 font-serif text-3xl text-ink-900">Admin login</h1>
          <form onSubmit={onSubmit} className="mt-7 space-y-5">
            <div>
              <label htmlFor="admin-email" className="block text-sm text-ink-900">
                Email
              </label>
              <input
                id="admin-email"
                type="email"
                autoComplete="username"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-2 w-full border border-line bg-ivory-50 px-4 py-3 text-sm text-ink-900"
              />
            </div>
            <div>
              <label htmlFor="admin-password" className="block text-sm text-ink-900">
                Password
              </label>
              <input
                id="admin-password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-2 w-full border border-line bg-ivory-50 px-4 py-3 text-sm text-ink-900"
              />
            </div>
            {error && (
              <p className="text-sm text-red-800" role="alert">
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center px-6 py-3 text-sm tracking-wide bg-emerald-800 text-ivory-50 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {submitting ? "Signing in..." : "Sign in"}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
