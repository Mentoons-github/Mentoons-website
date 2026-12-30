import type { ProductBase } from "@/types/productTypes";

export const SORT_OPTIONS = [
  { value: "recommended", label: "Recommended" },
  { value: "price-low", label: "Price: Low to High" },
  { value: "price-high", label: "Price: High to Low" },
  { value: "newest", label: "Newest Arrivals" },
  { value: "rating", label: "Top Rated" },
  { value: "discount", label: "Biggest Discounts" },
  { value: "featured", label: "Featured First" },
] as const;

export const COLLECTIONS = [
  { value: "all", label: "All Products" },
  { value: "new", label: "New Arrivals" },
  { value: "featured", label: "Featured" },
  { value: "top-rated", label: "Top Rated" },
  { value: "offers", label: "Special Offers" },
  { value: "free", label: "Free Products" },
  { value: "recent", label: "Recently Viewed" },
] as const;

export type SortOrder = (typeof SORT_OPTIONS)[number]["value"];
export type Collection = (typeof COLLECTIONS)[number]["value"];

export interface DiscoveryState {
  search: string;
  interest: string;
  sort: SortOrder;
  collection: Collection;
}

export const defaultDiscovery = (search = ""): DiscoveryState => ({
  search,
  interest: "",
  sort: "recommended",
  collection: "all",
});

export const normalize = (value: string) =>
  value
    .toLowerCase()
    .replace(/colour/g, "color")
    .replace(/[^a-z0-9+]+/g, " ")
    .trim();

const text = (value: unknown): string =>
  typeof value === "string" ? value.trim() : "";

export const getDetails = (product: ProductBase): Record<string, unknown> =>
  (product.details ?? {}) as unknown as Record<string, unknown>;

export const getInterestLabels = (product: ProductBase): string[] => {
  const issues = getDetails(product).addressedIssues;
  const issueTitles = Array.isArray(issues)
    ? issues.map((issue: unknown) =>
        issue && typeof issue === "object" && "title" in issue
          ? text(issue.title)
          : "",
      )
    : [];
  const labels = [...(product.tags ?? []), ...issueTitles]
    .map(text)
    .filter(Boolean);
  return [
    ...new Map(labels.map((label) => [normalize(label), label])).values(),
  ];
};

export const matchesSearch = (product: ProductBase, query: string): boolean => {
  const q = normalize(query);
  if (!q) return true;

  // Searching for a numeric age also matches its age bracket.
  if (/^\d{1,2}$/.test(q)) {
    const age = Number(q);
    if (product.ageCategory === "20+" && age >= 20) return true;
    const [low, high] = String(product.ageCategory ?? "")
      .split("-")
      .map(Number);
    if (
      Number.isFinite(low) &&
      Number.isFinite(high) &&
      age >= low &&
      age <= high
    )
      return true;
  }

  const details = getDetails(product);
  const issues = details.addressedIssues;
  const issueDescriptions = Array.isArray(issues)
    ? issues.map((issue: unknown) =>
        issue && typeof issue === "object" && "description" in issue
          ? text(issue.description)
          : "",
      )
    : [];

  const haystack = normalize(
    [
      product.title,
      product.description,
      product.type,
      product.ageCategory,
      ...getInterestLabels(product),
      ...issueDescriptions,
      details.cardType,
      details.bookType,
      details.language,
      details.author,
      details.series,
      details.category,
      details.publisher,
    ]
      .map(text)
      .join(" "),
  );

  return q.split(" ").every((word) => haystack.includes(word));
};

export const sellingPrice = (product: ProductBase) =>
  product.offerPrice ?? product.price;
export const discountPercent = (product: ProductBase) =>
  typeof product.mrp === "number" &&
  product.mrp > 0 &&
  product.mrp > sellingPrice(product)
    ? Math.round((1 - sellingPrice(product) / product.mrp) * 100)
    : 0;

const dateValue = (value?: string) => {
  const date = value ? Date.parse(value) : NaN;
  return Number.isFinite(date) ? date : 0;
};

export const sortProducts = (
  products: ProductBase[],
  order: SortOrder,
): ProductBase[] =>
  [...products].sort((a, b) => {
    const rating = (b.rating ?? 0) - (a.rating ?? 0);
    switch (order) {
      case "price-low":
        return sellingPrice(a) - sellingPrice(b) || rating;
      case "price-high":
        return sellingPrice(b) - sellingPrice(a) || rating;
      case "newest":
        return dateValue(b.createdAt) - dateValue(a.createdAt) || rating;
      case "discount":
        return discountPercent(b) - discountPercent(a) || rating;
      case "featured":
        return Number(!!b.isFeatured) - Number(!!a.isFeatured) || rating;
      default:
        return rating;
    }
  });

export const matchesCollection = (
  product: ProductBase,
  collection: Collection,
  recent: string[],
) => {
  switch (collection) {
    case "new":
      return !!product.isNew;
    case "featured":
      return !!product.isFeatured;
    case "top-rated":
      return Number(product.rating) >= 4;
    case "offers":
      return discountPercent(product) > 0;
    case "free":
      return sellingPrice(product) === 0;
    case "recent":
      return recent.includes(product._id);
    default:
      return true;
  }
};

const RECENT_KEY = "mentoons:recently-viewed:v1";
const RECENT_LIMIT = 20;

export const readRecentlyViewed = (): string[] => {
  try {
    const raw: unknown = JSON.parse(
      window.localStorage.getItem(RECENT_KEY) ?? "[]",
    );
    return Array.isArray(raw)
      ? [
          ...new Set(raw.filter((id): id is string => typeof id === "string")),
        ].slice(0, RECENT_LIMIT)
      : [];
  } catch {
    return [];
  }
};

export const rememberViewedProduct = (id: string): string[] => {
  const next = [
    id,
    ...readRecentlyViewed().filter((value) => value !== id),
  ].slice(0, RECENT_LIMIT);
  try {
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    /* private browsing */
  }
  return next;
};

export const clearRecentlyViewed = () => {
  try {
    window.localStorage.removeItem(RECENT_KEY);
  } catch {
    /* private browsing */
  }
};
