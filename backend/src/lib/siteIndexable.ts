/**
 * Search engine visibility switch. Defaults to false: the demo storefront
 * stays noindex until the operator sets SITE_INDEXABLE=true at launch.
 */
export function isSiteIndexable(): boolean {
  return process.env.SITE_INDEXABLE?.trim().toLowerCase() === "true";
}
