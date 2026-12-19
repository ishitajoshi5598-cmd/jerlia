import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from "react-router";
import { useAdminAuth } from "../lib/adminAuth";

export function AdminShell() {
  const { status, admin, logout } = useAdminAuth();
  const location = useLocation();
  const navigate = useNavigate();

  if (status === "loading") {
    return (
      <div className="min-h-screen bg-ivory-50 flex items-center justify-center px-5">
        <p className="text-sm text-ink-700">Checking admin session...</p>
      </div>
    );
  }

  if (status === "unauthenticated") {
    return <Navigate to="/admin/login" state={{ from: location.pathname + location.search }} replace />;
  }

  async function handleLogout() {
    await logout();
    navigate("/admin/login", { replace: true });
  }

  const navClass = ({ isActive }: { isActive: boolean }) =>
    `text-sm tracking-wide ${isActive ? "text-emerald-800 font-medium" : "text-ink-900 hover:text-emerald-800"}`;

  return (
    <div className="min-h-screen flex flex-col bg-ivory-50 text-ink-900">
      <header className="border-b border-line bg-ivory-50">
        <div className="container-page flex flex-wrap items-center justify-between gap-4 py-5">
          <div className="flex flex-wrap items-center gap-6">
            <Link to="/admin" className="font-serif text-2xl tracking-[0.08em] text-ink-900">
              Jerlia <span className="font-sans text-xs uppercase tracking-wideish text-ink-500">Admin</span>
            </Link>
            <nav className="flex flex-wrap items-center gap-5" aria-label="Admin">
              <NavLink to="/admin" end className={navClass}>
                Dashboard
              </NavLink>
              <NavLink to="/admin/products" className={navClass}>
                Products
              </NavLink>
              <NavLink to="/admin/orders" end className={navClass}>
                Orders
              </NavLink>
              <NavLink to="/admin/home" className={navClass}>
                Home page
              </NavLink>
              <NavLink to="/admin/settings" className={navClass}>
                Settings
              </NavLink>
              <NavLink to="/admin/policies" className={navClass}>
                Policies
              </NavLink>
            </nav>
          </div>
          <div className="flex items-center gap-4 text-sm text-ink-700">
            <span>{admin?.email}</span>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="text-sm text-emerald-800 underline underline-offset-4 hover:text-emerald-700"
            >
              Log out
            </button>
          </div>
        </div>
      </header>
      <main className="container-page flex-1 py-10">
        <Outlet />
      </main>
    </div>
  );
}
