import { Link, useLocation, useNavigate } from "react-router";
import { resolveBackDestination } from "../lib/backLink";

function currentHistoryIndex(): number {
  if (typeof window === "undefined") return 0;
  const state = window.history.state as { idx?: unknown } | null;
  return typeof state?.idx === "number" ? state.idx : 0;
}

/** Small "← Back" control shown at the top-left of every customer page except home. */
export function BackLink() {
  const location = useLocation();
  const navigate = useNavigate();
  const destination = resolveBackDestination(location.pathname, currentHistoryIndex());
  const className =
    "inline-flex min-h-[44px] min-w-[44px] items-center gap-2 text-xs font-medium uppercase tracking-[0.14em] text-ink-600 transition-colors hover:text-ink-900";

  if (destination.type === "history") {
    return (
      <button type="button" onClick={() => navigate(-1)} className={className}>
        <span aria-hidden="true">&larr;</span>
        Back
      </button>
    );
  }

  return (
    <Link to={destination.to} className={className}>
      <span aria-hidden="true">&larr;</span>
      Back
    </Link>
  );
}
