import {
  comparisonRules,
  normalizeCurrency,
  suitabilityTitle,
  verifiedSizeMatches
} from "./comparisonRules";

import {
  useEffect,
  useState,
  useSyncExternalStore
} from "react";

import {
  Scale,
  Sparkles,
  Loader2,
  Check
} from "lucide-react";

import {
  callBeautyAI,
  hasSupabase
} from "./lib";

import {
  getRates,
  readPrice
} from "./CurrencyEstimate";

import type { Product } from "./types";

import {
  getProductSize,
  isCatalogSnapshot,
  normalizeSizeUnit
} from "./types";

type Data = Record<string, unknown>;

type Source =
  | "database_demo"
  | "screenshot"
  | "url";

type Item = {
  id: string;
  source_type: Source;
  brand: string;
  name: string;
  original_name: string;
  category: string;
  price_label: string;
  price_amount: number | null;
  currency: string;
  size: number | null;
  size_unit: string;
  size_label?: string;
  variant_label?: string;
  price_checked_at?: string;
  unit_price_eligible: boolean;
  ingredient_scope: string;
  catalog_status?: string;
  source_label?: string;
  price_basis?: string;
  description: string;
  ingredients: string[];
  features: string[];
  missing_information: string[];
  source_url: string;
};

const sourceLabels: Record<Source, string> = {
  database_demo: "內建示範商品",
  screenshot: "AI 截圖辨識",
  url: "AI 網址辨識"
};

const text = (v: unknown): string =>
  typeof v === "string"
    ? v.trim()
    : "";

const list = (v: unknown): string[] =>
  Array.isArray(v)
    ? v.filter(
        (x): x is string =>
          typeof x === "string"
      )
    : [];

const positive = (
  v: unknown
): number | null => {

  const n =
    typeof v === "number" ||
    (typeof v === "string" && v.trim())
      ? Number(v)
      : NaN;

  return Number.isFinite(n) && n > 0
    ? n
    : null;
};

function isRecord(v: unknown): v is Data {

  return (
    !!v &&
    typeof v === "object" &&
    !Array.isArray(v)
  );
}

const records = (v: unknown): Data[] =>
  Array.isArray(v)
    ? v.filter(isRecord)
    : [];

const money = (n: number) =>
  `NT$${n.toLocaleString("zh-TW", {
    maximumFractionDigits: 0
  })}`;

function normalizeUnit(value: string) {

  return normalizeSizeUnit(value) ?? "";
}

function safeUrl(value: string) {

  try {

    const url = new URL(value);

    return (
      url.protocol === "https:" &&
      url.hostname ===
        "global.oliveyoung.com" &&
      !url.username &&
      !url.password &&
      !url.port
    )
      ? url.toString()
      : "";

  } catch {

    return "";
  }
}


// =========================================
// 跨來源商品比較清單
// =========================================

let externalItems: Item[] = [];

const listeners =
  new Set<() => void>();

function subscribe(listener: () => void) {

  listeners.add(listener);

  return () => {

    listeners.delete(listener);
  };
}

function getSnapshot() {

  return externalItems;
}

function updateItems(items: Item[]) {

  externalItems = items;

  listeners.forEach(
    listener => listener()
  );
}

export function useExternalCompare() {

  return useSyncExternalStore(
    subscribe,
    getSnapshot,
    getSnapshot
  );
}


// =========================================
// 截圖與網址商品資料整理
// =========================================

