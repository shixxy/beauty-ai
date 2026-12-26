import { ExternalCompareButton } from "./CrossSourceCompare";
import CurrencyEstimate, {
  getRates,
  readPrice
} from "./CurrencyEstimate";

import { useEffect, useState } from "react";

import {
  Globe,
  Link2,
  Sparkles,
  Loader2,
  AlertCircle,
  Camera,
  ExternalLink
} from "lucide-react";

import { supabase, hasSupabase } from "./lib";

type Data = Record<string, unknown>;

const text = (v: unknown) =>
  typeof v === "string" ? v.trim() : "";

const isRecord = (v: unknown): v is Data =>
  !!v && typeof v === "object" && !Array.isArray(v);

const list = (v: unknown): string[] =>
  Array.isArray(v)
    ? v.filter(
        (x): x is string =>
          typeof x === "string" && !!x.trim()
      )
    : [];

const records = (v: unknown): Data[] =>
  Array.isArray(v) ? v.filter(isRecord) : [];

function TextList({ value }: { value: unknown }) {

  const items = list(value);

  return items.length
    ? (
        <ul>
          {items.map((x, i) => (
            <li key={i}>{x}</li>
          ))}
        </ul>
      )
    : (
        <p className="muted">
          尚未取得相關資訊。
        </p>
      );
}

function safeSource(value: unknown) {

  try {

    const u = new URL(text(value));

    return (
      u.protocol === "https:" &&
      u.hostname === "global.oliveyoung.com" &&
      !u.username &&
      !u.password &&
      !u.port
    ) ? u.toString() : "";

  } catch {
    return "";
  }
}

// 商品價格自動換算新台幣

