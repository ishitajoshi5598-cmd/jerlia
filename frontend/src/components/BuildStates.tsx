import type { BuildParts } from "../lib/useBuildParts";
import { ErrorState } from "./ErrorState";

/** What a builder page shows while its prices or setting are on their way. */
export function BuildWaiting({ parts }: { parts: BuildParts }) {
  return parts.error ? (
    <ErrorState message={parts.error} onRetry={parts.retry} />
  ) : (
    <p className="py-16 text-center text-sm text-stone" aria-live="polite">
      Loading…
    </p>
  );
}