function makeExternalItem(

  product: Data,

  source: "screenshot" | "url",

  sourceUrl = ""

): Item {

  const name =
    text(product.translated_name) ||
    text(product.name);

  const brand =
    text(product.brand);

  const rawLabel =

    (
      source === "url"
        ? text(product.sale_price)
        : ""
    ) ||

    text(product.original_price);

  const currency = normalizeCurrency(
    text(product.currency),
    rawLabel
  );

  const normalizedLabel = rawLabel

    .normalize("NFKC")

    .replace(
      /(?:^NTD|NTD$)/i,
      "TWD"
    );

  const amount = rawLabel

    ? positive(
        readPrice(
          normalizedLabel,
          currency
        )
      )

    : currency &&
      source === "screenshot"

      ? positive(
          product.price_amount
        )

      : null;

  const priceLabel = rawLabel ||

    (
      amount !== null

        ? `${currency} ${amount}`

        : ""
    );

  const unit = normalizeUnit(
    text(product.size_unit)
  );

  const size = unit

    ? positive(product.size)

    : null;

  const missing = list(
    product.missing_information
  );

  const explicitExternalSize =

    size !== null &&

    amount !== null &&

    Boolean(currency) &&

    verifiedSizeMatches(
      text(product.name),
      size,
      unit
    ) &&

    !missing.some(
      x =>
        /價格|售價|容量|規格|選項|組合|套組|重量|幣別|price|size|variant/i.test(x)
    );

  const url = safeUrl(sourceUrl);

  const id = JSON.stringify([

    source,

    url,

    brand,

    text(product.name),

    name,

    priceLabel,

    size,

    unit
  ]);

  return {

    id,

    source_type: source,

    brand,

    name,

    original_name: text(
      product.name
    ),

    category: text(
      product.category
    ),

    price_label: priceLabel,

    price_amount: amount,

    currency,

    size,

    size_unit: unit,

    size_label: size !== null

      ? `${size} ${unit}`

      : "規格未提供",

    unit_price_eligible:
      explicitExternalSize,

    ingredient_scope:
      "AI 辨識成分；未驗證是否為完整成分表。",

    price_basis:
      "AI 辨識價格・未核對實際選項及結帳金額",

    description: text(
      product.description
    ),

    ingredients: list(
      product.ingredients
    ),

    features: list(
      product.features
    ),

    missing_information: [

      ...missing,

      ...(
        amount === null
          ? ["可確認幣別與金額"]
          : []
      ),

      ...(
        size === null
          ? ["明確容量或規格"]
          : []
      ),

      ...(
        explicitExternalSize
          ? []
          : ["辨識價格與規格是否對應同一商品選項"]
      )
    ],

    source_url: url
  };
}


// =========================================
// 資料庫商品資訊整理
// =========================================

function fromDatabase(
  p: Product
): Item {

  const snapshot =
    isCatalogSnapshot(p);

  const spec =
    getProductSize(p);

  const officialPrice =
    positive(p.official_price_twd);

  const checked = Date.parse(
    p.official_price_checked_at || ""
  );

  let officialUrl = "";

  try {

    const url = new URL(
      p.official_price_source_url || ""
    );

    if (

      url.origin ===
        "https://global.oliveyoung.com" &&

      !url.username &&

      !url.password &&

      url.pathname ===
        "/product/detail" &&

      Boolean(p.source_product_id) &&

      url.searchParams.get(
        "prdtNo"
      ) === p.source_product_id

    ) {

      officialUrl = url.toString();
    }

  } catch {

    officialUrl = "";
  }

  const verified =

    officialPrice !== null &&

    [
      "manual_verified",
      "feed_verified"
    ].includes(
      p.official_price_status || ""
    ) &&

    p.source_name ===
      "OLIVE YOUNG Global" &&

    p.official_price_region === "TW" &&

    Boolean(officialUrl) &&

    Number.isFinite(checked) &&

    checked <= Date.now();

  const amount = verified

    ? officialPrice

    : null;

  const variant = text(
    p.official_price_variant
  );

  const sameSize =

    verified &&

    verifiedSizeMatches(
      variant,
      spec.value,
      spec.unit
    );

  const ingredientScope = text(

    (
      p as Product & {
        ingredient_scope?: string
      }
    ).ingredient_scope

  ) ||

    "目前為已提供成分，完整性未確認。";

  return {

    id: `database-${p.id}`,

    source_type: "database_demo",

    source_label: verified

      ? "OLIVE YOUNG 官網已核對價格"

      : snapshot

        ? "OLIVE YOUNG 商品資料"

        : "示範／待核對商品",

    catalog_status: snapshot

      ? "source_snapshot"

      : "unverified",

    price_basis: verified

      ? "官網已核對台幣價格・非即時・未含運費"

      : "官網售價尚未核對",

    brand: p.brand,

    name: p.name,

    original_name: p.name,

    category: p.category,

    price_label: amount !== null

      ? `NT$${amount.toLocaleString("zh-TW")}`

      : "官網售價待核對",

    price_amount: amount,

    currency: "TWD",

    size: spec.value,

    size_unit: spec.unit ?? "",

    size_label:

      spec.value !== null &&
      spec.unit

        ? `${spec.value} ${spec.unit}`

        : spec.label,

    variant_label:

      verified ? variant : "",

    price_checked_at:

      verified

        ? p.official_price_checked_at || ""

        : "",

    unit_price_eligible: sameSize,

    ingredient_scope: ingredientScope,

    description: p.description,

    ingredients: list(p.ingredients),

    features: list(p.tags),

    missing_information: [

      ...(
        amount === null
          ? ["價格"]
          : []
      ),

      ...(
        spec.value === null
          ? ["明確容量或規格"]
          : []
      ),

      ...(
        verified && !sameSize
          ? ["已核對價格的選項與容量是否相符"]
          : []
      ),

      ...(
        !p.ingredients?.length
          ? ["成分"]
          : []
      )
    ],

    source_url: verified

      ? officialUrl

      : safeUrl(
          text(p.source_url)
        )
  };
}


