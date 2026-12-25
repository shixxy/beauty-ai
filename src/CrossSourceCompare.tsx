import { comparisonRules } from "./comparisonRules";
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

import { callBeautyAI, hasSupabase } from "./lib";
import { getRates, readPrice } from "./CurrencyEstimate";
import type { Product } from "./types";
import { getProductSize, isCatalogSnapshot, normalizeSizeUnit } from "./types";

type Data = Record<string, unknown>;

type Source = "database_demo" | "screenshot" | "url";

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
  typeof v === "string" ? v.trim() : "";

const list = (v: unknown): string[] =>
  Array.isArray(v)
    ? v.filter((x): x is string => typeof x === "string")
    : [];

const positive = (v: unknown): number | null => {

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
  return !!v && typeof v === "object" && !Array.isArray(v);
}

const records = (v: unknown): Data[] =>
  Array.isArray(v) ? v.filter(isRecord) : [];

const money = (n: number) =>
  `NT$${n.toLocaleString("zh-TW", {
    maximumFractionDigits: 0
  })}`;

function normalizeUnit(value: string) {
  return normalizeSizeUnit(value) ?? value;
}

function safeUrl(value: string) {

  try {

    const url = new URL(value);

    return (
      url.protocol === "https:" &&
      url.hostname === "global.oliveyoung.com" &&
      !url.username &&
      !url.password &&
      !url.port
    ) ? url.toString() : "";

  } catch {
    return "";
  }
}

let externalItems: Item[] = [];

const listeners = new Set<() => void>();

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

  listeners.forEach(listener => listener());
}

export function useExternalCompare() {

  return useSyncExternalStore(
    subscribe,
    getSnapshot,
    getSnapshot
  );
}

function makeExternalItem(
  product: Data,
  source: "screenshot" | "url",
  sourceUrl = ""
): Item {

  const name =
    text(product.translated_name) ||
    text(product.name);

  const brand = text(product.brand);

  const currency = text(product.currency).toUpperCase();

  const priceLabel =
    (source === "url" ? text(product.sale_price) : "") ||
    text(product.original_price);

  const amount = positive(
    readPrice(priceLabel, currency)
  );

  const size = positive(product.size);

  const unit = normalizeUnit(
    text(product.size_unit)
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
    original_name: text(product.name),
    category: text(product.category),
    price_label: priceLabel,
    price_amount: amount,
    currency,
    size,
    size_unit: unit,
    description: text(product.description),
    ingredients: list(product.ingredients),
    features: list(product.features),
    missing_information: list(product.missing_information),
    source_url: url
  };
}

function fromDatabase(p: Product): Item {
  const snapshot = isCatalogSnapshot(p);
  const spec = getProductSize(p);

  const officialPrice = positive(p.official_price_twd);
  const checked = Date.parse(p.official_price_checked_at || "");

  let officialUrl = "";

  try {
    const url = new URL(p.official_price_source_url || "");

    if (
      url.origin === "https://global.oliveyoung.com" &&
      !url.username &&
      !url.password &&
      url.pathname === "/product/detail" &&
      Boolean(p.source_product_id) &&
      url.searchParams.get("prdtNo") === p.source_product_id
    ) {
      officialUrl = url.toString();
    }
  } catch {
    officialUrl = "";
  }

  const verified =
    officialPrice !== null &&
    ["manual_verified", "feed_verified"].includes(
      p.official_price_status || ""
    ) &&
    p.source_name === "OLIVE YOUNG Global" &&
    p.official_price_region === "TW" &&
    Boolean(officialUrl) &&
    Number.isFinite(checked) &&
    checked <= Date.now();

  const amount = verified ? officialPrice : null;

  const variant = text(p.official_price_variant);

  const sameSize =
    verified &&
    spec.value !== null &&
    Boolean(spec.unit) &&
    variant.trim() === spec.label.trim();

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

    size: sameSize ? spec.value : null,
    size_unit: sameSize ? spec.unit ?? "" : "",
    size_label: verified
      ? variant || spec.label
      : spec.label,

    description: p.description,
    ingredients: list(p.ingredients),
    features: list(p.tags),

    missing_information: [
      ...(amount === null ? ["價格"] : []),
      ...(!sameSize ? ["可比較規格"] : []),
      ...(!p.ingredients?.length ? ["成分"] : [])
    ],

    source_url: verified
      ? officialUrl
      : safeUrl(text(p.source_url))
  };
}

