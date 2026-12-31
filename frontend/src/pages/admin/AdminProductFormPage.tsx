import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { useDocumentTitle } from "../../lib/useDocumentTitle";
import { ResponsiveImage } from "../../components/ResponsiveImage";
import { VideoUploadField } from "./AdminFormFields";
import { DetailBoxesEditor, newDetailBox, type DetailBoxForm } from "./DetailBoxesEditor";
import { useAdminAuth } from "../../lib/adminAuth";
import { useUnsavedChanges } from "../../lib/adminLeave";
import {
  adminRequest,
  adminUploadImage,
  adminListPairingOptions,
  type AdminPairingOption,
  type AdminProduct,
} from "../../lib/adminApi";
import { centsToDollarInput } from "../../lib/format";
import { STONE_SHAPES } from "../../lib/stones";
import { labelForShape } from "../../lib/catalog";
import {
  METAL_OPTIONS,
  SHAPE_OPTIONS,
  STONE_OPTIONS,
  STYLE_OPTIONS,
  SIZE_OPTIONS,
  formatEnumLabel,
  formatMetal,
} from "../../lib/catalog";
import {
  CATEGORY_RULES,
  CATEGORY_SLUGS,
  CHAIN_LENGTHS,
  ONE_SIZE,
  categoryRules,
  isCategorySlug,
  type CategorySlug,
} from "../../lib/categories";
import type { ProductOptionGroupKind } from "../../lib/types";

type VariantForm = {
  id?: number;
  ringSize: string;
  stock: string;
  sku: string;
  priceAdjustment: string;
};

type ImageForm = {
  key: string;
  url: string;
  altText: string;
  metal: string;
};

type OptionValueForm = {
  value: string;
  label: string;
  enabled: boolean;
  priceAdjustment: string;
};

type OptionGroupForm = {
  kind: ProductOptionGroupKind;
  label: string;
  enabled: boolean;
  options: OptionValueForm[];
};

const OPTION_GROUP_PRESETS: {
  kind: ProductOptionGroupKind;
  label: string;
  options: { value: string; label: string }[];
}[] = [
  {
    kind: "METAL_COLOUR",
    label: "Metal colour",
    options: [
      { value: "YELLOW_GOLD", label: "Yellow gold" },
      { value: "WHITE_GOLD", label: "White gold" },
      { value: "ROSE_GOLD", label: "Rose gold" },
      { value: "PLATINUM", label: "Platinum" },
    ],
  },
  {
    kind: "PURITY",
    label: "Purity",
    options: [
      { value: "10K", label: "10K" },
      { value: "14K", label: "14K" },
      { value: "18K", label: "18K" },
      { value: "PT950", label: "PT950" },
    ],
  },
  {
    kind: "CARAT",
    label: "Carat",
    options: [
      { value: "1ct", label: "1ct" },
      { value: "1.5ct", label: "1.5ct" },
      { value: "2ct", label: "2ct" },
      { value: "2.5ct", label: "2.5ct" },
      { value: "3ct", label: "3ct" },
      { value: "3.5ct", label: "3.5ct" },
      { value: "4ct", label: "4ct" },
    ],
  },
];

const OPTION_GROUP_KIND_LABELS: Record<ProductOptionGroupKind, string> = {
  METAL_COLOUR: "metal colour",
  PURITY: "purity",
  CARAT: "carat",
};

function defaultOptionGroups(): OptionGroupForm[] {
  return OPTION_GROUP_PRESETS.map((preset) => ({
    kind: preset.kind,
    label: preset.label,
    enabled: false,
    options: preset.options.map((option) => ({
      ...option,
      enabled: true,
      priceAdjustment: "0.00",
    })),
  }));
}

function optionGroupsFromProduct(product: AdminProduct): OptionGroupForm[] {
  return OPTION_GROUP_PRESETS.map((preset) => {
    const saved = (product.optionGroups ?? []).find((group) => group.kind === preset.kind);
    const savedOptions = saved?.options ?? [];
    const options: OptionValueForm[] = preset.options.map((presetOption) => {
      const savedOption = savedOptions.find((option) => option.value === presetOption.value);
      return {
        value: presetOption.value,
        label: presetOption.label,
        enabled: savedOption?.enabled ?? true,
        priceAdjustment: centsToDollarInput(savedOption?.priceAdjustment ?? 0),
      };
    });
    for (const savedOption of savedOptions) {
      if (!options.some((option) => option.value === savedOption.value)) {
        options.push({
          value: savedOption.value,
          label: savedOption.label,
          enabled: savedOption.enabled,
          priceAdjustment: centsToDollarInput(savedOption.priceAdjustment),
        });
      }
    }
    return {
      kind: preset.kind,
      label: saved?.label || preset.label,
      enabled: Boolean(saved),
      options,
    };
  });
}

let imageKeySeq = 0;
function nextImageKey(): string {
  imageKeySeq += 1;
  return `image-${imageKeySeq}`;
}

const labelClass = "block text-sm text-midnight";
const inputClass = "mt-2 w-full min-w-0 border border-line bg-white px-3 py-2 text-sm text-midnight";
const cellInputClass = "w-full min-w-0 border border-line bg-white px-2 py-2 text-sm text-midnight";
const cellLabelClass = "mb-1.5 block text-xs text-midnight md:sr-only";

const BADGE_OPTIONS = [
  { value: "", label: "None" },
  { value: "NEW", label: "New" },
  { value: "BEST_SELLER", label: "Best seller" },
  { value: "LIMITED", label: "Limited" },
] as const;

function dollarsToCents(value: string): number | null {
  const trimmed = value.trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(trimmed)) return null;
  const [whole, fraction = ""] = trimmed.split(".");
  const cents = Number(whole) * 100 + Number((fraction + "00").slice(0, 2));
  return Number.isSafeInteger(cents) ? cents : null;
}

const blankVariant = (ringSize: string): VariantForm => ({
  ringSize,
  stock: "0",
  sku: "",
  priceAdjustment: "0.00",
});

/** Fresh rows for a category: ring sizes, the five chain lengths, or one earring row. */
function newVariantDefaults(slug: CategorySlug): VariantForm[] {
  const sizeType = CATEGORY_RULES[slug].sizeType;
  if (sizeType === "CHAIN_LENGTH") return CHAIN_LENGTHS.map((length) => blankVariant(length));
  if (sizeType === "NONE") return [blankVariant(ONE_SIZE)];
  return SIZE_OPTIONS.map((size) => blankVariant(size));
}

function variantForm(v: AdminProduct["variants"][number]): VariantForm {
  return {
    id: v.id,
    ringSize: v.ringSize,
    stock: String(v.stock),
    sku: v.sku,
    priceAdjustment: v.priceAdjustment === null ? "0.00" : centsToDollarInput(v.priceAdjustment),
  };
}

function categoryOfProduct(product: AdminProduct): CategorySlug {
  return isCategorySlug(product.category?.slug) ? product.category.slug : "rings";
}

function variantsFromProduct(product: AdminProduct): VariantForm[] {
  const slug = categoryOfProduct(product);
  const sizeType = CATEGORY_RULES[slug].sizeType;
  const saved = product.variants.map(variantForm);
  if (sizeType === "CHAIN_LENGTH") {
    return CHAIN_LENGTHS.map(
      (length) => saved.find((v) => v.ringSize === length) ?? blankVariant(length)
    );
  }
  if (sizeType === "NONE") return [saved[0] ?? blankVariant(ONE_SIZE)];
  return saved;
}

