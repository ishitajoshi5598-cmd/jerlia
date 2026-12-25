import { useEffect, useState } from "react";
import { API_BASE } from "./apiBase";
import { updateBuild, useRingBuild, type RingBuild } from "./ringBuild";
import { fetchStonePrices, priceOfStone, type StonePrice } from "./stones";
import type { Product } from "./types";

export type BuildParts = RingBuild & {
  /** The setting's product, once loaded. */
  product: Product | null;
  prices: StonePrice[] | null;
  stoneCents: number | null;
  loading: boolean;
  error: string | null;
  /** True when the saved setting is no longer active in the shop. */
  withdrawnSetting: boolean;
  retry: () => void;
};

/** The ring being built, with its product and stone prices from the server. */
export function useBuildParts(): BuildParts {
  const build = useRingBuild();
  const slug = build.setting?.slug ?? null;
  const [product, setProduct] = useState<Product | null>(null);
  const [prices, setPrices] = useState<StonePrice[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [withdrawn, setWithdrawn] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setError(null);
    fetchStonePrices()
      .then((rows) => !cancelled && setPrices(rows))
      .catch(() => !cancelled && setError("Unable to load the stones."));
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  useEffect(() => {
    if (!slug) return;
    let cancelled = false;
    setWithdrawn(false);
    fetch(`${API_BASE}/api/products/${encodeURIComponent(slug)}`)
      .then(async (res) => {
        if (res.status === 404) {
          if (!cancelled) setWithdrawn(true);
          return null;
        }
        if (!res.ok) throw new Error("failed");
        return ((await res.json()) as { product: Product }).product;
      })
      .then((found) => {
        if (cancelled) return;
        // The setting has been withdrawn, or is now sold with its own stone.
        if (!found?.isSetting) {
          setWithdrawn(true);
          updateBuild({ setting: null });
        } else setProduct(found);
      })
      .catch(() => !cancelled && setError("Unable to load your setting."));
    return () => {
      cancelled = true;
    };
  }, [slug, attempt]);

  const current = product && product.slug === slug ? product : null;
  return {
    ...build,
    product: current,
    prices,
    stoneCents: build.stone && prices ? priceOfStone(prices, build.stone) : null,
    loading: !error && (prices === null || (slug !== null && !current)),
    error,
    withdrawnSetting: withdrawn,
    retry: () => setAttempt((count) => count + 1),
  };
}