export function ExternalCompareButton({
  product,
  source,
  sourceUrl = ""
}: {
  product: Data;
  source: "screenshot" | "url";
  sourceUrl?: string;
}) {

  const items = useExternalCompare();

  const [error, setError] = useState("");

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
        items.filter(x => x.id !== item.id)
      );

      return;
    }

    if (items.length >= 3) {

      setError(
        "已選擇 3 項外部商品，請先移除不需要的商品。"
      );

      return;
    }

    updateItems([...items, item]);
  }

  return (
    <div style={{ marginTop: 12 }}>

      <button
        className={added ? "primary" : "secondary"}
        disabled={!item.name}
        onClick={toggle}
      >

        {added
          ? <Check size={16} />
          : <Scale size={16} />}

        {added
          ? "已加入跨來源比較"
          : "加入跨來源比較"}

      </button>

      {added && (
        <p className="hint">
          請前往上方「商品比較」頁面查看。
          再點一次可移除。
        </p>
      )}

      {error && <p className="error">{error}</p>}

    </div>
  );
}

function TextList({ value }: { value: unknown }) {

  const items = list(value);

  return items.length ? (
    <ul>
      {items.map((x, i) => <li key={i}>{x}</li>)}
    </ul>
  ) : (
    <p className="muted">資料不足</p>
  );
}