/**
 * Rows after a category change. Ring and wedding-ring rows are kept; a new
 * size type starts clean rows so stale values never leak into another category.
 */
function variantsForCategorySwitch(
  from: CategorySlug,
  to: CategorySlug,
  current: VariantForm[]
): VariantForm[] {
  const fromType = CATEGORY_RULES[from].sizeType;
  const toType = CATEGORY_RULES[to].sizeType;
  if (fromType === toType) return current;
  if (toType === "CHAIN_LENGTH") {
    return CHAIN_LENGTHS.map((length) => {
      const match = current.find((v) => v.ringSize === length);
      return match ? { ...match, id: undefined, ringSize: length } : blankVariant(length);
    });
  }
  if (toType === "NONE") {
    const match = current.find((v) => v.ringSize === ONE_SIZE);
    return match ? [{ ...match, id: undefined, ringSize: ONE_SIZE }] : [blankVariant(ONE_SIZE)];
  }
  return newVariantDefaults(to);
}

/** True when switching category would throw away something the admin typed. */
function categorySwitchLosesWork(
  from: CategorySlug,
  to: CategorySlug,
  state: {
    variants: VariantForm[];
    isSetting: boolean;
    settingShapes: string[];
    shape: string;
    optionGroups: OptionGroupForm[];
  }
): boolean {
  const fromRules = CATEGORY_RULES[from];
  const toRules = CATEGORY_RULES[to];
  if (
    fromRules.sizeType !== toRules.sizeType &&
    state.variants.some(
      (v) =>
        (v.stock.trim() !== "" && v.stock.trim() !== "0") ||
        v.sku.trim() !== "" ||
        (v.priceAdjustment.trim() !== "" && v.priceAdjustment.trim() !== "0.00")
    )
  ) {
    return true;
  }
  if (!toRules.allowsSetting && (state.isSetting || state.settingShapes.length > 0)) return true;
  if (!toRules.allowsStoneBuilder && state.shape) return true;
  const carat = state.optionGroups.find((group) => group.kind === "CARAT");
  if (!toRules.allowsStoneBuilder && carat?.enabled) return true;
  return false;
}

