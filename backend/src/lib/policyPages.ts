import { prisma } from "./prisma";

export { POLICY_SLUGS, DRAFT_MARKER, POLICY_PAGE_SEEDS } from "./policyDrafts";
export type { PolicySlug, PolicySeed } from "./policyDrafts";

export type PolicyPageRecord = {
  slug: string;
  title: string;
  description: string | null;
  content: string;
  updatedAt: Date;
};

export function serializePolicyPage(page: PolicyPageRecord) {
  return {
    slug: page.slug,
    title: page.title,
    description: page.description,
    content: page.content,
    updatedAt: page.updatedAt,
  };
}

export async function getPolicyPageBySlug(slug: string) {
  const page = await prisma.policyPage.findUnique({
    where: { slug },
    select: { slug: true, title: true, description: true, content: true, updatedAt: true },
  });
  return page ? serializePolicyPage(page) : null;
}
