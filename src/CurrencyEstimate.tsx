import { useEffect, useState } from "react";
import { Calculator, Loader2 } from "lucide-react";

type ProductData = Record<string, unknown>;

type RateData = {
  rates: Record<string, number>;
  updated: number;
  expires: number;
};

const currencies = [
  { code: "USD", name: "美元", signs: ["US$", "$"] },
  { code: "KRW", name: "韓元", signs: ["₩", "원"] },
  { code: "JPY", name: "日圓", signs: ["¥", "円", "￥"] },
  { code: "TWD", name: "新台幣", signs: ["NT$", "$"] },
  { code: "EUR", name: "歐元", signs: ["€"] },
  { code: "GBP", name: "英鎊", signs: ["£"] },
  { code: "HKD", name: "港幣", signs: ["HK$", "$"] },
  { code: "AUD", name: "澳幣", signs: ["AU$", "A$", "$"] },
  { code: "CAD", name: "加幣", signs: ["CA$", "C$", "$"] },
  { code: "CNY", name: "人民幣", signs: ["¥", "￥", "元"] }
];

const cacheKey = "beauty-ai-exchange-rates-v1";

let pending: Promise<RateData> | null = null;

function validRates(value: unknown): value is RateData {

  if (!value || typeof value !== "object") return false;

  const data = value as Partial<RateData>;

  return (
    !!data.rates &&
    data.rates.TWD === 1 &&
    typeof data.updated === "number" &&
    Number.isFinite(data.updated) &&
    typeof data.expires === "number" &&
    Number.isFinite(data.expires)
  );
}

export async function getRates(): Promise<RateData> {
  
  try {

    const cached = JSON.parse(
      localStorage.getItem(cacheKey) || "null"
    );

    if (validRates(cached) && cached.expires > Date.now()) {
      return cached;
    }

  } catch {
    // 若無法讀取快取，重新取得資料。
  }

  if (pending) return pending;

  pending = (async () => {

    const response = await fetch(
      "https://open.er-api.com/v6/latest/TWD",
      { signal: AbortSignal.timeout(15000) }
    );

    if (!response.ok) {
      throw new Error("目前無法取得最新參考匯率。");
    }

    const data = await response.json();

    if (
      data.result !== "success" ||
      data.base_code !== "TWD" ||
      !data.rates ||
      data.rates.TWD !== 1
    ) {
      throw new Error("匯率資料格式不正確。");
    }

    const result: RateData = {
      rates: data.rates,
      updated: Number(data.time_last_update_unix) * 1000,
      expires: Math.max(
        Date.now() + 3600000,
        Number(data.time_next_update_unix) * 1000
      )
    };

    if (!validRates(result)) {
      throw new Error("無法確認匯率更新時間。");
    }

    try {
      localStorage.setItem(cacheKey, JSON.stringify(result));
    } catch {
      // 無法儲存快取時，仍可正常換算。
    }

    return result;

  })().finally(() => {
    pending = null;
  });

  return pending;
}

export function readPrice(value: unknown, currency: string) {
  if (typeof value !== "string") return "";

  const option = currencies.find(x => x.code === currency);

  if (!option) return "";

  let amount = value
    .trim()
    .toUpperCase()
    .replace(/\s/g, "");

  for (const sign of [option.code, ...option.signs]) {

    if (amount.startsWith(sign)) {
      amount = amount.slice(sign.length);
    }

    if (amount.endsWith(sign)) {
      amount = amount.slice(0, -sign.length);
    }
  }

  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(amount)) {
    return "";
  }

  return amount.replace(/,/g, "");
}

function numberValue(value: string) {

  if (!value.trim()) return null;

  const n = Number(value);

  return Number.isFinite(n) && n >= 0
    ? n
    : null;
}

const money = (n: number) =>
  `NT$${n.toLocaleString("zh-TW", {
    maximumFractionDigits: 0
  })}`;

const fieldStyle = {
  display: "block",
  width: "100%",
  padding: "12px",
  marginTop: "6px",
  border: "1px solid #d9ded5",
  borderRadius: "10px",
  background: "#fff",
  color: "#34483a",
  boxSizing: "border-box" as const
};

