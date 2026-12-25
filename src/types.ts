export type Product = {
  id: string;
  brand: string;
  name: string;
  country: string;
  category: string;
  price_twd: number;
  original_price: string;
  volume_ml: number;
  ingredients: string[];
  tags: string[];
  recommendation_tags?: string[] | null;
  description: string;
  image_url?: string | null;
  source_url?: string | null;
  updated_at?: string;
  name_zh?: string | null;
  source_name?: string | null;
  source_product_id?: string | null;
  catalog_status?: string | null;
  price_currency?: string | null;
  price_amount?: number | null;
  price_checked_at?: string | null;
  size_text?: string | null;
  size_value?: number | null;
  size_unit?: string | null;

  // OLIVE YOUNG 官方網站價格
  official_price_twd?: number | string | null;
  official_price_usd?: number | string | null;
  official_price_status?: string | null;
  official_price_checked_at?: string | null;
  official_price_region?: string | null;
  official_price_source_url?: string | null;
  official_price_variant?: string | null;
  official_price_note?: string | null;
};

export type AIResult = {
  translated_name?: string;
  summary: string;
  ingredient_explanations: {
    name: string;
    purpose: string;
    caveat?: string;
  }[];
  usage_notes: string[];
  suitability: string[];
  disclaimer: string;
};

export type SizeUnit = "ml" | "g" | "片" | "個";

export function normalizeSizeUnit(
  value: unknown
): SizeUnit | null {
  const unit = String(value ?? "")
    .trim()
    .toLowerCase();

  if (["ml", "毫升"].includes(unit))
    return "ml";

  if (["g", "克", "公克", "gram", "grams"].includes(unit))
    return "g";

  if (["片", "pad", "pads", "sheet", "sheets"].includes(unit))
    return "片";

  if (["個", "個入", "ea", "pc", "pcs", "piece", "pieces"].includes(unit))
    return "個";

  return null;
}

export function positiveNumber(
  value: unknown
): number | null {
  if (
    typeof value !== "number" &&
    typeof value !== "string"
  ) return null;

  if (
    typeof value === "string" &&
    !value.trim()
  ) return null;

  const n = Number(value);

  return Number.isFinite(n) && n > 0
    ? n
    : null;
}

export function getProductSize(p: Product): {
  value: number | null;
  unit: SizeUnit | null;
  label: string;
} {
  const label =
    typeof p.size_text === "string"
      ? p.size_text.trim()
      : "";

  const value = positiveNumber(p.size_value);
  const unit = normalizeSizeUnit(p.size_unit);

  if (value !== null && unit) {
    return {
      value,
      unit,
      label: label || `${value} ${unit}`
    };
  }

  if (label) {
    const m = label.match(
      /^(\d+(?:\.\d+)?)\s*(ml|毫升|g|公克|克|片|pads?|sheets?|個入?|ea|pcs?)$/i
    );

    if (m) {
      const parsed = positiveNumber(m[1]);
      const parsedUnit = normalizeSizeUnit(m[2]);

      if (parsed !== null && parsedUnit) {
        return {
          value: parsed,
          unit: parsedUnit,
          label
        };
      }
    }

    return {
      value: null,
      unit: null,
      label
    };
  }

  const ml = positiveNumber(p.volume_ml);

  return ml !== null
    ? {
        value: ml,
        unit: "ml",
        label: `${ml} ml`
      }
    : {
        value: null,
        unit: null,
        label: "規格未提供"
      };
}

export function isCatalogSnapshot(p: Product): boolean {
  return p.catalog_status === "source_snapshot" &&
    p.source_name === "OLIVE YOUNG Global";
}

export function getVerifiedOfficialPrice(
  p: Product
): number | null {
  const price = positiveNumber(p.official_price_twd);
  const checked = Date.parse(
    p.official_price_checked_at || ""
  );

  if (
    price === null ||
    !Number.isFinite(checked) ||
    checked > Date.now() ||
    !["manual_verified", "feed_verified"].includes(
      p.official_price_status || ""
    ) ||
    p.source_name !== "OLIVE YOUNG Global" ||
    p.official_price_region !== "TW" ||
    !p.source_product_id
  ) {
    return null;
  }

  try {
    const url = new URL(
      p.official_price_source_url || ""
    );

    if (
      url.origin !== "https://global.oliveyoung.com" ||
      url.username ||
      url.password ||
      url.pathname !== "/product/detail" ||
      url.searchParams.get("prdtNo") !== p.source_product_id
    ) {
      return null;
    }

    return price;
  } catch {
    return null;
  }
}

export function productPriceLabel(p: Product): string {
  const price = getVerifiedOfficialPrice(p);

  return price === null
    ? "官網價格待核對"
    : `NT$${price.toLocaleString("zh-TW")}`;
}

export function productPriceBasis(p: Product): string {
  return getVerifiedOfficialPrice(p) !== null
    ? "OLIVE YOUNG 官網已核對價格 · 非即時"
    : "尚未取得已核對的官網價格";
}

export function getUnitPrice(p: Product): number | null {
  const size = getProductSize(p);
  const price = getVerifiedOfficialPrice(p);

  return price !== null &&
    size.value !== null &&
    size.unit
    ? price / size.value
    : null;
}

export function productUnitPriceLabel(
  p: Product
): string {
  const price = getUnitPrice(p);
  const unit = getProductSize(p).unit;

  return price !== null && unit
    ? `約 NT$${price.toFixed(2)} / ${unit}`
    : "單價資料不足";
}

export function comparableUnitPrices(
  products: Product[]
): boolean {
  if (products.length < 2) return false;

  const first = products[0];
  const unit = getProductSize(first).unit;

  return unit !== null && products.every(p =>
    p.category === first.category &&
    getProductSize(p).unit === unit &&
    getUnitPrice(p) !== null
  );
}

export function safeHttpsUrl(value: unknown): string {
  if (
    typeof value !== "string" ||
    !value.trim()
  ) return "";

  try {
    const url = new URL(value);

    return url.protocol === "https:" &&
      !url.username &&
      !url.password
      ? url.toString()
      : "";
  } catch {
    return "";
  }
}