function PriceSummary({
  product
}: {
  product: Data
}) {

  const currency =
    text(product.currency).toUpperCase();

  const [rates, setRates] =
    useState<
      Awaited<ReturnType<typeof getRates>> | null
    >(null);

  const [loading, setLoading] =
    useState(false);

  const [rateError, setRateError] =
    useState(false);

  const [retry, setRetry] =
    useState(0);

  useEffect(() => {

    let active = true;

    setRates(null);
    setRateError(false);
    setLoading(false);

    if (
      !currency ||
      currency === "TWD"
    ) return;

    setLoading(true);

    getRates()

      .then(data => {

        if (active) {
          setRates(data);
        }
      })

      .catch(() => {

        if (active) {
          setRateError(true);
        }
      })

      .finally(() => {

        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };

  }, [currency, retry]);

  const foreignRate =
    rates?.rates[currency];

  const rate =

    currency === "TWD"

      ? 1

      : typeof foreignRate === "number" &&
        Number.isFinite(foreignRate) &&
        foreignRate > 0

        ? 1 / foreignRate

        : null;

  function displayPrice(value: unknown) {

    const raw = readPrice(
      value,
      currency
    );

    if (!raw || !currency) {
      return "尚未確認";
    }

    const amount = Number(raw);

    if (
      !Number.isFinite(amount) ||
      amount <= 0
    ) {
      return "尚未確認";
    }

    if (rate === null) {

      return loading

        ? "匯率讀取中…"

        : "暫無台幣換算資料";
    }

    const total = amount * rate;

    if (!Number.isFinite(total)) {
      return "暫無台幣換算資料";
    }

    return (

      (currency === "TWD" ? "" : "約 ") +

      "NT$" +

      total.toLocaleString("zh-TW", {
        maximumFractionDigits: 0
      })

    );
  }

  const original =
    text(product.original_price);

  const sale =
    text(product.sale_price);

  const listed =
    text(product.listed_price);

  const source = (v: string) =>
    v.replace(/^TWD\s+/, "NT$")
      .replace(/^USD\s+/, "US$");

  return (

    <>

      <h3>商品價格（新台幣）</h3>

      <p>

        商品原價：

        <b>
          {displayPrice(original)}
        </b>

      </p>

      {original && currency !== "TWD" && (

        <p className="hint">

          原始標示：{source(original)}

        </p>

      )}

      {sale && (

        <>

          <p className="price">

            活動優惠參考價：

            {displayPrice(sale)}

          </p>

          {currency !== "TWD" && (

            <p className="hint">

              原始標示：{source(sale)}

            </p>

          )}

        </>

      )}

      {listed && (

        <>

          <p>

            頁面參考標價：

            {displayPrice(listed)}

            （價格類型未確認）

          </p>

          {currency !== "TWD" && (

            <p className="hint">

              原始標示：{source(listed)}

            </p>

          )}

        </>

      )}

      {currency && currency !== "TWD" && (

        <p className="hint">

          原始幣別：{currency}

          {rate !== null && rates && (

            <>

              {" · "}

              參考匯率：

              1 {currency} ≈ {

                rate.toLocaleString("zh-TW", {
                  maximumFractionDigits: 4
                })

              } TWD

              {" · "}

              匯率更新：{

                new Date(
                  rates.updated
                ).toLocaleString("zh-TW", {
                  timeZone: "Asia/Taipei"
                })

              }

            </>

          )}

        </p>

      )}

      {rateError && (

        <p>

          <button

            type="button"

            className="secondary"

            onClick={() => setRetry(x => x + 1)}

          >

            重新讀取匯率

          </button>

        </p>

      )}

      {text(product.price_note) && (

        <p>
          {text(product.price_note)}
        </p>

      )}

      {text(product.variant_label) && (

        <p>

          對應選項：

          {text(product.variant_label)}

        </p>

      )}

      <p className="hint">

        台幣金額依參考匯率換算，
        未含運費及其他費用；
        不同選項與活動的實際結帳價格可能不同。

      </p>

    </>

  );
}

// 保留既有跨來源比較功能
// 原始價格與幣別不變，避免重複換算

function comparisonProduct(
  p: Data,
  manual: boolean
): Data {

  const original = text(p.original_price);

  const sale = text(p.sale_price);

  const listed = text(p.listed_price);

  return {

    ...p,

    original_price: original,

    sale_price: "",

    price_amount:
      original ? p.price_amount : null,

    features: [

      ...list(p.features),

      ...list(p.specifications).map(
        x => "商品規格：" + x
      ),

      ...(
        text(p.variant_label)

          ? [
              "對應選項：" +
              text(p.variant_label)
            ]

          : []
      ),

      ...(
        sale

          ? [
              "辨識優惠價：" + sale +
              "；原價比較不採用此優惠價。"
            ]

          : []
      ),

      ...(
        listed

          ? [
              "頁面標價：" + listed +
              "；原價未確認時不列入原價比較。"
            ]

          : []
      ),

      ...(
        text(p.price_note)

          ? [text(p.price_note)]

          : []
      ),

      ...(
        text(p.ingredient_scope)

          ? [
              "成分資料範圍：" +
              text(p.ingredient_scope)
            ]

          : []
      ),

      ...(
        manual

          ? [
              "資料為使用者貼上的商品頁面文字，未獨立核對官網。"
            ]

          : []
      ),

    ],

    missing_information: [

      ...list(p.missing_information),

      ...(
        !original

          ? [
              "商品原價尚未確認，不能進行原價排名"
            ]

          : []
      ),

      ...(
        p.price_size_match !== true ||
        manual

          ? [
              "價格與容量是否對應同一商品選項尚待確認"
            ]

          : []
      ),

    ],

  };
}

export default function UrlAnalysis({

  onScreenshot

}: {

  onScreenshot: () => void

}) {

  const [url, setUrl] =
    useState("");

  const [pageText, setPageText] =
    useState("");

  const [loading, setLoading] =
    useState(false);

  const [error, setError] =
    useState("");

  const [result, setResult] =
    useState<Data | null>(null);

  const product =

    isRecord(result?.product)

      ? result.product

      : null;

  const source = safeSource(
    result?.source_url
  );

  const manual =
    result?.source_kind === "manual";

  const analyzedAt = text(
    result?.analyzed_at
  );

  const analyzedTime =

    analyzedAt &&
    Number.isFinite(Date.parse(analyzedAt))

      ? new Date(
          analyzedAt
        ).toLocaleString("zh-TW", {
          timeZone: "Asia/Taipei"
        })

      : "";

  async function analyzeUrl() {

    if (
      !url.trim() ||
      loading
    ) return;

    setLoading(true);
    setError("");
    setResult(null);

    try {

      if (!supabase) {

        throw new Error(
          "尚未設定 Supabase。"
        );
      }

      const {
        data: { session }
      } = await supabase.auth.getSession();

      const token =
        session?.access_token;

      const {
        data,
        error
      } = await supabase.functions.invoke(

        "beauty-ai-url",

        {

          body: {

            url: url.trim(),

            page_text: pageText.trim(),

          },

          headers: token

            ? {
                Authorization:
                  "Bearer " + token
              }

            : undefined,

        }
      );

      if (error) {

        throw new Error(
          error.message
        );
      }

      if (

        !isRecord(data) ||

        data.ok !== true ||

        !isRecord(data.product)

      ) {

        throw new Error(

          isRecord(data)

            ? text(data.message) ||
              "未取得有效商品資訊。"

            : "AI 回傳格式不正確。"
        );
      }

      setResult(data);

    } catch (e) {

      setError(

        e instanceof Error

          ? e.message

          : "商品網址辨識失敗，請稍後再試。"
      );

    } finally {

      setLoading(false);
    }
  }

  const original =
    text(product?.original_price);

  const sale =
    text(product?.sale_price);

  const listed =
    text(product?.listed_price);

  const size =

    typeof product?.size === "number" &&
    product.size > 0

      ? product.size +
        " " +
        text(product.size_unit)

      : "";

  return (

    <section className="section">

      <span className="eyebrow">
        AI URL ANALYSIS
      </span>

      <h2>AI 商品網址辨識</h2>

      <p className="muted">
        貼上國外美妝商品網址，
        讓 AI 翻譯並整理商品資訊。
      </p>

      <div className="two-col">

        <article className="panel">

          <div className="panel-title">

            <Globe size={22} />

            <h3>輸入商品網址</h3>

          </div>

          <p>
            目前支援 OLIVE YOUNG Global
            公開商品介紹頁面。
          </p>

          <form

            onSubmit={e => {

              e.preventDefault();

              analyzeUrl();

            }}

          >

            <div className="searchbar">

              <Link2 size={18} />

              <input

                type="url"

                aria-label="商品網址"

                value={url}

                disabled={loading}

                placeholder="請貼上完整商品網址..."

                onChange={e => {

                  setUrl(e.target.value);

                  setPageText("");

                  setError("");

                  setResult(null);

                }}

              />

            </div>

            <p className="hint">
              請複製個別商品介紹頁面的完整網址。
            </p>

            <details>

              <summary>
                補充商品頁面文字（選填）
              </summary>

              <p className="hint">

                若官網資料未完整讀取，
                可將同一商品的價格、選項、
                規格、成分及使用說明複製到此處。

                填寫後將依你提供的文字分析，
                而非即時核對官網。

              </p>

              <textarea

                aria-label="補充商品頁面文字"

                rows={6}

                maxLength={24000}

                style={{
                  width: "100%",
                  boxSizing: "border-box",
                  padding: 12,
                  borderRadius: 10,
                  border: "1px solid #d9ded5"
                }}

                value={pageText}

                disabled={loading}

                onChange={e => {

                  setPageText(e.target.value);

                  setError("");

                  setResult(null);

                }}

                placeholder="請貼上同一商品及所選規格的公開頁面文字..."

              />

            </details>

            <p>

              <button

                type="submit"

                className="primary"

                disabled={
                  !url.trim() ||
                  loading ||
                  !hasSupabase
                }

              >

                {loading

                  ? (
                      <Loader2
                        className="spin"
                        size={18}
                      />
                    )

                  : (
                      <Sparkles size={18} />
                    )
                }

                {loading

                  ? "AI 正在整理商品資訊..."

                  : "開始 AI 網址辨識"
                }

              </button>

            </p>

          </form>

          <p>

            <a

              href="https://global.oliveyoung.com/"

              target="_blank"

              rel="noopener noreferrer"

            >

              前往 OLIVE YOUNG Global

              <ExternalLink size={14} />

            </a>

          </p>

          {error && (

            <div className="explain">

              <p className="error">

                <AlertCircle size={16} />

                {error}

              </p>

              <p>

                也可使用上方補充文字功能，
                或改用截圖辨識。

              </p>

              <button

                className="secondary"

                onClick={onScreenshot}

              >

                <Camera size={16} />

                改用截圖辨識

              </button>

            </div>

          )}

          <p className="hint">

            僅分析公開商品資訊，
            請勿貼上帳號、訂單或個人資料。

          </p>

        </article>

        <article className="panel ai-panel">

          <div className="panel-title">

            <Sparkles size={20} />

            <h3>AI 商品分析結果</h3>

          </div>

          {!product && (

            <p className="muted">

              {loading

                ? "正在讀取並整理商品資訊，請耐心等候。"

                : "成功辨識後，商品資訊將顯示於此。"
              }

            </p>

          )}

          {product && (

            <div className="ai-result">

              <span className="eyebrow">

                {text(product.brand) ||
                  "品牌尚未確認"}

              </span>

              <h2>

                {text(product.translated_name) ||
                  text(product.name)}

              </h2>

              <p className="muted">
                {text(product.name)}
              </p>

              <p>
                {text(result?.message)}
              </p>

              <div className="tag-row">

                {text(product.category) && (

                  <span className="tag">

                    {text(product.category)}

                  </span>

                )}

                {text(product.country) && (

                  <span className="tag">

                    {text(product.country)}

                  </span>

                )}

                {manual && (

                  <span className="tag">

                    使用者補充資料

                  </span>

                )}

              </div>

              <ExternalCompareButton

                product={
                  comparisonProduct(
                    product,
                    manual
                  )
                }

                source="url"

                sourceUrl={source}

              />

              <p className="hint">

                跨來源比較優先採商品原價；
                優惠價另列，
                避免原價與促銷價直接比較。

              </p>

              <PriceSummary product={product} />

              <CurrencyEstimate

                product={{

                  ...product,

                  sale_price:

                    sale ||
                    (!original ? listed : ""),

                  size:

                    product.price_size_match === true

                      ? product.size

                      : null,

                  size_unit:

                    product.price_size_match === true

                      ? product.size_unit

                      : "",

                }}

              />

              <h3>容量與規格</h3>

              {size && (

                <p>

                  <b>{size}</b>

                </p>

              )}

              {list(product.specifications).length > 0

                ? (

                    <TextList
                      value={product.specifications}
                    />

                  )

                : !size && (

                    <p className="muted">

                      尚未取得明確容量或規格。

                    </p>

                  )
              }

              {product.price_size_match !== true && (

                <p className="hint">

                  尚未確認價格與同一商品規格的
                  對應關係，暫不計算單位價格。

                </p>

              )}

              <h3>中文商品介紹</h3>

              <p>

                {text(product.description) ||

                  "尚未取得商品介紹。"}

              </p>

              <h3>商品特色</h3>

              <TextList
                value={product.features}
              />

              <h3>主要成分</h3>

              {list(product.ingredients).length > 0

                ? (

                    <div className="tag-row">

                      {list(product.ingredients).map(
                        (x, i) => (

                          <span

                            className="tag"

                            key={i}

                          >

                            {x}

                          </span>

                        )
                      )}

                    </div>

                  )

                : (

                    <p className="muted">

                      尚未取得可辨識的成分資料。

                    </p>

                  )
              }

              {text(product.ingredient_scope) && (

                <p className="hint">

                  {text(product.ingredient_scope)}

                </p>

              )}

              <h3>AI 成分解析</h3>

              {records(
                product.ingredient_explanations
              ).length > 0

                ? records(
                    product.ingredient_explanations
                  ).map((x, i) => (

                    <div

                      className="explain"

                      key={i}

                    >

                      <b>{text(x.name)}</b>

                      <p>{text(x.purpose)}</p>

                      {text(x.caveat) && (

                        <small>

                          {text(x.caveat)}

                        </small>

                      )}

                    </div>

                  ))

                : (

                    <p className="muted">

                      取得成分資料後才能進一步解析。

                    </p>

                  )
              }

              <h3>適合的保養與使用需求</h3>

              <TextList
                value={product.suitability}
              />

              <h3>商品限制與選購注意</h3>

              <TextList
                value={product.limitations}
              />

              <h3>使用方式與提醒</h3>

              <TextList
                value={product.usage_notes}
              />

              <h3>選購前需確認的資訊</h3>

              {list(
                product.missing_information
              ).length > 0

                ? (

                    <TextList
                      value={
                        product.missing_information
                      }
                    />

                  )

                : (

                    <p className="muted">

                      目前已取得主要辨識欄位，
                      仍請核對商品標示。

                    </p>

                  )
              }

              <h3>商品資料來源</h3>

              <p className="hint">

                {manual

                  ? "依使用者提供的商品頁面文字整理，未獨立核實官網。"

                  : "依 OLIVE YOUNG Global 商品頁面可讀取內容整理。"
                }

              </p>

              {source && (

                <p>

                  <a

                    href={source}

                    target="_blank"

                    rel="noopener noreferrer"

                  >

                    查看原始商品頁面

                    <ExternalLink size={14} />

                  </a>

                </p>

              )}

              {analyzedTime && (

                <p className="muted">

                  AI 分析時間：{analyzedTime}

                </p>

              )}

              <p className="hint">

                {text(result?.disclaimer)}

              </p>

            </div>

          )}

        </article>

      </div>

    </section>

  );
}