export default function CrossSourceCompare({
  databaseProducts,
  onRemoveDatabase
}: {
  databaseProducts: Product[];
  onRemoveDatabase: (id: string) => void;
}) {

  const external = useExternalCompare();

  const [rates, setRates] = useState<{
    rates: Record<string, number>;
    updated: number;
  } | null>(null);

  const [rateLoading, setRateLoading] = useState(true);
  const [rateError, setRateError] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<Data | null>(null);

  useEffect(() => {

    let active = true;

    getRates()
      .then(data => {
        if (active) setRates(data);
      })
      .catch(() => {
        if (active) {
          setRateError(
            "暫時無法取得參考匯率，仍可比較其他商品資訊。"
          );
        }
      })
      .finally(() => {
        if (active) setRateLoading(false);
      });

    return () => {
      active = false;
    };

  }, []);

  const items = [
    ...databaseProducts.map(fromDatabase),
    ...external
  ];

  const products = items.map(p => {

    const foreignRate = rates?.rates[p.currency];

    const rate = p.currency === "TWD"
      ? 1
      : typeof foreignRate === "number" &&
        Number.isFinite(foreignRate) &&
        foreignRate > 0
          ? 1 / foreignRate
          : null;

    const referencePrice =
      rate !== null && p.price_amount !== null
        ? p.price_amount * rate
        : null;

    const unitPrice =
      referencePrice !== null &&
      p.size !== null &&
      ["ml", "g", "片", "個"].includes(p.size_unit)
        ? referencePrice / p.size
        : null;

    return {
      ...p,
      comparison_rule: "單位價格僅能在同類別、同規格單位且價格基礎可比時排名；不同單位不可直接比較。所有價格均為參考。",
      reference_price_twd: referencePrice,
      reference_unit_price_twd: unitPrice,
      rate_updated_at: rates && p.currency !== "TWD"
        ? new Date(rates.updated).toISOString()
        : null
    };
  });

  function removeItem(item: Item) {

    if (loading) return;

    setResult(null);
    setError("");

    if (item.source_type === "database_demo") {

      onRemoveDatabase(
        item.id.replace(/^database-/, "")
      );

    } else {

      updateItems(
        external.filter(x => x.id !== item.id)
      );
    }
  }

  function nameFor(id: unknown) {

    const p = products.find(x => x.id === id);

    return p
      ? `${p.brand} · ${p.name}`
      : "未知商品";
  }

  async function analyze() {

    if (
      loading ||
      rateLoading ||
      products.length < 2 ||
      products.length > 3
    ) return;

    setLoading(true);
    setError("");
    setResult(null);

    try {

      const data = await callBeautyAI(
        "compare_cross_source_products",
        { products, preferences: { instruction: "請嚴格遵守每項商品的 comparison_rule。區分原價、參考估算與示範價格。不比較不同規格單位的單價排名，未知規格不可捏造。" + comparisonRules } }
      );

      if (!isRecord(data) || !text(data.overview)) {

        throw new Error("AI 比較結果格式不正確。");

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

  return (
    <section className="section">

      <span className="eyebrow">
        CROSS-SOURCE COMPARISON
      </span>

      <h2>{external.length ? "跨來源商品比較" : "商品比較"}</h2>

      <p className="muted">
        比較商品價格、規格與成分。不同商品類別、計價單位或價格來源不直接判定單價高低。
      </p>

      <p>
        已加入 {products.length} 項商品，
        請保留 2 至 3 項進行 AI 比較。
      </p>

      {products.length > 3 && (
        <p className="error">
          目前超過 3 項商品，請先移除不需要的商品。
        </p>
      )}

      <div className="compare-grid">

        {products.map(p => (
          <article className="panel" key={p.id}>

            <div className="tag-row">
              <span className="tag">
                {p.source_label || sourceLabels[p.source_type]}
              </span>
            </div>

            <h3>{p.brand} · {p.name}</h3>

            <p className="muted">
              {p.category}
            </p>

            <h4>原始商品價格</h4>

            <p>
              {p.price_label || "未提供"}
            </p>

            <h4>台幣參考價格</h4>

            <p className="price">
              {p.reference_price_twd !== null
                ? `約 ${money(p.reference_price_twd)}`
                : "資料不足"}
            </p>

            <h4>容量與規格</h4>

            <p>
              {p.size_label || (p.size !== null
                ? `${p.size} ${p.size_unit || "單位未提供"}`
                : "未提供")}
            </p>

            <h4>商品單位價格</h4>

            <p>
              {p.reference_unit_price_twd !== null
                ? `約 NT$${p.reference_unit_price_twd.toFixed(2)} / ${p.size_unit}`
                : "資料不足"}
            </p>

            <h4>主要成分</h4>

            <TextList value={p.ingredients} />

            <h4>商品特色</h4>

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

            {p.source_type === "database_demo" && (
              <p className="hint">
                {p.price_basis || "價格僅供參考，非即時平台報價。"}
                {p.catalog_status === "source_snapshot" && "；與探索頁固定匯率估算可能不同。"}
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
          <h3>AI 整合比較分析</h3>
        </div>

        {rateLoading && (
          <p className="hint">
            正在取得參考匯率...
          </p>
        )}

        {rateError && (
          <p className="hint">{rateError}</p>
        )}

        {rates && (
          <p className="hint">
            匯率更新時間：
            {new Date(rates.updated).toLocaleString(
              "zh-TW",
              { timeZone: "Asia/Taipei" }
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

        <button
          className="primary"
          disabled={
            loading ||
            rateLoading ||
            !hasSupabase ||
            products.length < 2 ||
            products.length > 3
          }
          onClick={analyze}
        >

          {loading
            ? <Loader2 className="spin" size={18} />
            : <Scale size={18} />}

          {loading
            ? "AI 正在整合比較..."
            : "開始跨來源 AI 比較"}

        </button>

        {error && <p className="error">{error}</p>}

        {result && (
          <div className="ai-result">

            <h4>整體商品比較摘要</h4>
            <p>{text(result.overview)}</p>

            <h4>主要成分與保養需求差異</h4>
            <p>{text(result.ingredient_comparison)}</p>

            <h4>個別商品分析與適用建議</h4>

            <div className="compare-grid">

              {records(result.products).map((p, i) => {
                const item = products.find(x => x.id === p.product_id);
                return (
                <article className="panel" key={i}>

                  <h3>{nameFor(p.product_id)}</h3>
                  <h4>價格與容量分析</h4>
                  <p>{item?.price_label || "價格資料不足"} · {item?.size_label || (item?.size != null ? `${item.size} ${item.size_unit}` : "規格資料不足")}</p>
                  <p>{item?.reference_price_twd != null ? `台幣參考價約 NT$${Math.round(item.reference_price_twd)}` : "台幣參考價資料不足"}</p>
                  <p>{item?.reference_unit_price_twd != null ? `約 NT$${item.reference_unit_price_twd.toFixed(2)} / ${item.size_unit}` : "單價資料不足"}</p>
                  <small>{item?.price_basis || "辨識價格僅供參考，非即時報價。"}</small>

                  <h4>商品優勢</h4>
                  <TextList value={p.strengths} />

                  <h4>商品限制與不適用情況</h4>
                  <TextList value={p.limitations} />

                  <h4>適合膚質與使用需求</h4>
                  <TextList value={p.suitable_for} />
                  <h4>使用提醒</h4>
                  <TextList value={p.usage_notes} />

                </article>
              );})}

            </div>

            <h4>不同需求的選購建議</h4>

            {records(result.recommendations).map((r, i) => (
              <div className="explain" key={i}>

                <b>{text(r.scenario)}</b>

                <h4>{nameFor(r.product_id)}</h4>

                <p>{text(r.reason)}</p>

              </div>
            ))}

            <h4>AI 綜合選購建議</h4>

            <p>{text(result.conclusion)}</p>

            <p className="hint">
              {text(result.disclaimer)}
            </p>

          </div>
        )}

      </article>

    </section>
  );
}
