import { useEffect, useState } from "react";
import { StatusCard } from "../components/StatusCard";

type HealthResponse = {
  status: string;
  service: string;
  database: string;
  timestamp: string;
  error?: string;
};

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:4000";

export function HomePage() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadHealth() {
      try {
        const res = await fetch(`${API_URL}/api/health`);
        const data = (await res.json()) as HealthResponse;
        if (!cancelled) {
          setHealth(data);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) {
          const message = err instanceof Error ? err.message : "Failed to reach API";
          setError(message);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadHealth();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <main className="min-h-screen px-6 py-16">
      <div className="mx-auto max-w-2xl">
        <header className="mb-12 text-center">
          <p className="mb-3 text-sm tracking-[0.3em] text-brand-600 uppercase">
            Fine Jewellery
          </p>
          <h1 className="font-serif text-5xl font-semibold tracking-tight text-brand-900">
            Jerlia
          </h1>
          <p className="mt-4 text-brand-800/80">
            Timeless rings, crafted with care. More collections coming soon.
          </p>
        </header>

        <StatusCard loading={loading} error={error} health={health} apiUrl={API_URL} />

        <footer className="mt-12 text-center text-xs text-brand-800/60">
          <p>Prices shown in USD. Catalog currently features rings only.</p>
        </footer>
      </div>
    </main>
  );
}