// =========================================
// 加入跨來源比較按鈕
// =========================================

export function ExternalCompareButton({

  product,

  source,

  sourceUrl = ""

}: {

  product: Data;

  source: "screenshot" | "url";

  sourceUrl?: string;

}) {

  const items =
    useExternalCompare();

  const [error, setError] =
    useState("");

  const item = makeExternalItem(
    product,
    source,
    sourceUrl
  );

  const added = items.some(
    x => x.id === item.id
  );

  function toggle() {

    setError("");

    if (added) {

      updateItems(

        items.filter(
          x => x.id !== item.id
        )
      );

      return;
    }

    if (items.length >= 3) {

      setError(
        "已選擇 3 項外部商品，請先移除不需要的商品。"
      );

      return;
    }

    updateItems([
      ...items,
      item
    ]);
  }

  return (

    <div style={{ marginTop: 12 }}>

      <button

        className={
          added
            ? "primary"
            : "secondary"
        }

        disabled={!item.name}

        onClick={toggle}
      >

        {added

          ? <Check size={16} />

          : <Scale size={16} />
        }

        {added

          ? "已加入跨來源比較"

          : "加入跨來源比較"
        }

      </button>

      {added && (

        <p className="hint">

          請前往上方「商品比較」頁面查看。
          再點一次可移除。

        </p>
      )}

      {error && (

        <p className="error">
          {error}
        </p>
      )}

    </div>
  );
}


// =========================================
// 清單顯示
// =========================================

function TextList({

  value

}: {

  value: unknown;

}) {

  const items = list(value);

  return items.length

    ? (

      <ul>

        {items.map((x, i) => (

          <li key={i}>
            {x}
          </li>

        ))}

      </ul>
    )

    : (

      <p className="muted">
        資料不足
      </p>
    );
}


// =========================================
// 價格與容量顯示
// =========================================

type ComparedItem = Item & {

  reference_price_twd: number | null;

  reference_unit_price_twd:
    number | null;
};

function specLabel(
  p: ComparedItem
) {

  return (

    p.size !== null &&
    p.size_unit

      ? `${p.size} ${p.size_unit}`

      : "明確容量／規格未提供"
  );
}

function priceLabel(
  p: ComparedItem
) {

  if (p.reference_price_twd === null) {

    return p.price_label

      ? (

          p.source_type === "database_demo"

            ? p.price_label

            : `${p.price_label}（台幣價格待確認）`
        )

      : "價格待確認";
  }

  return (

    p.currency === "TWD" &&

    p.source_type === "database_demo"

      ? money(
          p.reference_price_twd
        )

      : `約 ${money(p.reference_price_twd)}`
  );
}

function unitLabel(
  p: ComparedItem
) {

  return p.reference_unit_price_twd !== null

    ? `${
        p.source_type === "database_demo"
          ? "約"
          : "辨識試算約"
      } NT$${p.reference_unit_price_twd.toFixed(2)} / ${p.size_unit}`

    : "未能確認";
}

