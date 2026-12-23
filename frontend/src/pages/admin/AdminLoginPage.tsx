import { useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router";
import { useAdminAuth } from "../../lib/adminAuth";
import { useDocumentTitle } from "../../lib/useDocumentTitle";
import { JerliaMark } from "../../components/graphics/JerliaMark";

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
      <div className="flex min-h-screen items-center justify-center bg-mist px-5">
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
    <div className="flex min-h-screen flex-col bg-paper text-midnight">
      <main className="flex flex-1 items-center justify-center px-5 py-14">
        <div className="w-full max-w-md">
          <div className="flex flex-col items-center">
            <JerliaMark className="h-12 w-12 text-blue" />
            <p className="mt-3 font-display text-2xl leading-none text-midnight">Jerlia</p>
            <p className="mt-1.5 text-[11px] font-medium uppercase tracking-[0.06em] text-stone">
              Admin
            </p>
          </div>

          <div className="mt-6 rounded-[2px] border border-line bg-white p-7 sm:p-9">
            <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-stone">Protected area</p>
            <h1 className="mt-2 font-display text-3xl text-midnight">Admin login</h1>
            <form onSubmit={onSubmit} className="mt-7 space-y-5">
              <div>
                <label htmlFor="admin-email" className="block text-sm text-midnight">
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
                <label htmlFor="admin-password" className="block text-sm text-midnight">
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