export default function CurrencyEstimate({
  product
}: {
  product: ProductData
}) {

  const sourceCurrency = String(
    product.currency ?? ""
  ).trim().toUpperCase();

  const initialCurrency = currencies.some(
    x => x.code === sourceCurrency
  ) ? sourceCurrency : "";

  const originalPrice = readPrice(
    product.original_price,
    initialCurrency
  );

  const salePrice = readPrice(
    product.sale_price,
    initialCurrency
  );

  const [currency, setCurrency] = useState(initialCurrency);

  const [amount, setAmount] = useState(
    salePrice || originalPrice
  );

  const [shipping, setShipping] = useState("");
  const [otherFees, setOtherFees] = useState("");

  const [rates, setRates] = useState<RateData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {

    let active = true;

    setLoading(true);
    setError("");

    getRates()
      .then(data => {

        if (active) setRates(data);

      })
      .catch(e => {

        if (active) {
          setError(
            e instanceof Error
              ? e.message
              : "匯率讀取失敗。"
          );
        }

      })
      .finally(() => {

        if (active) setLoading(false);

      });

    return () => {
      active = false;
    };

  }, [retry]);

  const foreignRate = rates?.rates[currency];

  const rate = currency === "TWD"
    ? 1
    : typeof foreignRate === "number" && foreignRate > 0
      ? 1 / foreignRate
      : null;

  const priceNumber = numberValue(amount);
  const shippingNumber = numberValue(shipping);
  const otherNumber = numberValue(otherFees);

  const converted = priceNumber !== null && rate !== null
    ? priceNumber * rate
    : null;

  const invalidFees =
    (shipping.trim() !== "" && shippingNumber === null) ||
    (otherFees.trim() !== "" && otherNumber === null);

  const total = converted !== null && !invalidFees
    ? converted + (shippingNumber ?? 0) + (otherNumber ?? 0)
    : null;

  const originalNumber = numberValue(originalPrice);

  const originalTwd =
    originalNumber !== null &&
    currency === initialCurrency &&
    rate !== null
      ? originalNumber * rate
      : null;

  const size =
    typeof product.size === "number" &&
    product.size > 0
      ? product.size
      : null;

  const sizeUnit = String(
    product.size_unit ?? ""
  ).trim();

  const unitPrice =
    converted !== null && size !== null && sizeUnit
      ? converted / size
      : null;

  return (
    <article
      className="panel"
      style={{ marginTop: 20, marginBottom: 20 }}
    >

      <div className="panel-title">
        <Calculator size={21} />
        <h3>跨境購物成本估算</h3>
      </div>

      <p className="muted">
        自動帶入可辨識的商品價格，
        你也可以依照實際售價調整金額及幣別。
      </p>

      <label>
        商品幣別

        <select
          style={fieldStyle}
          value={currency}
          onChange={e => setCurrency(e.target.value)}
        >

          <option value="">請選擇幣別</option>

          {currencies.map(c => (
            <option key={c.code} value={c.code}>
              {c.name} ({c.code})
            </option>
          ))}

        </select>
      </label>

      <br />

      <label>
        商品金額（原始幣別）

        <input
          style={fieldStyle}
          type="number"
          min="0"
          step="any"
          value={amount}
          placeholder="輸入商品售價"
          onChange={e => setAmount(e.target.value)}
        />

      </label>

      <p className="hint">
        請核對 AI 辨識的價格與幣別是否正確。
      </p>

      {loading && (
        <p>
          <Loader2 className="spin" size={15} />
          {" "}正在取得參考匯率...
        </p>
      )}

      {error && (
        <>
          <p className="error">{error}</p>

          <button
            className="secondary"
            onClick={() => setRetry(x => x + 1)}
          >
            重新讀取匯率
          </button>
        </>
      )}

      {rate !== null && currency !== "" && (
        <p className="hint">
          參考匯率：1 {currency} ≈{" "}
          {rate.toLocaleString("zh-TW", {
            maximumSignificantDigits: 7
          })} TWD
        </p>
      )}

      <div
        className="panel"
        style={{ background: "#edf2e9", marginTop: 16 }}
      >

        {originalTwd !== null && (
          <p className="muted">
            商品原價換算：約 {money(originalTwd)}
          </p>
        )}

        <h4>商品金額換算（新台幣）</h4>

        <h2 className="price">
          {converted !== null
            ? `約 ${money(converted)}`
            : "資料不足"}
        </h2>

        {unitPrice !== null && (
          <p>
            商品單位價格：約 NT$
            {unitPrice.toFixed(2)} / {sizeUnit}
          </p>
        )}

      </div>

      <h4>其他購物費用（台幣）</h4>

      <label>
        國際運費

        <input
          style={fieldStyle}
          type="number"
          min="0"
          step="any"
          value={shipping}
          placeholder="選填，例如 100"
          onChange={e => setShipping(e.target.value)}
        />

      </label>

      <br />

      <label>
        稅費、刷卡手續費與其他費用

        <input
          style={fieldStyle}
          type="number"
          min="0"
          step="any"
          value={otherFees}
          placeholder="選填，例如 30"
          onChange={e => setOtherFees(e.target.value)}
        />

      </label>

      {invalidFees && (
        <p className="error">
          請輸入有效且不小於零的費用。
        </p>
      )}

      <h4>商品＋已填費用的估算總額</h4>

      <h2 className="price">
        {total !== null
          ? `約 ${money(total)}`
          : "資料不足"}
      </h2>

      <p className="hint">
        未填寫的費用尚未計入。
        實際付款金額以購物平台、銀行及相關費用為準。
      </p>

      {rates && (
        <p className="hint">
          匯率更新時間：
          {new Date(rates.updated).toLocaleString("zh-TW", {
            timeZone: "Asia/Taipei"
          })}
        </p>
      )}

      <p className="hint">
        匯率資料來源：
        <a
          href="https://www.exchangerate-api.com"
          target="_blank"
          rel="noopener noreferrer"
        >
          Rates By Exchange Rate API
        </a>
      </p>

    </article>
  );
}
