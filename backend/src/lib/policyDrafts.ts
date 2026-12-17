export const POLICY_SLUGS = ["shipping", "returns", "contact", "terms", "privacy"] as const;
export type PolicySlug = (typeof POLICY_SLUGS)[number];

export const DRAFT_MARKER = "[DRAFT - REVIEW WITH LAWYER]";

export type PolicySeed = {
  slug: PolicySlug;
  title: string;
  description: string;
  content: string;
};

/**
 * Draft outlines only, not finished legal wording. They are seeded into the
 * database by migration and editable in the admin panel; every page is clearly
 * marked for review with a lawyer before publishing.
 */
export const POLICY_PAGE_SEEDS: PolicySeed[] = [
  {
    slug: "shipping",
    title: "Shipping",
    description: "Draft shipping information outline for Jerlia orders.",
    content: `${DRAFT_MARKER}

This is a draft outline only, not finished legal wording. Review it with a lawyer and replace it with your own policy before relying on it.

- Where Jerlia ships (currently addresses in the United States only)
- Processing and dispatch times for in-stock rings
- Shipping methods, the flat shipping fee, and delivery estimates
- Tracking details and when they are shared with customers
- What happens with lost, delayed, or damaged shipments
- Address changes, failed deliveries, and returned parcels`,
  },
  {
    slug: "returns",
    title: "Returns",
    description: "Draft returns and refunds outline for Jerlia orders.",
    content: `${DRAFT_MARKER}

This is a draft outline only, not finished legal wording. Review it with a lawyer and replace it with your own policy before relying on it.

- Return window and eligibility (for example unworn items in original packaging)
- How a customer starts a return or exchange, and what information to include
- Who pays return shipping and how refunds are issued and timed
- Ring sizing, resizing, and exchanges
- Any non-returnable or custom items
- Statutory rights that cannot be excluded and how they interact with this policy`,
  },
  {
    slug: "contact",
    title: "Contact",
    description: "Draft contact information outline for Jerlia customer support.",
    content: `${DRAFT_MARKER}

This is a draft outline only, not finished legal wording. Review it with a lawyer and replace it with your own details before relying on it.

- Customer support email address and expected response times
- Support hours and time zone
- What to include when contacting us about an order
- Business or legal name and postal address (to be confirmed)
- How to raise a complaint, return request, or privacy request`,
  },
  {
    slug: "terms",
    title: "Terms and Conditions",
    description: "Draft terms and conditions outline for using Jerlia and placing orders.",
    content: `${DRAFT_MARKER}

This is a draft outline only, not finished legal wording. Review it with a lawyer and replace it with your own terms before relying on it.

- Who we are and how these terms apply to the website and orders
- Eligibility, account use, and order acceptance
- Prices in USD, shipping fees, import duties, and payment processing
- Order confirmation, shipping, and risk or title
- Cancellations, returns, and refunds
- Acceptable use, intellectual property, and product descriptions
- Limitation of liability, governing law, and dispute resolution
- Changes to these terms and how to contact us`,
  },
  {
    slug: "privacy",
    title: "Privacy Policy",
    description: "Draft privacy policy outline for Jerlia customers.",
    content: `${DRAFT_MARKER}

This is a draft outline only, not finished legal wording. Review it with a lawyer and replace it with your own privacy policy before relying on it.

- What personal data we collect (contact, shipping, order, and payment reference data)
- How data is used to process orders, prevent fraud, and provide support
- Payment processing by Razorpay and what data is shared with them
- Service providers such as hosting and email delivery
- Data retention, security, and international transfers
- Your privacy rights and how to make a request
- Cookies and tracking technologies (if any)
- How to contact us about privacy`,
  },
];
