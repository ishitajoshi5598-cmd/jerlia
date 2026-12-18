export const RING_BOX_ICON_KEYS = ["box", "certificate", "cloth", "card", "pouch", "gift"] as const;
export type RingBoxIcon = (typeof RING_BOX_ICON_KEYS)[number];

export type RingBoxItem = {
  icon: RingBoxIcon;
  label: string;
  enabled: boolean;
};

export type RingTimelineStep = {
  timing: string;
  title: string;
  text: string;
};

export type RingPromiseContent = {
  imageUrl: string | null;
  caption: string;
  label: string;
  heading: string;
  text: string;
  boxItems: RingBoxItem[];
};

export type RingTimelineContent = {
  steps: RingTimelineStep[];
  deliveryDaysText: string;
  defaultDispatchDays: number;
};

export type RingPageSections = {
  promise: RingPromiseContent;
  timeline: RingTimelineContent;
};

export const RING_PAGE_TIMELINE_LABEL = "MADE TO ORDER";
export const RING_PAGE_TIMELINE_READY_LABEL = "READY TO SHIP";
export const RING_PAGE_TIMELINE_HEADING = "From your choice to your hand";
export const RING_PAGE_TIMELINE_CONTACT_LINE =
  "Need a different size or a change? Contact us before production starts.";
export const RING_PAGE_TIMELINE_READY_CONTACT_LINE =
  "Need a different size or a change? Contact us before your ring is dispatched.";

export const DEFAULT_RING_PAGE_SECTIONS: RingPageSections = {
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

function cloneDefaults(): RingPageSections {
  return {
    promise: {
      ...DEFAULT_RING_PAGE_SECTIONS.promise,
      boxItems: DEFAULT_RING_PAGE_SECTIONS.promise.boxItems.map((item) => ({ ...item })),
    },
    timeline: {
      ...DEFAULT_RING_PAGE_SECTIONS.timeline,
      steps: DEFAULT_RING_PAGE_SECTIONS.timeline.steps.map((step) => ({ ...step })),
    },
  };
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function textOr(value: unknown, fallback: string, max: number, allowEmpty = false): string {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim();
  if (!trimmed) return allowEmpty ? "" : fallback;
  return trimmed.length <= max ? trimmed : fallback;
}

function localImageUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 500) return null;
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("..")) return null;
  return trimmed;
}

function isBoxIcon(value: unknown): value is RingBoxIcon {
  return typeof value === "string" && (RING_BOX_ICON_KEYS as readonly string[]).includes(value);
}

function parseBoxItems(value: unknown): RingBoxItem[] {
  if (!Array.isArray(value)) {
    return DEFAULT_RING_PAGE_SECTIONS.promise.boxItems.map((item) => ({ ...item }));
  }
  if (value.length > RING_BOX_ICON_KEYS.length) {
    return DEFAULT_RING_PAGE_SECTIONS.promise.boxItems.map((item) => ({ ...item }));
  }
  const parsed: RingBoxItem[] = [];
  const seen = new Set<RingBoxIcon>();
  for (const entry of value) {
    const raw = asRecord(entry);
    if (!raw || !isBoxIcon(raw.icon) || typeof raw.label !== "string" || typeof raw.enabled !== "boolean") {
      return DEFAULT_RING_PAGE_SECTIONS.promise.boxItems.map((item) => ({ ...item }));
    }
    const label = raw.label.trim();
    if (!label || label.length > 60 || seen.has(raw.icon)) {
      return DEFAULT_RING_PAGE_SECTIONS.promise.boxItems.map((item) => ({ ...item }));
    }
    seen.add(raw.icon);
    parsed.push({ icon: raw.icon, label, enabled: raw.enabled });
  }
  return parsed;
}

function parseSteps(value: unknown): RingTimelineStep[] {
  if (!Array.isArray(value) || value.length !== DEFAULT_RING_PAGE_SECTIONS.timeline.steps.length) {
    return DEFAULT_RING_PAGE_SECTIONS.timeline.steps.map((step) => ({ ...step }));
  }
  const parsed: RingTimelineStep[] = [];
  for (const entry of value) {
    const raw = asRecord(entry);
    if (!raw) return DEFAULT_RING_PAGE_SECTIONS.timeline.steps.map((step) => ({ ...step }));
    const timing = textOr(raw.timing, "", 40);
    const title = textOr(raw.title, "", 80);
    const text = textOr(raw.text, "", 200);
    if (!timing || !title || !text) {
      return DEFAULT_RING_PAGE_SECTIONS.timeline.steps.map((step) => ({ ...step }));
    }
    parsed.push({ timing, title, text });
  }
  return parsed;
}

