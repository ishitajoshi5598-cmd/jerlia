export type RingBoxIcon = "box" | "certificate" | "cloth" | "card" | "pouch" | "gift";

export type RingBoxItem = {
  icon: RingBoxIcon;
  label: string;
  enabled: boolean;
};

export type PublicRingBoxItem = {
  icon: RingBoxIcon;
  label: string;
};

export type RingTimelineStep = {
  timing: string;
  title: string;
  text: string;
};

export type PublicRingPromiseSection = {
  imageUrl: string | null;
  caption: string;
  label: string;
  heading: string;
  text: string;
  boxItems: PublicRingBoxItem[];
};

export type PublicRingTimelineSection = {
  label: string;
  readyLabel: string;
  heading: string;
  contactLine: string;
  readyContactLine: string;
  steps: RingTimelineStep[];
  deliveryDaysText: string;
  defaultDispatchDays: number;
};

export type PublicRingPageSections = {
  promise: PublicRingPromiseSection | null;
  timeline: PublicRingTimelineSection;
};

export type AdminRingPageSections = {
  promise: {
    imageUrl: string | null;
    caption: string;
    label: string;
    heading: string;
    text: string;
    boxItems: RingBoxItem[];
  };
  timeline: {
    steps: RingTimelineStep[];
    deliveryDaysText: string;
    defaultDispatchDays: number;
  };
};

export const RING_BOX_ICON_OPTIONS: { value: RingBoxIcon; label: string }[] = [
  { value: "box", label: "Ring box" },
  { value: "certificate", label: "Certificate" },
  { value: "cloth", label: "Polishing cloth" },
  { value: "card", label: "Care card" },
  { value: "pouch", label: "Pouch" },
  { value: "gift", label: "Gift" },
];

export const DEFAULT_ADMIN_RING_PAGE_SECTIONS: AdminRingPageSections = {
  promise: {
    imageUrl: null,
    caption: "At the bench, finishing your ring by hand.",
    label: "THE JERLIA PROMISE",
    heading: "Crafted with patience. Made to be kept.",
    text: "Every ring is checked by hand before it leaves us.",
    boxItems: [
      { icon: "box", label: "Ring box", enabled: true },
      { icon: "certificate", label: "Certificate", enabled: false },
      { icon: "cloth", label: "Polishing cloth", enabled: false },
      { icon: "card", label: "Care card", enabled: false },
      { icon: "pouch", label: "Travel pouch", enabled: false },
      { icon: "gift", label: "Gift wrapping", enabled: false },
    ],
  },
  timeline: {
    steps: [
      { timing: "TODAY", title: "You choose", text: "Pick your metal, carat and size." },
      { timing: "WITHIN 24 HOURS", title: "We confirm", text: "We check your order details with you." },
      { timing: "{dispatchDays} DAYS", title: "We make it", text: "Handmade for you in about {dispatchDays} days." },
      {
        timing: "INSURED & TRACKED",
        title: "It travels to you",
        text: "Insured delivery to the USA, usually {deliveryDaysText}.",
      },
    ],
    deliveryDaysText: "7–10 business days",
    defaultDispatchDays: 15,
  },
};
