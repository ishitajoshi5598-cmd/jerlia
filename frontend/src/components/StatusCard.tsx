type HealthResponse = {
  status: string;
  service: string;
  database: string;
  timestamp: string;
  error?: string;
};

type StatusCardProps = {
  loading: boolean;
  error: string | null;
  health: HealthResponse | null;
  apiUrl: string;
};

export function StatusCard({ loading, error, health, apiUrl }: StatusCardProps) {
  const isOk = health?.status === "ok" && health?.database === "connected";

  return (
    <section className="rounded-2xl border border-brand-100 bg-white p-6 shadow-sm">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="font-serif text-xl text-brand-900">System status</h2>
        <span
          className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-medium ${
            loading
              ? "bg-amber-50 text-amber-700"
              : isOk
                ? "bg-emerald-50 text-emerald-700"
                : "bg-rose-50 text-rose-700"
          }`}
        >
          {loading ? "Checking..." : isOk ? "Operational" : "Unavailable"}
        </span>
      </div>

      <p className="mb-4 text-sm text-brand-800/70">
        Frontend connected to{" "}
        <code className="rounded bg-brand-50 px-1.5 py-0.5 text-xs">{apiUrl}/api/health</code>
      </p>

      {error && (
        <div className="rounded-lg border border-rose-100 bg-rose-50 p-4 text-sm text-rose-800">
          <p className="font-medium">Could not reach the backend</p>
          <p className="mt-1 text-rose-700/90">{error}</p>
        </div>
      )}

      {!error && health && (
        <dl className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <dt className="text-brand-800/60">Service</dt>
            <dd className="mt-1 font-medium text-brand-900">{health.service}</dd>
          </div>
          <div>
            <dt className="text-brand-800/60">API status</dt>
            <dd className="mt-1 font-medium text-brand-900">{health.status}</dd>
          </div>
          <div>
            <dt className="text-brand-800/60">Database</dt>
            <dd className="mt-1 font-medium text-brand-900">{health.database}</dd>
          </div>
          <div>
            <dt className="text-brand-800/60">Last check</dt>
            <dd className="mt-1 font-medium text-brand-900">
              {new Date(health.timestamp).toLocaleString()}
            </dd>
          </div>
          {health.error && (
            <div className="col-span-2">
              <dt className="text-brand-800/60">Error</dt>
              <dd className="mt-1 font-medium text-rose-700">{health.error}</dd>
            </div>
          )}
        </dl>
      )}

      {loading && !health && !error && (
        <p className="text-sm text-brand-800/70">Contacting the backend...</p>
      )}
    </section>
  );
}