/** Parses the stored JSON, filling any missing or malformed part with defaults. */
export function parseRingPageSections(value: unknown): RingPageSections {
  const defaults = cloneDefaults();
  const root = asRecord(value);
  if (!root) return defaults;

  const promiseRaw = asRecord(root.promise);
  const promise: RingPromiseContent = promiseRaw
    ? {
        imageUrl: localImageUrl(promiseRaw.imageUrl),
        caption: textOr(promiseRaw.caption, defaults.promise.caption, 200, true),
        label: textOr(promiseRaw.label, defaults.promise.label, 60),
        heading: textOr(promiseRaw.heading, defaults.promise.heading, 120),
        text: textOr(promiseRaw.text, defaults.promise.text, 200),
        boxItems: parseBoxItems(promiseRaw.boxItems),
      }
    : defaults.promise;

  const timelineRaw = asRecord(root.timeline);
  const timeline: RingTimelineContent = timelineRaw
    ? {
        steps: parseSteps(timelineRaw.steps),
        deliveryDaysText: textOr(timelineRaw.deliveryDaysText, defaults.timeline.deliveryDaysText, 60),
        defaultDispatchDays:
          typeof timelineRaw.defaultDispatchDays === "number" &&
          Number.isInteger(timelineRaw.defaultDispatchDays) &&
          timelineRaw.defaultDispatchDays >= 1 &&
          timelineRaw.defaultDispatchDays <= 90
            ? timelineRaw.defaultDispatchDays
            : defaults.timeline.defaultDispatchDays,
      }
    : defaults.timeline;

  return { promise, timeline };
}

export function enabledBoxItems(items: RingBoxItem[]): { icon: RingBoxIcon; label: string }[] {
  return items.filter((item) => item.enabled).map(({ icon, label }) => ({ icon, label }));
}

export function isRingPromiseVisible(promise: RingPromiseContent): boolean {
  return Boolean(promise.imageUrl) || promise.boxItems.some((item) => item.enabled);
}

export function resolveDispatchDays(dispatchDays: unknown, fallback: number): number {
  return typeof dispatchDays === "number" && Number.isInteger(dispatchDays) && dispatchDays > 0
    ? dispatchDays
    : fallback;
}

export function resolveTimelineSteps(
  sections: RingPageSections,
  madeToOrder: boolean,
  productDispatchDays: unknown
): RingTimelineStep[] {
  const dispatchDays = resolveDispatchDays(productDispatchDays, sections.timeline.defaultDispatchDays);
  const replace = (value: string) =>
    value
      .replaceAll("{dispatchDays}", String(dispatchDays))
      .replaceAll("{deliveryDaysText}", sections.timeline.deliveryDaysText);

  return sections.timeline.steps.flatMap((step, index) => {
    if (!madeToOrder && index === 2) return [];
    return [
      {
        timing: replace(step.timing),
        title: replace(step.title),
        text: replace(step.text),
      },
    ];
  });
}

/** Admin payload: every configured item, including items switched off. */
export function serializeAdminRingPageSections(sections: RingPageSections): RingPageSections {
  return {
    promise: { ...sections.promise, boxItems: sections.promise.boxItems.map((item) => ({ ...item })) },
    timeline: { ...sections.timeline, steps: sections.timeline.steps.map((step) => ({ ...step })) },
  };
}

/** Public payload: hides the promise section when it has nothing to show and never exposes disabled box items. */
export function serializePublicRingPageSections(sections: RingPageSections) {
  return {
    promise: isRingPromiseVisible(sections.promise)
      ? {
          imageUrl: sections.promise.imageUrl,
          caption: sections.promise.caption,
          label: sections.promise.label,
          heading: sections.promise.heading,
          text: sections.promise.text,
          boxItems: enabledBoxItems(sections.promise.boxItems),
        }
      : null,
    timeline: {
      label: RING_PAGE_TIMELINE_LABEL,
      readyLabel: RING_PAGE_TIMELINE_READY_LABEL,
      heading: RING_PAGE_TIMELINE_HEADING,
      contactLine: RING_PAGE_TIMELINE_CONTACT_LINE,
      readyContactLine: RING_PAGE_TIMELINE_READY_CONTACT_LINE,
      steps: sections.timeline.steps.map((step) => ({ ...step })),
      deliveryDaysText: sections.timeline.deliveryDaysText,
      defaultDispatchDays: sections.timeline.defaultDispatchDays,
    },
  };
}