function PriceDetails({

  item: p

}: {

  item: ComparedItem;

}) {

  return (

    <div className="compare-price-details">

      <p className="price">
        {priceLabel(p)}
      </p>

      {p.currency !== "TWD" &&

        p.reference_price_twd !== null && (

          <p>
            原始價格：{p.price_label}
          </p>

        )}

      {p.variant_label && (

        <p>

          已核對商品選項：
          {p.variant_label}

        </p>
      )}

      <p>
        容量與規格：{specLabel(p)}
      </p>

      <p>
        單位價格：{unitLabel(p)}
      </p>

      {p.reference_unit_price_twd === null &&

        p.size !== null && (

          <p className="hint">

            價格與容量尚未確認為同一選項，
            不計算單價。

          </p>
        )}

      <small className="muted">

        {p.price_basis ||
          "價格僅供參考"}

        {p.price_checked_at &&

          ` · 核對日 ${
            new Date(
              p.price_checked_at
            ).toLocaleDateString(
              "zh-TW",
              {
                timeZone: "Asia/Taipei"
              }
            )
          }`
        }

      </small>

    </div>
  );
}


// =========================================
// 核心差異比較表
// =========================================

function DifferenceTable({

  products,

  result

}: {

  products: ComparedItem[];

  result: Data;

}) {

  const sameCategory =

    !!products[0]?.category &&

    products.every(
      p =>

        p.category.trim().toLowerCase() ===

        products[0].category
          .trim()
          .toLowerCase()
    );

  const comparablePrice =

    sameCategory &&

    products.every(
      p =>

        p.source_label ===
          "OLIVE YOUNG 官網已核對價格" &&

        p.currency === "TWD" &&

        p.reference_price_twd !== null
    );

  const comparableUnit =

    comparablePrice &&

    !!products[0]?.size_unit &&

    products.every(
      p =>

        p.size_unit ===
          products[0].size_unit &&

        p.reference_unit_price_twd !== null
    );

  const cheapest = comparablePrice

    ? products.reduce(
        (a, b) =>

          a.reference_price_twd! <=
          b.reference_price_twd!

            ? a

            : b
      )

    : null;

  const highest = comparablePrice

    ? Math.max(

        ...products.map(
          p => p.reference_price_twd!
        )
      )

    : null;

  const lowestUnit = comparableUnit

    ? Math.min(

        ...products.map(
          p => p.reference_unit_price_twd!
        )
      )

    : null;

  const names = (
    p: ComparedItem
  ) => `${p.brand} · ${p.name}`;

  const facts = [

    {

      label: "商品類別",

      values: products.map(
        p => p.category || "未提供"
      ),

      takeaway: sameCategory

        ? "同類商品：可依相同需求比較。"

        : "類別不同或未確認，依用途比較，不強行排名。"
    },

    {

      label: "台幣參考售價",

      values: products.map(

        p => p.reference_price_twd !== null

          ? priceLabel(p)

          : "未能確認"
      ),

      takeaway:

        cheapest && highest !== null

          ? (

              highest === cheapest.reference_price_twd

                ? "目前參考售價相同。"

                : `${names(cheapest)} 入手金額較低；最高與最低相差 ${money(highest - cheapest.reference_price_twd!)}。不代表單價或品質較佳。`
            )

          : "價格或比較基準不一致，未判定最低價。"
    },

    {

      label: "容量與規格",

      values: products.map(
        specLabel
      ),

      takeaway:
        "商品選項與容量需相符，才可計算單位價格。"
    },

    {

      label: "參考單位價格",

      values: products.map(
        unitLabel
      ),

      takeaway: lowestUnit !== null

        ? `同類同單位最低參考單價約 NT$${lowestUnit.toFixed(2)} / ${products[0].size_unit}；僅代表單位成本。`

        : "容量對應、價格基準或單位不足以統一比較。"
    }
  ];

  const aiRows = records(
    result.core_differences
  )

    .filter(
      r =>

        text(r.label) &&

        text(r.takeaway) &&

        products.every(
          p =>

            records(r.cells).filter(
              c =>

                c.product_id === p.id &&

                text(c.value) &&

                [
                  "known",
                  "conditional",
                  "unknown"
                ].includes(
                  text(c.basis)
                )

            ).length === 1
        ) &&

        records(r.cells).length ===
          products.length
    )

    .slice(0, 6);

  return (

    <>

      <p className="hint">

        已知：商品資料已列出；
        推估：一般美妝知識，並非實測；
        待確認：目前無足夠證據。

      </p>

      <div

        className="difference-scroll"

        tabIndex={0}

        role="region"

        aria-label="核心差異比較表"
      >

        <table className="difference-table">

          <thead>

            <tr>

              <th scope="col">
                比較面向
              </th>

              {products.map(p => (

                <th
                  scope="col"
                  key={p.id}
                >

                  {names(p)}

                </th>
              ))}

              <th scope="col">
                選購意義
              </th>

            </tr>

          </thead>

          <tbody>

            {facts.map(r => (

              <tr key={r.label}>

                <th scope="row">
                  {r.label}
                </th>

                {r.values.map((v, i) => (

                  <td key={products[i].id}>
                    {v}
                  </td>

                ))}

                <td>
                  {r.takeaway}
                </td>

              </tr>
            ))}

            {aiRows.map((r, i) => (

              <tr key={i}>

                <th scope="row">
                  {text(r.label)}
                </th>

                {products.map(p => {

                  const c = records(
                    r.cells
                  ).find(
                    x =>
                      x.product_id === p.id
                  )!;

                  const basis =
                    text(c.basis);

                  return (

                    <td key={p.id}>

                      <span

                        className={
                          `basis-pill basis-${basis}`
                        }
                      >

                        {basis === "known"

                          ? "已知"

                          : basis === "conditional"

                            ? "推估"

                            : "待確認"
                        }

                      </span>

                      <p>
                        {text(c.value)}
                      </p>

                    </td>
                  );
                })}

                <td>
                  {text(r.takeaway)}
                </td>

              </tr>
            ))}

          </tbody>

        </table>

      </div>

      {!aiRows.length && (

        <p className="hint">

          目前未取得完整的 AI 差異列，
          上表先呈現可核對的商品資訊。

        </p>
      )}

    </>
  );
}


