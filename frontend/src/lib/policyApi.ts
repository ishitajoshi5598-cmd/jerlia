import { API_BASE } from "./apiBase";

export type PolicyPageData = {
  slug: string;
  title: string;
  description: string | null;
  content: string;
  updatedAt: string;
};

export async function fetchPolicyPage(slug: string): Promise<PolicyPageData> {
  const res = await fetch(`${API_BASE}/api/policies/${encodeURIComponent(slug)}`);
  if (res.status === 404) throw new Error("Policy page not found.");
  if (!res.ok) throw new Error("Unable to load this page.");
  const data = (await res.json()) as { page: PolicyPageData };
  return data.page;
}
