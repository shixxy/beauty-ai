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

export function isCatalogSnapshot(
  p: Product
): boolean {
  return (
    p.catalog_status === "source_snapshot" &&
    p.source_name === "OLIVE YOUNG Global"
  );
}

// 驗證 OLIVE YOUNG 官方商品網址

export function getOfficialPriceUrl(
  p: Product
): string {
  try {
    const url = new URL(
      p.official_price_source_url || ""
    );

    if (
      url.origin === "https://global.oliveyoung.com" &&
      !url.username &&
      !url.password &&
      url.pathname === "/product/detail" &&
      Boolean(p.source_product_id) &&
      url.searchParams.get("prdtNo") ===
        p.source_product_id
    ) {
      return url.toString();
    }
  } catch {
    return "";
  }

  return "";
}

// 取得已核對的官網台幣價格

export function getVerifiedOfficialPrice(
  p: Product
): number | null {
  const price = positiveNumber(
    p.official_price_twd
  );

  if (price === null) return null;

  if (
    !["manual_verified", "feed_verified"].includes(
      p.official_price_status || ""
    )
  ) return null;

  if (
    p.source_name !== "OLIVE YOUNG Global"
  ) return null;

  if (
    p.official_price_region !== "TW"
  ) return null;

  if (!getOfficialPriceUrl(p)) return null;

  const checked = Date.parse(
    p.official_price_checked_at || ""
  );

  if (
    !Number.isFinite(checked) ||
    checked > Date.now()
  ) return null;

  return price;
}

// 商品價格顯示

export function productPriceLabel(
  p: Product
): string {
  const price = getVerifiedOfficialPrice(p);

  if (price === null) {
    return "官網售價待核對";
  }

  return `NT$${price.toLocaleString("zh-TW", {
    maximumFractionDigits: 2
  })}`;
}

// 商品價格來源

export function productPriceBasis(
  p: Product
): string {
  return getVerifiedOfficialPrice(p) !== null
    ? "OLIVE YOUNG 官網已核對價格 · 非即時"
    : "官網售價尚未核對";
}

// 計算商品單位價格

export function getUnitPrice(
  p: Product
): number | null {
  const size = getProductSize(p);
  const price = getVerifiedOfficialPrice(p);

  if (
    price === null ||
    size.value === null ||
    !size.unit
  ) return null;

  return price / size.value;
}

// 單位價格顯示

export function productUnitPriceLabel(
  p: Product
): string {
  const price = getUnitPrice(p);
  const unit = getProductSize(p).unit;

  if (getVerifiedOfficialPrice(p) === null) {
    return "官網售價待核對";
  }

  if (price === null || !unit) {
    return "單價資料不足";
  }

  return `約 NT$${price.toFixed(2)} / ${unit}`;
}

// 判斷商品是否可以進行單價比較

export function comparableUnitPrices(
  products: Product[]
): boolean {
  if (products.length < 2) return false;

  const first = products[0];
  const unit = getProductSize(first).unit;

  return (
    unit !== null &&
    products.every(
      p =>
        p.category === first.category &&
        getProductSize(p).unit === unit &&
        getVerifiedOfficialPrice(p) !== null &&
        getUnitPrice(p) !== null
    )
  );
}

// 安全網址檢查

export function safeHttpsUrl(
  value: unknown
): string {
  if (
    typeof value !== "string" ||
    !value.trim()
  ) return "";

  try {
    const url = new URL(value);

    return (
      url.protocol === "https:" &&
      !url.username &&
      !url.password
    )
      ? url.toString()
      : "";
  } catch {
    return "";
  }
}