// =========================================
// 商品比較主頁面
// =========================================

export default function CrossSourceCompare({

  databaseProducts,

  onRemoveDatabase

}: {

  databaseProducts: Product[];

  onRemoveDatabase:
    (id: string) => void;

}) {

  const external =
    useExternalCompare();

  const [rates, setRates] = useState<{

    rates: Record<string, number>;

    updated: number;

  } | null>(null);

  const needsRates = external.some(
    p =>

      p.price_amount !== null &&

      p.currency &&

      p.currency !== "TWD"
  );

  const [rateLoading, setRateLoading] =
    useState(needsRates);

  const [need, setNeed] =
    useState("");

  const [rateError, setRateError] =
    useState("");

  const [loading, setLoading] =
    useState(false);

  const [error, setError] =
    useState("");

  const [result, setResult] =
    useState<Data | null>(null);

  useEffect(() => {

    if (!needsRates) {

      setRateLoading(false);

      return;
    }

    let active = true;

    setRateLoading(true);

    setRateError("");

    getRates()

      .then(data => {

        if (active) {

          setRates(data);
        }
      })

      .catch(() => {

        if (active) {

          setRateError(
            "暫時無法取得參考匯率，仍可比較其他商品資訊。"
          );
        }
      })

      .finally(() => {

        if (active) {

          setRateLoading(false);
        }
      });

    return () => {

      active = false;
    };

  }, [needsRates]);

  const items = [

    ...databaseProducts.map(
      fromDatabase
    ),

    ...external
  ];

  const products = items.map(p => {

    const foreignRate =
      rates?.rates[p.currency];

    const rate = p.currency === "TWD"

      ? 1

      : typeof foreignRate === "number" &&

        Number.isFinite(foreignRate) &&

        foreignRate > 0

        ? 1 / foreignRate

        : null;

    const referencePrice =

      rate !== null &&

      p.price_amount !== null

        ? p.price_amount * rate

        : null;

    const unitPrice =

      referencePrice !== null &&

      p.unit_price_eligible &&

      p.size !== null &&

      [
        "ml",
        "g",
        "片",
        "個"
      ].includes(p.size_unit)

        ? referencePrice / p.size

        : null;

    return {

      ...p,

      comparison_rule:

        "單位價格僅能在同類別、同規格單位且價格基礎可比時排名；不同單位不可直接比較。所有價格均為參考。",

      reference_price_twd:
        referencePrice,

      reference_unit_price_twd:
        unitPrice,

      rate_updated_at:

        rates && p.currency !== "TWD"

          ? new Date(
              rates.updated
            ).toISOString()

          : null
    };
  });

  function removeItem(item: Item) {

    if (loading) return;

    setResult(null);

    setError("");

    if (
      item.source_type === "database_demo"
    ) {

      onRemoveDatabase(

        item.id.replace(
          /^database-/,
          ""
        )
      );

    } else {

      updateItems(

        external.filter(
          x => x.id !== item.id
        )
      );
    }
  }

  function nameFor(id: unknown) {

    const p = products.find(
      x => x.id === id
    );

    return p

      ? `${p.brand} · ${p.name}`

      : "未知商品";
  }


// =========================================
// 啟動 AI 商品比較
// =========================================

  async function analyze() {

    if (

      loading ||

      (needsRates && rateLoading) ||

      products.length < 2 ||

      products.length > 3

    ) return;

    setLoading(true);

    setError("");

    setResult(null);

    try {

      const data = await callBeautyAI(

        "compare_cross_source_products",

        {

          products,

          preferences: {

            goal: need.trim(),

            instruction:

              "請嚴格遵守每項商品的 comparison_rule。區分已核對價格與辨識參考估算。不比較不同規格單位的單價排名，未知規格不可捏造。" +

              comparisonRules
          }
        }
      );

      if (

        !isRecord(data) ||

        !text(data.overview) ||

        records(data.products).length !==
          products.length ||

        !products.every(
          p =>

            records(data.products).filter(

              r => r.product_id === p.id

            ).length === 1
        )
      ) {

        throw new Error(
          "AI 比較結果格式不完整，請重新分析。"
        );
      }

      setResult(data);

    } catch (e) {

      setError(

        e instanceof Error

          ? e.message

          : "跨來源比較失敗，請稍後再試。"
      );

    } finally {

      setLoading(false);
    }
  }


// =========================================
// 前端比較畫面
// =========================================

  return (

    <section className="section">

      <span className="eyebrow">

        CROSS-SOURCE COMPARISON

      </span>

      <h2>

        {external.length

          ? "跨來源商品比較"

          : "商品比較"
        }

      </h2>

      <p className="muted">

        比較已知商品特色、適用需求、
        價格與規格，找出真正影響選購的差異。

      </p>

      {!products.length && (

        <div className="empty">

          尚未加入比較商品，請先到商品探索、
          截圖或網址辨識選擇商品。

        </div>
      )}

      <p>

        已加入 {products.length} 項商品，
        請保留 2 至 3 項進行 AI 比較。

      </p>

      {products.length > 3 && (

        <p className="error">

          目前超過 3 項商品，
          請先移除不需要的商品。

        </p>
      )}

      <div className="compare-grid">

        {products.map(p => (

          <article

            className="panel"

            key={p.id}
          >

            <div className="tag-row">

              <span className="tag">

                {p.source_label ||

                  sourceLabels[p.source_type]
                }

              </span>

            </div>

            <h3>

              {p.brand} · {p.name}

            </h3>

            <p className="muted">

              {p.category}

            </p>

            <PriceDetails item={p} />

            <h4>
              主要成分
            </h4>

            <TextList value={p.ingredients} />

            <p className="hint">

              {p.ingredient_scope}

            </p>

            <h4>
              商品特色
            </h4>

            <TextList value={p.features} />

            {p.source_url && (

              <p>

                <a

                  href={p.source_url}

                  target="_blank"

                  rel="noopener noreferrer"
                >

                  查看原始商品頁面

                </a>

              </p>
            )}

            <button

              className="secondary"

              disabled={loading}

              onClick={() => removeItem(p)}
            >

              移除商品

            </button>

          </article>
        ))}

      </div>

      <article

        className="panel ai-panel"

        style={{ marginTop: 24 }}
      >

        <div className="panel-title">

          <Sparkles size={20} />

          <h3>
            AI 整合比較分析
          </h3>

        </div>

        {needsRates && rateLoading && (

          <p className="hint">

            正在取得參考匯率...

          </p>
        )}

        {needsRates && rateError && (

          <p className="hint">

            {rateError}

          </p>
        )}

        {needsRates && rates && (

          <p className="hint">

            匯率更新時間：

            {new Date(
              rates.updated
            ).toLocaleString(

              "zh-TW",

              {
                timeZone: "Asia/Taipei"
              }
            )}

            {" · "}

            <a

              href="https://www.exchangerate-api.com"

              target="_blank"

              rel="noopener noreferrer"
            >

              Rates By Exchange Rate API

            </a>

          </p>
        )}


// =========================================

        <label className="compare-need">

          <b>
            你最在意的需求（選填）
          </b>

          <textarea

            rows={2}

            maxLength={500}

            value={need}

            disabled={loading}

            onChange={e => {

              setNeed(e.target.value);

              setResult(null);

              setError("");
            }}

            placeholder="例如：容易乾燥、想要自然妝感、預算 NT$300、希望清爽不厚重…"
          />

        </label>

        <button

          className="primary"

          disabled={

            loading ||

            (needsRates && rateLoading) ||

            !hasSupabase ||

            products.length < 2 ||

            products.length > 3
          }

          onClick={analyze}
        >

          {loading

            ? <Loader2
                className="spin"
                size={18}
              />

            : <Scale size={18} />
          }

          {loading

            ? "AI 正在整合比較..."

            : "開始 AI 比較"
          }

        </button>

        {error && (

          <p className="error">

            {error}

          </p>
        )}

        {result && (

          <div className="ai-result">


            <h4>
              整體商品比較摘要
            </h4>

            <p>

              {text(result.overview)}

            </p>


            <h4>
              核心差異比較
            </h4>

            <DifferenceTable

              products={products}

              result={result}
            />


            <h4>
              主要成分與商品特色差異
            </h4>

            <p>

              {text(
                result.ingredient_comparison
              )}

            </p>


            <h4>
              你適合選哪一款？
            </h4>

            {records(result.recommendations)

              .filter(

                r =>

                  products.some(
                    p => p.id === r.product_id
                  ) &&

                  text(r.reason) &&

                  text(r.scenario)
              )

              .map((r, i) => (

                <div

                  className="explain"

                  key={i}
                >

                  <b>
                    {text(r.scenario)}
                  </b>

                  <h4>

                    {nameFor(r.product_id)}

                  </h4>

                  <p>

                    {text(r.reason)}

                  </p>

                </div>
              ))}

            {!records(result.recommendations)

              .some(

                r =>

                  products.some(
                    p => p.id === r.product_id
                  ) &&

                  text(r.reason) &&

                  text(r.scenario)
              ) && (

                <p className="hint">

                  現有資料不足以可靠推薦特定商品；
                  請以比較表中的已知差異及待確認資訊判斷。

                </p>
              )}


            <h4>
              個別商品分析與適用建議
            </h4>

            <div className="compare-grid">

              {records(result.products).map(

                (p, i) => {

                  const item = products.find(

                    x => x.id === p.product_id
                  );

                  return (

                    <article

                      className="panel"

                      key={i}
                    >

                      <h3>

                        {nameFor(p.product_id)}

                      </h3>


                      <h4>
                        價格與容量分析
                      </h4>

                      {item && (

                        <PriceDetails item={item} />

                      )}


                      <h4>
                        商品優勢
                      </h4>

                      <TextList

                        value={p.strengths}

                      />


                      <h4>
                        商品限制與不適用情況
                      </h4>

                      <TextList

                        value={p.limitations}

                      />


                      <h4>

                        {suitabilityTitle(

                          item?.category || ""
                        )}

                      </h4>

                      <TextList

                        value={p.suitable_for}

                      />


                      <h4>
                        使用提醒
                      </h4>

                      <TextList

                        value={p.usage_notes}

                      />


                      <h4>
                        選購前需確認的資訊
                      </h4>

                      <TextList

                        value={[

                          ...new Set([

                            ...list(p.data_gaps),

                            ...list(
                              item?.missing_information
                            )
                          ])
                        ]}

                      />

                    </article>
                  );
                }
              )}

            </div>


            <h4>
              AI 綜合選購建議
            </h4>

            <p>

              {text(result.conclusion)}

            </p>

            <p className="hint">

              {text(result.disclaimer)}

            </p>

          </div>
        )}

      </article>

    </section>
  );
}