export function AdminProductFormPage() {
  const { id } = useParams<{ id: string }>();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { csrfToken } = useAdminAuth();
  useDocumentTitle(isEdit ? "Edit product | Aaveri Admin" : "New product | Aaveri Admin", { noindex: true });

  const [category, setCategory] = useState<CategorySlug>("rings");
  const rules = categoryRules(category);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [detailBoxes, setDetailBoxes] = useState<DetailBoxForm[]>([]);
  const [basePrice, setBasePrice] = useState("");
  const [metal, setMetal] = useState<string>(METAL_OPTIONS[0].value);
  const [purity, setPurity] = useState("18K");
  const [stone, setStone] = useState<string>(STONE_OPTIONS[0].value);
  const [shape, setShape] = useState("");
  const [style, setStyle] = useState<string>(STYLE_OPTIONS[0].value);
  const [weightGrams, setWeightGrams] = useState("");
  const [sideStones, setSideStones] = useState("");
  const [bandWidthMm, setBandWidthMm] = useState("");
  const [settingHeightMm, setSettingHeightMm] = useState("");
  const [hsCode, setHsCode] = useState("7113");
  const [onHandImageUrl, setOnHandImageUrl] = useState<string | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [badge, setBadge] = useState("");
  const [compareAtPrice, setCompareAtPrice] = useState("");
  const [isFeatured, setIsFeatured] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [madeToOrder, setMadeToOrder] = useState(false);
  const [isSetting, setIsSetting] = useState(false);
  const [settingShapes, setSettingShapes] = useState<string[]>([]);
  const [dispatchDays, setDispatchDays] = useState("3");
  const [images, setImages] = useState<ImageForm[]>([]);
  const [variants, setVariants] = useState<VariantForm[]>(() => newVariantDefaults("rings"));
  const [optionGroups, setOptionGroups] = useState<OptionGroupForm[]>(() => defaultOptionGroups());
  const [pairIds, setPairIds] = useState<number[]>([]);
  const [pairingOptions, setPairingOptions] = useState<AdminPairingOption[]>([]);
  const [pairingsLoading, setPairingsLoading] = useState(true);
  const [pairingsError, setPairingsError] = useState<string | null>(null);

  const [loading, setLoading] = useState(isEdit);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [onHandUploading, setOnHandUploading] = useState(false);
  const [onHandUploadError, setOnHandUploadError] = useState<string | null>(null);
  const clearLeaveGuard = useUnsavedChanges(
    {
      category, name, slug, description, detailBoxes, basePrice, metal, purity, stone, shape, style,
      weightGrams, sideStones, bandWidthMm, settingHeightMm, hsCode, onHandImageUrl, videoUrl, badge, compareAtPrice, isFeatured,
      isActive, madeToOrder, isSetting, settingShapes, dispatchDays, images, variants, optionGroups, pairIds,
    },
    !loading
  );

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      setLoadError(null);
      try {
        const res = await adminRequest<{ product: AdminProduct }>(`/api/admin/products/${id}`);
        if (cancelled) return;
        const p = res.product;
        setCategory(categoryOfProduct(p));
        setName(p.name);
        setSlug(p.slug);
        setDescription(p.description);
        setDetailBoxes(p.detailBoxes.map((box) => newDetailBox(box.title, box.text)));
        setBasePrice(centsToDollarInput(p.basePrice));
        setMetal(p.metal);
        setPurity(p.purity);
        setStone(p.stone);
        setShape(p.shape ?? "");
        setStyle(p.style);
        setWeightGrams(p.weightGrams ?? "");
        setSideStones(p.sideStones ?? "");
        setBandWidthMm(p.bandWidthMm ?? "");
        setSettingHeightMm(p.settingHeightMm ?? "");
        setHsCode(p.hsCode);
        setOnHandImageUrl(p.onHandImageUrl ?? null);
        setVideoUrl(p.videoUrl ?? null);
        setBadge(p.badge ?? "");
        setCompareAtPrice(p.compareAtPrice === null ? "" : centsToDollarInput(p.compareAtPrice));
        setIsFeatured(p.isFeatured);
        setIsActive(p.isActive);
        setMadeToOrder(p.madeToOrder);
        setIsSetting(p.isSetting);
        setSettingShapes(p.settingShapes);
        setDispatchDays(String(p.dispatchDays));
        setImages(
          p.images.map((img) => ({
            key: nextImageKey(),
            url: img.url,
            altText: img.altText,
            metal: img.metal ?? "",
          }))
        );
        setVariants(variantsFromProduct(p));
        setOptionGroups(optionGroupsFromProduct(p));
        setPairIds(
          p.pairings
            .filter((pairing) => pairing.pairedProduct.isActive)
            .map((pairing) => pairing.pairedProduct.id)
            .slice(0, 4)
        );
      } catch (err) {
        if (!cancelled) setLoadError(err instanceof Error ? err.message : "Unable to load product.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id]);

  useEffect(() => {
    let cancelled = false;
    setPairingsLoading(true);
    setPairingsError(null);
    adminListPairingOptions(id ? Number(id) : undefined)
      .then((items) => {
        if (!cancelled) setPairingOptions(items);
      })
      .catch((err) => {
        if (!cancelled) setPairingsError(err instanceof Error ? err.message : "Unable to load active products.");
      })
      .finally(() => {
        if (!cancelled) setPairingsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  function togglePair(pairId: number) {
    setPairIds((prev) => {
      if (prev.includes(pairId)) return prev.filter((value) => value !== pairId);
      if (prev.length >= 4) return prev;
      return [...prev, pairId];
    });
  }

  function updateVariant(index: number, patch: Partial<VariantForm>) {
    setVariants((prev) => prev.map((v, i) => (i === index ? { ...v, ...patch } : v)));
  }

  function addVariant() {
    setVariants((prev) => [...prev, blankVariant("")]);
  }

  function removeVariant(index: number) {
    setVariants((prev) => prev.filter((_, i) => i !== index));
  }

  function changeCategory(next: CategorySlug): boolean {
    if (next === category) return true;
    const nextRules = CATEGORY_RULES[next];
    if (categorySwitchLosesWork(category, next, { variants, isSetting, settingShapes, shape, optionGroups })) {
      const message =
        `Switching to ${nextRules.name} will clear values that do not apply to this category` +
        " (sizes or lengths, stock or price rows, shape, centre-stone settings or carat options). Continue?";
      if (!window.confirm(message)) return false;
    }
    const nextVariants = variantsForCategorySwitch(category, next, variants);
    setCategory(next);
    setVariants(nextVariants);
    if (!nextRules.allowedStyles.includes(style)) setStyle(nextRules.allowedStyles[0]);
    if (!nextRules.allowsSetting) {
      setIsSetting(false);
      setSettingShapes([]);
    }
    if (!nextRules.allowsStoneBuilder) {
      setShape("");
      setOptionGroups((prev) =>
        prev.map((group) => (group.kind === "CARAT" ? { ...group, enabled: false } : group))
      );
    }
    return true;
  }

  function updateImage(index: number, patch: Partial<ImageForm>) {
    setImages((prev) => prev.map((img, i) => (i === index ? { ...img, ...patch } : img)));
  }

  function removeImage(index: number) {
    setImages((prev) => prev.filter((_, i) => i !== index));
  }

  function moveImage(index: number, direction: -1 | 1) {
    setImages((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  function makeMainImage(index: number) {
    setImages((prev) => {
      if (index <= 0 || index >= prev.length) return prev;
      return [prev[index], ...prev.slice(0, index), ...prev.slice(index + 1)];
    });
  }

  function updateOptionGroup(kind: ProductOptionGroupKind, patch: Partial<OptionGroupForm>) {
    setOptionGroups((prev) => prev.map((group) => (group.kind === kind ? { ...group, ...patch } : group)));
  }

  function updateOptionValue(kind: ProductOptionGroupKind, index: number, patch: Partial<OptionValueForm>) {
    setOptionGroups((prev) =>
      prev.map((group) =>
        group.kind === kind
          ? { ...group, options: group.options.map((option, i) => (i === index ? { ...option, ...patch } : option)) }
          : group
      )
    );
  }

  // Any carat weight can be added, so each product has its own sizes.
  const [newCarat, setNewCarat] = useState("");
  function addCarat() {
    const weight = Number(newCarat.trim().replace(/ct$/i, ""));
    if (!(weight > 0 && weight <= 30)) return;
    const value = `${weight}ct`;
    setOptionGroups((prev) =>
      prev.map((group) =>
        group.kind !== "CARAT"
          ? group
          : {
              ...group,
              options: group.options.some((option) => option.value === value)
                ? group.options.map((option) => (option.value === value ? { ...option, enabled: true } : option))
                : [...group.options, { value, label: value, enabled: true, priceAdjustment: "0.00" }],
            }
      )
    );
    setNewCarat("");
  }

  async function onFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !csrfToken) return;
    setUploadError(null);
    if (file.size > 5 * 1024 * 1024) {
      setUploadError("Image must be 5 MB or smaller.");
      return;
    }
    setUploading(true);
    try {
      const uploaded = await adminUploadImage(file, csrfToken);
      setImages((prev) => [
        ...prev,
        {
          key: nextImageKey(),
          url: uploaded.url,
          altText: file.name.replace(/\.[^.]+$/, "") || "Product image",
          metal: "",
        },
      ]);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Unable to upload image.");
    } finally {
      setUploading(false);
    }
  }

  async function onOnHandFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !csrfToken) return;
    setOnHandUploadError(null);
    if (file.size > 5 * 1024 * 1024) {
      setOnHandUploadError("Image must be 5 MB or smaller.");
      return;
    }
    setOnHandUploading(true);
    try {
      const uploaded = await adminUploadImage(file, csrfToken);
      setOnHandImageUrl(uploaded.url);
    } catch (err) {
      setOnHandUploadError(err instanceof Error ? err.message : "Unable to upload image.");
    } finally {
      setOnHandUploading(false);
    }
  }

  function validate(): string | null {
    if (!name.trim()) return "Name is required.";
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug.trim())) {
      return "Slug must be lowercase letters, numbers and single hyphens.";
    }
    if (!description.trim()) return "Description is required.";
    const unfinished = detailBoxes.findIndex((box) => !box.title.trim() || !box.text.trim());
    if (isSetting && rules.allowsSetting && settingShapes.length === 0) {
      return "Choose at least one stone shape that fits this setting.";
    }
    if (!rules.allowedStyles.includes(style)) {
      return `Choose a style that fits ${rules.name}.`;
    }
    if (unfinished >= 0) return `Box ${unfinished + 1} needs a title and text, or remove it.`;
    if (!/^\d+(\.\d{1,2})?$/.test(basePrice.trim())) {
      return "Base price must be a dollar amount, e.g. 1250.00.";
    }
    const trimmedCompareAt = compareAtPrice.trim();
    if (trimmedCompareAt) {
      const compareCents = dollarsToCents(trimmedCompareAt);
      if (compareCents === null) {
        return "Compare-at price must be a dollar amount, e.g. 1500.00.";
      }
      const baseCents = dollarsToCents(basePrice);
      if (baseCents !== null && compareCents <= baseCents) {
        return "Compare-at price must be higher than the base price.";
      }
    }
    if (!/^\d{4,10}$/.test(hsCode.trim())) {
      return "HS code must be 4 to 10 digits (default 7113 for jewellery).";
    }
    if (!purity.trim()) return "Purity is required.";
    for (const [label, value, max] of [
      ["Weight", weightGrams, 9999],
      ["Band width", bandWidthMm, 30],
      ["Setting height", settingHeightMm, 30],
    ] as const) {
      const typed = value.trim();
      if (!typed) continue;
      if (!/^\d{1,4}(\.\d{1,2})?$/.test(typed) || Number(typed) <= 0 || Number(typed) > max) {
        return `${label} must be more than 0 and at most ${max}, with up to 2 decimals. Leave it blank if you do not know it.`;
      }
    }
    if (variants.length === 0) {
      return rules.sizeType === "NONE" ? "Stock details are required." : "At least one size is required.";
    }

    const suffixFor = (value: string): string => {
      if (rules.sizeType === "CHAIN_LENGTH") return ` for chain length ${value} in`;
      if (rules.sizeType === "NONE") return "";
      return ` for size ${value || "?"}`;
    };

    if (rules.sizeType === "NONE") {
      if (variants.length !== 1 || variants[0].ringSize.trim() !== ONE_SIZE) {
        return "Earrings use a single stock row.";
      }
    }
    if (rules.sizeType === "CHAIN_LENGTH") {
      const values = variants.map((v) => v.ringSize.trim());
      if (
        values.length !== CHAIN_LENGTHS.length ||
        CHAIN_LENGTHS.some((length) => !values.includes(length))
      ) {
        return "Necklaces need a stock row for each chain length from 16 to 24 in.";
      }
    }

    for (const v of variants) {
      const value = v.ringSize.trim();
      const suffix = suffixFor(value);
      if (rules.sizeType === "RING" && !/^\d{1,2}(?:\.\d)?$/.test(value)) {
        return "Enter a valid ring size for every row.";
      }
      if (!/^\d+$/.test(v.stock.trim())) {
        return `Stock${suffix} must be a whole number of zero or more.`;
      }
      if (!/^[A-Za-z0-9._-]+$/.test(v.sku.trim())) {
        return `Enter a valid SKU${suffix}.`;
      }
      if (!/^-?\d+(\.\d{1,2})?$/.test(v.priceAdjustment.trim())) {
        return `Price adjustment${suffix} must be a dollar amount, e.g. -5.00.`;
      }
    }

    if (rules.sizeType === "RING") {
      const sizes = variants.map((v) => v.ringSize.trim());
      if (new Set(sizes).size !== sizes.length) return "Ring sizes must be unique.";
    }

    if (!/^\d+$/.test(dispatchDays.trim())) {
      return "Ships in (business days) must be a whole number from 1 to 90.";
    }
    const dispatchNum = Number(dispatchDays.trim());
    if (dispatchNum < 1 || dispatchNum > 90) {
      return "Ships in (business days) must be a whole number from 1 to 90.";
    }

    for (const group of optionGroups) {
      if (!group.enabled) continue;
      if (!group.label.trim()) {
        return `Enter a heading for the ${OPTION_GROUP_KIND_LABELS[group.kind]} option group.`;
      }
      if (!group.options.some((option) => option.enabled)) {
        return `Enable at least one ${OPTION_GROUP_KIND_LABELS[group.kind]} option, or switch the group off.`;
      }
      for (const option of group.options) {
        if (!/^-?\d+(?:\.\d{1,2})?$/.test(option.priceAdjustment.trim())) {
          return `Price adjustment for ${option.label} (${OPTION_GROUP_KIND_LABELS[group.kind]}) must be a dollar amount, e.g. -150.00.`;
        }
      }
    }

    if (pairIds.length > 4) {
      return `Choose up to 4 ${rules.itemNounPlural} to pair with this ${rules.itemNoun}.`;
    }
    if (id && pairIds.includes(Number(id))) {
      return `A ${rules.itemNoun} cannot be paired with itself.`;
    }

    return null;
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const validation = validate();
    if (validation) {
      setFormError(validation);
      return;
    }
    if (!csrfToken) {
      setFormError("Session expired. Please log in again.");
      return;
    }

    setSaving(true);
    setFormError(null);
    try {
      const payload = {
        categorySlug: category,
        name: name.trim(),
        slug: slug.trim(),
        description: description.trim(),
        detailBoxes: detailBoxes.map((box) => ({ title: box.title.trim(), text: box.text.trim() })),
        basePriceDollars: basePrice.trim(),
        metal,
        purity: purity.trim(),
        stone,
        shape: shape || null,
        style,
        weightGrams: weightGrams.trim(),
        sideStones: sideStones.trim(),
        bandWidthMm: rules.usesRingSize ? bandWidthMm.trim() : "",
        settingHeightMm: rules.usesRingSize ? settingHeightMm.trim() : "",
        hsCode: hsCode.trim(),
        onHandImageUrl: onHandImageUrl || null,
        videoUrl,
        badge: badge || null,
        compareAtPriceDollars: compareAtPrice.trim() || null,
        isFeatured,
        isActive,
        madeToOrder,
        isSetting,
        settingShapes,
        dispatchDays: Number(dispatchDays.trim()),
        images: images.map((img) => ({
          url: img.url,
          altText: img.altText.trim() || name.trim() || "Product image",
          metal: img.metal || null,
        })),
        variants: variants.map((v) => ({
          ...(v.id !== undefined ? { id: v.id } : {}),
          ringSize: v.ringSize.trim(),
          stock: Number(v.stock),
          sku: v.sku.trim(),
          priceAdjustmentDollars: v.priceAdjustment.trim(),
        })),
        optionGroups: optionGroups
          .filter((group) => group.enabled)
          .map((group) => ({
            kind: group.kind,
            label: group.label.trim(),
            options: group.options.map((option) => ({
              value: option.value,
              label: option.label,
              priceAdjustmentDollars: option.priceAdjustment.trim(),
              enabled: option.enabled,
            })),
          })),
        pairIds,
      };

      if (isEdit && id) {
        await adminRequest(`/api/admin/products/${id}`, { method: "PATCH", csrfToken, body: payload });
      } else {
        await adminRequest("/api/admin/products", { method: "POST", csrfToken, body: payload });
      }
      clearLeaveGuard();
      navigate("/admin/products");
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Unable to save product.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <p className="text-sm text-midnight">Loading product…</p>;
  }

  if (loadError) {
    return (
      <div>
        <div className="border border-line bg-paper p-6 max-w-2xl">
          <p className="text-sm text-midnight">{loadError}</p>
          <Link to="/admin/products" className="mt-3 inline-block text-sm text-midnight underline underline-offset-4">
            Back to products
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full min-w-0 max-w-4xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[13px] text-stone">Catalog</p>
          <h1 className="mt-2 font-serif text-4xl text-midnight">{isEdit ? "Edit product" : "New product"}</h1>
        </div>
        <Link to="/admin/products" className="text-sm text-midnight underline underline-offset-4 hover:text-midnight">
          Back to products
        </Link>
      </div>

      <form onSubmit={onSubmit} className="mt-8 min-w-0 space-y-10">
        <fieldset className="min-w-0 space-y-5">
          <legend className="font-serif text-2xl text-midnight">Details</legend>
          <div className="sm:max-w-xs">
            <label htmlFor="product-category" className={labelClass}>Category</label>
            <select
              id="product-category"
              value={category}
              onChange={(e) => {
                const next = e.target.value;
                if (!isCategorySlug(next)) return;
                if (!changeCategory(next)) e.target.value = category;
              }}
              className={inputClass}
            >
              {CATEGORY_SLUGS.map((slug) => (
                <option key={slug} value={slug}>
                  {CATEGORY_RULES[slug].name}
                </option>
              ))}
            </select>
            <p className="mt-1 text-xs text-stone">
              Products appear on this category&apos;s page in the shop. A product that appears in
              an order cannot change category.
            </p>
          </div>
          <div>
            <label htmlFor="product-name" className={labelClass}>Name</label>
            <input id="product-name" type="text" value={name} onChange={(e) => setName(e.target.value)} className={inputClass} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <label htmlFor="product-slug" className={labelClass}>Slug</label>
              <input
                id="product-slug"
                type="text"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="e.g. aurora-solitaire-diamond-ring"
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="product-base-price" className={labelClass}>Base price (USD)</label>
              <input
                id="product-base-price"
                type="text"
                inputMode="decimal"
                value={basePrice}
                onChange={(e) => setBasePrice(e.target.value)}
                placeholder="e.g. 1250.00"
                className={inputClass}
              />
              <p className="mt-1 text-xs text-stone">Enter dollars; stored as integer cents.</p>
            </div>
          </div>
          <div className="sm:max-w-xs">
            <label htmlFor="product-hs-code" className={labelClass}>HS code</label>
            <input
              id="product-hs-code"
              type="text"
              inputMode="numeric"
              value={hsCode}
              onChange={(e) => setHsCode(e.target.value)}
              placeholder="7113"
              className={inputClass}
            />
            <p className="mt-1 text-xs text-stone">
              4 to 10 digits, default 7113 for jewellery. Printed on export invoices; country of origin is India.
            </p>
          </div>
          <div>
            <label htmlFor="product-description" className={labelClass}>Description</label>
            <textarea
              id="product-description"
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className={inputClass}
            />
          </div>
          <DetailBoxesEditor boxes={detailBoxes} onChange={setDetailBoxes} />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div>
              <label htmlFor="product-metal" className={labelClass}>Metal</label>
              <select id="product-metal" value={metal} onChange={(e) => setMetal(e.target.value)} className={inputClass}>
                {METAL_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="product-purity" className={labelClass}>Purity</label>
              <input id="product-purity" type="text" value={purity} onChange={(e) => setPurity(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label htmlFor="product-stone" className={labelClass}>Stone</label>
              <select id="product-stone" value={stone} onChange={(e) => setStone(e.target.value)} className={inputClass}>
                {STONE_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="product-style" className={labelClass}>Style</label>
              <select id="product-style" value={style} onChange={(e) => setStyle(e.target.value)} className={inputClass}>
                {STYLE_OPTIONS.filter((o) => rules.allowedStyles.includes(o.value)).map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>
          </div>
          {rules.allowsStoneBuilder ? (
            <div className="sm:max-w-xs">
              <label htmlFor="product-shape" className={labelClass}>Shape (optional)</label>
              <select id="product-shape" value={shape} onChange={(e) => setShape(e.target.value)} className={inputClass}>
                <option value="">Not specified</option>
                {SHAPE_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
              <p className="mt-1 text-xs text-stone">
                Diamond cut shown on ring cards, filters and the product page. Leave blank if unknown.
              </p>
            </div>
          ) : null}
          <div>
            <label htmlFor="product-side-stones" className={labelClass}>Side stones (optional)</label>
            <input
              id="product-side-stones"
              type="text"
              maxLength={160}
              value={sideStones}
              onChange={(e) => setSideStones(e.target.value)}
              placeholder="e.g. Two pear lab diamonds, 0.40 ct in total"
              className={inputClass}
            />
            <p className="mt-1 text-xs text-stone">
              Side stones and measurements appear on the product page. Blank ones are not shown.
            </p>
          </div>
          {rules.usesRingSize ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label htmlFor="product-band-width" className={labelClass}>Band width in mm (optional)</label>
                <input
                  id="product-band-width"
                  type="text"
                  inputMode="decimal"
                  value={bandWidthMm}
                  onChange={(e) => setBandWidthMm(e.target.value)}
                  placeholder="e.g. 1.80"
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="product-setting-height" className={labelClass}>Setting height in mm (optional)</label>
                <input
                  id="product-setting-height"
                  type="text"
                  inputMode="decimal"
                  value={settingHeightMm}
                  onChange={(e) => setSettingHeightMm(e.target.value)}
                  placeholder="e.g. 6.50"
                  className={inputClass}
                />
              </div>
            </div>
          ) : null}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 items-end">
            <div>
              <label htmlFor="product-weight" className={labelClass}>Weight in grams (optional)</label>
              <input
                id="product-weight"
                type="text"
                inputMode="decimal"
                value={weightGrams}
                onChange={(e) => setWeightGrams(e.target.value)}
                placeholder="e.g. 3.20"
                className={inputClass}
              />
            </div>
            <div className="flex flex-wrap gap-6 sm:pb-2">
              <label className="inline-flex items-center gap-2 text-sm text-midnight">
                <input type="checkbox" checked={isFeatured} onChange={(e) => setIsFeatured(e.target.checked)} />
                Featured
              </label>
              <label className="inline-flex items-center gap-2 text-sm text-midnight">
                <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
                Active in shop
              </label>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 items-end">
            <div>
              <label htmlFor="product-dispatch-days" className={labelClass}>Ships in (business days)</label>
              <input
                id="product-dispatch-days"
                type="text"
                inputMode="numeric"
                value={dispatchDays}
                onChange={(e) => setDispatchDays(e.target.value)}
                placeholder="3"
                className={inputClass}
              />
              <p className="mt-1 text-xs text-stone">
                1 to 90 business days. Shown on the product page as the shipping estimate.
              </p>
            </div>
            <div className="flex flex-wrap gap-6 sm:pb-2">
              <label className="inline-flex min-h-[44px] items-center gap-2 text-sm text-midnight">
                <input type="checkbox" checked={madeToOrder} onChange={(e) => setMadeToOrder(e.target.checked)} />
                Made to order
              </label>
            </div>
          </div>
        </fieldset>

        {rules.allowsSetting ? (
        <fieldset className="min-w-0 border-t border-line pt-8">
          <legend className="font-serif text-2xl text-midnight px-2">Centre stone</legend>
          <div className="mt-4 space-y-4">
            <label className="flex min-h-[44px] items-start gap-3 py-2 text-sm leading-6 text-midnight">
              <input
                type="checkbox"
                checked={isSetting}
                onChange={(e) => {
                  setIsSetting(e.target.checked);
                  if (e.target.checked && settingShapes.length === 0 && STONE_SHAPES.includes(shape)) {
                    setSettingShapes([shape]);
                  }
                }}
                className="mt-1.5"
              />
              <span>
                Customers choose the centre stone
                <span className="block text-xs leading-5 text-stone">
                  The base price must then be for the ring without its centre stone. Stones are priced
                  in Products, Stone prices.
                </span>
              </span>
            </label>
            {isSetting ? (
              <div role="group" aria-label="Stone shapes that fit">
                <p className={labelClass}>Stone shapes that fit</p>
                <div className="mt-1 flex flex-wrap gap-x-6">
                  {STONE_SHAPES.map((value) => (
                    <label key={value} className="inline-flex min-h-[44px] items-center gap-2 text-sm text-midnight">
                      <input
                        type="checkbox"
                        checked={settingShapes.includes(value)}
                        onChange={(e) =>
                          setSettingShapes((current) =>
                            e.target.checked
                              ? [...current, value]
                              : current.filter((entry) => entry !== value)
                          )
                        }
                      />
                      {labelForShape(value)}
                    </label>
                  ))}
                </div>
                <p className="mt-1 text-xs leading-5 text-stone">
                  If you add carat options below, only those stone sizes are offered. Their price
                  changes are not used.
                </p>
              </div>
            ) : null}
          </div>
        </fieldset>
        ) : null}

        <fieldset className="min-w-0 border-t border-line pt-8">
          <legend className="font-serif text-2xl text-midnight px-2">
            {rules.sizeType === "RING"
              ? "Sizes, stock, SKU & price"
              : rules.sizeType === "CHAIN_LENGTH"
                ? "Chain lengths, stock, SKU & price"
                : "Stock, SKU & price"}
          </legend>
          <div className="mt-4 min-w-0">
            {rules.sizeType === "RING" ? (
              <>
                <div
                  className="hidden border-b border-line bg-paper px-3 py-3 text-sm font-medium text-midnight md:grid md:grid-cols-[5.5rem_5.5rem_minmax(8rem,1fr)_9rem_6rem] md:gap-3"
                  aria-hidden="true"
                >
                  <span>Ring size</span>
                  <span>Stock</span>
                  <span>SKU</span>
                  <span>Price adjustment (USD)</span>
                  <span>Actions</span>
                </div>
                <div className="divide-y divide-line border border-line md:border-t-0">
                  {variants.map((v, index) => (
                    <div
                      key={v.id ?? `new-${index}`}
                      className="grid grid-cols-2 gap-3 px-4 py-4 md:grid-cols-[5.5rem_5.5rem_minmax(8rem,1fr)_9rem_6rem] md:items-end md:gap-3 md:px-3 md:py-3"
                    >
                      <div className="min-w-0">
                        <label htmlFor={`variant-size-${index}`} className={cellLabelClass}>
                          Ring size
                        </label>
                        <input
                          id={`variant-size-${index}`}
                          type="text"
                          inputMode="decimal"
                          value={v.ringSize}
                          onChange={(e) => updateVariant(index, { ringSize: e.target.value })}
                          className={cellInputClass}
                        />
                      </div>
                      <div className="min-w-0">
                        <label htmlFor={`variant-stock-${index}`} className={cellLabelClass}>
                          Stock
                        </label>
                        <input
                          id={`variant-stock-${index}`}
                          type="text"
                          inputMode="numeric"
                          value={v.stock}
                          onChange={(e) => updateVariant(index, { stock: e.target.value })}
                          className={cellInputClass}
                        />
                      </div>
                      <div className="col-span-2 min-w-0 md:col-span-1">
                        <label htmlFor={`variant-sku-${index}`} className={cellLabelClass}>
                          SKU
                        </label>
                        <input
                          id={`variant-sku-${index}`}
                          type="text"
                          value={v.sku}
                          onChange={(e) => updateVariant(index, { sku: e.target.value })}
                          placeholder="e.g. JER-RING-ABC-5"
                          className={cellInputClass}
                        />
                      </div>
                      <div className="min-w-0">
                        <label htmlFor={`variant-adjustment-${index}`} className={cellLabelClass}>
                          Price adjustment (USD)
                        </label>
                        <input
                          id={`variant-adjustment-${index}`}
                          type="text"
                          inputMode="decimal"
                          value={v.priceAdjustment}
                          onChange={(e) => updateVariant(index, { priceAdjustment: e.target.value })}
                          placeholder="0.00"
                          className={cellInputClass}
                        />
                      </div>
                      <div className="flex items-end md:pb-2">
                        {v.id === undefined && (
                          <button
                            type="button"
                            onClick={() => removeVariant(index)}
                            className="text-xs text-danger underline underline-offset-4 md:text-sm"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </>
            ) : rules.sizeType === "CHAIN_LENGTH" ? (
              <>
                <div
                  className="hidden border-b border-line bg-paper px-3 py-3 text-sm font-medium text-midnight md:grid md:grid-cols-[6rem_5.5rem_minmax(8rem,1fr)_9rem] md:gap-3"
                  aria-hidden="true"
                >
                  <span>Chain length</span>
                  <span>Stock</span>
                  <span>SKU</span>
                  <span>Price adjustment (USD)</span>
                </div>
                <div className="divide-y divide-line border border-line md:border-t-0">
                  {variants.map((v, index) => (
                    <div
                      key={v.ringSize}
                      className="grid grid-cols-2 gap-3 px-4 py-4 md:grid-cols-[6rem_5.5rem_minmax(8rem,1fr)_9rem] md:items-end md:gap-3 md:px-3 md:py-3"
                    >
                      <div className="flex min-w-0 flex-col justify-end">
                        <span className={`${cellLabelClass} md:sr-only`}>Chain length</span>
                        <span className="py-2 text-sm text-midnight">{v.ringSize} in</span>
                      </div>
                      <div className="min-w-0">
                        <label htmlFor={`variant-stock-${index}`} className={cellLabelClass}>
                          Stock
                        </label>
                        <input
                          id={`variant-stock-${index}`}
                          type="text"
                          inputMode="numeric"
                          value={v.stock}
                          onChange={(e) => updateVariant(index, { stock: e.target.value })}
                          className={cellInputClass}
                        />
                      </div>
                      <div className="col-span-2 min-w-0 md:col-span-1">
                        <label htmlFor={`variant-sku-${index}`} className={cellLabelClass}>
                          SKU
                        </label>
                        <input
                          id={`variant-sku-${index}`}
                          type="text"
                          value={v.sku}
                          onChange={(e) => updateVariant(index, { sku: e.target.value })}
                          placeholder={`e.g. JER-NK-${v.ringSize}`}
                          className={cellInputClass}
                        />
                      </div>
                      <div className="min-w-0">
                        <label htmlFor={`variant-adjustment-${index}`} className={cellLabelClass}>
                          Price adjustment (USD)
                        </label>
                        <input
                          id={`variant-adjustment-${index}`}
                          type="text"
                          inputMode="decimal"
                          value={v.priceAdjustment}
                          onChange={(e) => updateVariant(index, { priceAdjustment: e.target.value })}
                          placeholder="0.00"
                          className={cellInputClass}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <>
                <div
                  className="hidden border-b border-line bg-paper px-3 py-3 text-sm font-medium text-midnight md:grid md:grid-cols-[5.5rem_minmax(8rem,1fr)_9rem] md:gap-3"
                  aria-hidden="true"
                >
                  <span>Stock</span>
                  <span>SKU</span>
                  <span>Price adjustment (USD)</span>
                </div>
                <div className="divide-y divide-line border border-line md:border-t-0">
                  {variants.map((v, index) => (
                    <div
                      key={v.ringSize}
                      className="grid grid-cols-2 gap-3 px-4 py-4 md:grid-cols-[5.5rem_minmax(8rem,1fr)_9rem] md:items-end md:gap-3 md:px-3 md:py-3"
                    >
                      <div className="min-w-0">
                        <label htmlFor={`variant-stock-${index}`} className={cellLabelClass}>
                          Stock
                        </label>
                        <input
                          id={`variant-stock-${index}`}
                          type="text"
                          inputMode="numeric"
                          value={v.stock}
                          onChange={(e) => updateVariant(index, { stock: e.target.value })}
                          className={cellInputClass}
                        />
                      </div>
                      <div className="col-span-2 min-w-0 md:col-span-1">
                        <label htmlFor={`variant-sku-${index}`} className={cellLabelClass}>
                          SKU
                        </label>
                        <input
                          id={`variant-sku-${index}`}
                          type="text"
                          value={v.sku}
                          onChange={(e) => updateVariant(index, { sku: e.target.value })}
                          placeholder="e.g. JER-ER-001"
                          className={cellInputClass}
                        />
                      </div>
                      <div className="min-w-0">
                        <label htmlFor={`variant-adjustment-${index}`} className={cellLabelClass}>
                          Price adjustment (USD)
                        </label>
                        <input
                          id={`variant-adjustment-${index}`}
                          type="text"
                          inputMode="decimal"
                          value={v.priceAdjustment}
                          onChange={(e) => updateVariant(index, { priceAdjustment: e.target.value })}
                          placeholder="0.00"
                          className={cellInputClass}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-4">
            {rules.sizeType === "RING" ? (
              <button
                type="button"
                onClick={addVariant}
                className="px-4 py-2 text-sm border border-midnight text-midnight hover:bg-paper"
              >
                Add size
              </button>
            ) : null}
            <p className="text-xs text-stone">Price adjustments may be negative. Final price = base price + adjustment.</p>
          </div>
        </fieldset>

        <fieldset className="min-w-0 border-t border-line pt-8">
          <legend className="font-serif text-2xl text-midnight px-2">Product options (optional)</legend>
          <p className="mt-3 text-xs text-stone">
            Let customers choose{" "}
            {rules.allowsStoneBuilder ? "metal colour, purity or carat" : "metal colour or purity"} on
            the product page. Leave a group off for products without options. Price adjustments are
            in USD, may be negative, and are added to the base price and any variant adjustment.
          </p>
          <div className="mt-4 space-y-4">
            {optionGroups
              .filter((group) => group.kind !== "CARAT" || rules.allowsStoneBuilder)
              .map((group) => (
              <div key={group.kind} className="border border-line bg-white p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label className="inline-flex min-h-[44px] items-center gap-2 text-sm font-medium text-midnight">
                    <input
                      type="checkbox"
                      checked={group.enabled}
                      onChange={(e) => updateOptionGroup(group.kind, { enabled: e.target.checked })}
                    />
                    Offer {OPTION_GROUP_KIND_LABELS[group.kind]} options
                  </label>
                  {group.enabled && (
                    <div className="flex items-center gap-2">
                      <label htmlFor={`option-group-label-${group.kind}`} className="text-xs text-midnight">
                        Heading
                      </label>
                      <input
                        id={`option-group-label-${group.kind}`}
                        type="text"
                        value={group.label}
                        onChange={(e) => updateOptionGroup(group.kind, { label: e.target.value })}
                        maxLength={80}
                        className="w-44 min-w-0 border border-line bg-paper px-2 py-2 text-sm text-midnight"
                      />
                    </div>
                  )}
                </div>
                {group.enabled && (
                  <div className="mt-3 space-y-2">
                    {group.options.map((option, index) => (
                      <div
                        key={option.value}
                        className="grid grid-cols-1 gap-2 border-t border-line pt-3 sm:grid-cols-[1fr_11rem] sm:items-center"
                      >
                        <label className="inline-flex min-h-[44px] items-center gap-2 text-sm text-midnight">
                          <input
                            type="checkbox"
                            checked={option.enabled}
                            onChange={(e) => updateOptionValue(group.kind, index, { enabled: e.target.checked })}
                          />
                          {option.label}
                        </label>
                        <div>
                          <label
                            htmlFor={`option-${group.kind}-${index}-adjustment`}
                            className="mb-1 block text-xs text-midnight sm:sr-only"
                          >
                            Price adjustment (USD) for {option.label}
                          </label>
                          <input
                            id={`option-${group.kind}-${index}-adjustment`}
                            type="text"
                            inputMode="decimal"
                            value={option.priceAdjustment}
                            onChange={(e) => updateOptionValue(group.kind, index, { priceAdjustment: e.target.value })}
                            placeholder="0.00"
                            className={cellInputClass}
                          />
                        </div>
                      </div>
                    ))}
                    {group.kind === "CARAT" ? (
                      <div className="flex gap-2 pt-2">
                        <input
                          type="text"
                          inputMode="decimal"
                          aria-label="New carat weight"
                          placeholder="e.g. 3.08"
                          value={newCarat}
                          onChange={(e) => setNewCarat(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              addCarat();
                            }
                          }}
                          className={cellInputClass}
                        />
                        <button type="button" onClick={addCarat} className="shrink-0 border border-blue px-4 text-sm text-blue">
                          Add carat
                        </button>
                      </div>
                    ) : null}
                    <p className="pt-1 text-xs text-stone">
                      Price adjustment (USD) for each option. Enter 0.00 for no change.
                    </p>
                  </div>
                )}
              </div>
            ))}
          </div>
        </fieldset>

        <fieldset className="min-w-0 border-t border-line pt-8">
          <legend className="font-serif text-2xl text-midnight px-2">Pairs well with (optional)</legend>
          <p className="mt-3 text-xs leading-6 text-stone">
            Choose up to 4 other active pieces for the &ldquo;Pair it with&rdquo; row on this{" "}
            {rules.itemNoun}&apos;s page. Leave none selected to use the automatic suggestion of
            active pieces in the same metal.
          </p>
          {pairingsLoading ? (
            <p className="mt-4 text-sm text-stone">Loading active products…</p>
          ) : pairingsError ? (
            <p className="mt-4 text-sm text-danger" role="alert">{pairingsError}</p>
          ) : pairingOptions.length === 0 ? (
            <p className="mt-4 text-sm text-stone">No other active products are available to pair.</p>
          ) : (
            <>
              <div className="mt-4 max-h-80 overflow-y-auto border border-line bg-white">
                {pairingOptions.map((option, index) => {
                  const checked = pairIds.includes(option.id);
                  const disabled = !checked && pairIds.length >= 4;
                  return (
                    <label
                      key={option.id}
                      className={`flex min-h-[44px] cursor-pointer items-center gap-3 px-4 py-2.5 text-sm text-midnight ${
                        index > 0 ? "border-t border-line" : ""
                      } ${disabled ? "cursor-not-allowed opacity-50" : "hover:bg-paper"}`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={disabled}
                        onChange={() => togglePair(option.id)}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate">{option.name}</span>
                        <span className="block text-xs text-stone">
                          {formatMetal(option.metal)}, {formatEnumLabel(option.style)}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
              <p className="mt-2 text-xs text-stone" role="status">
                {pairIds.length} of 4 selected. Pieces appear in the order you select them.
              </p>
            </>
          )}
        </fieldset>

        <fieldset className="min-w-0 border-t border-line pt-8">
          <legend className="font-serif text-2xl text-midnight px-2">Images</legend>
          <p className="mt-3 text-xs text-stone">
            The first image is the main image used on cards and at the top of the product page.
            Use Up, Down or Make main image to reorder them.
          </p>
          <div className="mt-4 space-y-4">
            {images.length === 0 && (
              <p className="text-sm text-stone">No images yet. Upload a JPG, PNG or WebP image (max 5 MB).</p>
            )}
            {images.map((img, index) => {
              const isMain = index === 0;
              return (
                <div
                  key={img.key}
                  className={`flex flex-col gap-4 border p-4 sm:flex-row ${
                    isMain ? "border-midnight bg-white" : "border-line bg-white"
                  }`}
                >
                  <ResponsiveImage
                    src={img.url}
                    alt={img.altText || "Product image"}
                    width={96}
                    height={96}
                    sizes="96px"
                    className="h-24 w-24 flex-shrink-0 border border-line bg-paper object-cover"
                  />
                  <div className="min-w-0 flex-1 space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      {isMain ? (
                        <span className="inline-flex items-center bg-midnight px-2 py-1 text-xs font-medium text-white">
                          Main image
                        </span>
                      ) : (
                        <span className="text-xs font-medium text-stone">
                          Image {index + 1}
                        </span>
                      )}
                    </div>
                    <div>
                      <label htmlFor={`image-alt-${index}`} className={labelClass}>Alt text</label>
                      <input
                        id={`image-alt-${index}`}
                        type="text"
                        value={img.altText}
                        onChange={(e) => updateImage(index, { altText: e.target.value })}
                        className={inputClass}
                      />
                    </div>
                    <div className="sm:max-w-xs">
                      <label htmlFor={`image-metal-${index}`} className={labelClass}>Metal tag (optional)</label>
                      <select
                        id={`image-metal-${index}`}
                        value={img.metal}
                        onChange={(e) => updateImage(index, { metal: e.target.value })}
                        className={inputClass}
                      >
                        <option value="">No metal tag</option>
                        {METAL_OPTIONS.map((option) => (
                          <option key={option.value} value={option.value}>{option.label}</option>
                        ))}
                      </select>
                      <p className="mt-1 text-xs text-stone">
                        Tag images with a metal so the product page can switch the gallery when that metal colour is selected.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p className="min-w-0 text-xs text-stone break-all">{img.url}</p>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => moveImage(index, -1)}
                          disabled={index === 0}
                          aria-label={`Move image ${index + 1} up`}
                          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center border border-line bg-paper px-3 text-xs font-medium text-midnight transition-colors hover:border-midnight disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          Up
                        </button>
                        <button
                          type="button"
                          onClick={() => moveImage(index, 1)}
                          disabled={index === images.length - 1}
                          aria-label={`Move image ${index + 1} down`}
                          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center border border-line bg-paper px-3 text-xs font-medium text-midnight transition-colors hover:border-midnight disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          Down
                        </button>
                        {!isMain && (
                          <button
                            type="button"
                            onClick={() => makeMainImage(index)}
                            aria-label={`Make image ${index + 1} the main image`}
                            className="inline-flex min-h-[44px] items-center justify-center border border-midnight bg-paper px-3 text-xs font-medium text-midnight transition-colors hover:bg-paper"
                          >
                            Make main image
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => removeImage(index)}
                          className="inline-flex min-h-[44px] items-center px-1 text-sm text-danger underline underline-offset-4 whitespace-nowrap"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-5">
            <label htmlFor="product-image-upload" className={labelClass}>Upload image</label>
            <input
              id="product-image-upload"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => { void onFileChange(e); }}
              disabled={uploading || !csrfToken}
              className="mt-2 block w-full text-sm text-midnight file:mr-4 file:px-4 file:py-2 file:border file:border-line file:bg-white file:text-midnight"
            />
            <p className="mt-2 text-xs text-stone">JPG, PNG or WebP only, up to 5 MB. File contents are verified on the server.</p>
            {uploading && <p className="mt-2 text-sm text-midnight">Uploading…</p>}
            {uploadError && (
              <p className="mt-2 text-sm text-danger" role="alert">{uploadError}</p>
            )}
          </div>
        </fieldset>

        <fieldset className="min-w-0 border-t border-line pt-8">
          <legend className="font-serif text-2xl text-midnight px-2">Shop display</legend>
          <p className="mt-3 text-xs text-stone">
            Optional card details. Nothing is shown unless entered here.
          </p>
          <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="min-w-0">
              <label htmlFor="product-onhand-upload" className={labelClass}>
                On-hand image
              </label>
              {onHandImageUrl ? (
                <div className="mt-2 flex flex-wrap items-start gap-3">
                  <ResponsiveImage
                    src={onHandImageUrl}
                    alt="On-hand product preview"
                    width={96}
                    height={96}
                    sizes="96px"
                    className="h-24 w-24 border border-line bg-paper object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setOnHandImageUrl(null)}
                    className="inline-flex min-h-[44px] items-center border border-line bg-paper px-4 text-sm text-midnight hover:border-midnight"
                  >
                    Remove image
                  </button>
                </div>
              ) : (
                <p className="mt-2 text-xs text-stone">No on-hand image uploaded yet.</p>
              )}
              <input
                id="product-onhand-upload"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => {
                  void onOnHandFileChange(e);
                }}
                disabled={onHandUploading || !csrfToken}
                className="mt-3 block w-full text-sm text-midnight file:mr-4 file:min-h-[44px] file:border file:border-line file:bg-white file:px-4 file:text-midnight"
              />
              <p className="mt-2 text-xs text-stone">
                JPG, PNG or WebP up to 5 MB. Shown on product cards when &ldquo;On-hand view&rdquo;
                is on; cards fall back to the main image when this is empty.
              </p>
              {onHandUploading && (
                <p className="mt-2 text-sm text-midnight" role="status">
                  Uploading...
                </p>
              )}
              {onHandUploadError && (
                <p className="mt-2 text-sm text-danger" role="alert">
                  {onHandUploadError}
                </p>
              )}
              <div className="mt-8">
                <VideoUploadField
                  id="product-video"
                  label="Turning video (optional)"
                  value={videoUrl}
                  onChange={setVideoUrl}
                  csrfToken={csrfToken}
                  emptyText="No video uploaded yet."
                />
                <p className="mt-2 text-xs text-stone">
                  A short MP4 of the piece turning once. Customers can drag it to turn the piece.
                </p>
              </div>
            </div>
            <div className="min-w-0 space-y-5">
              <div>
                <label htmlFor="product-badge" className={labelClass}>
                  Card badge
                </label>
                <select
                  id="product-badge"
                  value={badge}
                  onChange={(e) => setBadge(e.target.value)}
                  className={inputClass}
                >
                  {BADGE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-xs text-stone">
                  Optional small outlined label on product cards.
                </p>
              </div>
              <div>
                <label htmlFor="product-compare-at" className={labelClass}>
                  Compare-at price (USD)
                </label>
                <input
                  id="product-compare-at"
                  type="text"
                  inputMode="decimal"
                  value={compareAtPrice}
                  onChange={(e) => setCompareAtPrice(e.target.value)}
                  placeholder="Leave blank for none"
                  className={inputClass}
                />
                <p className="mt-1 text-xs text-stone">
                  Optional. Shown only when higher than the base price. Leave blank to show no
                  comparison price.
                </p>
              </div>
            </div>
          </div>
        </fieldset>

        {formError && (
          <p className="text-sm text-danger" role="alert">{formError}</p>
        )}

        <div className="flex flex-wrap items-center gap-4 border-t border-line pt-8">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center justify-center px-6 py-3 text-sm bg-midnight text-white hover:bg-midnight disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {saving ? "Saving…" : isEdit ? "Save changes" : "Create product"}
          </button>
          <Link to="/admin/products" className="text-sm text-midnight underline underline-offset-4 hover:text-midnight">
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
}
