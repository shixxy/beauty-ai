import { ExternalCompareButton } from "./CrossSourceCompare";import CurrencyEstimate from "./CurrencyEstimate";import { useState } from "react";
import {
  Globe,
  Link2,
  Sparkles,
  Loader2,
  AlertCircle,
  Camera,
  ExternalLink
} from "lucide-react";
import { callBeautyAI, hasSupabase } from "./lib";

type Result = Record<string, unknown>;

const text = (v: unknown): string =>
  typeof v === "string" ? v.trim() : "";

function isRecord(v: unknown): v is Result {
  return !!v && typeof v === "object" && !Array.isArray(v);
}

const records = (v: unknown): Result[] =>
  Array.isArray(v) ? v.filter(isRecord) : [];

const list = (v: unknown): string[] =>
  Array.isArray(v)
    ? v.filter((x): x is string => typeof x === "string")
    : [];

function TextList({ value }: { value: unknown }) {
  const items = list(value);

  return items.length ? (
    <ul>
      {items.map((x, i) => <li key={i}>{x}</li>)}
    </ul>
  ) : (
    <p className="muted">未提供相關資訊。</p>
  );
}

function safeSource(value: unknown) {
  try {
    const url = new URL(text(value));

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

export default function UrlAnalysis({
  onScreenshot
}: {
  onScreenshot: () => void
}) {

  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<Result | null>(null);

  const rawProduct = result?.product;
  const product = isRecord(rawProduct) ? rawProduct : null;

  const source = safeSource(result?.source_url);

  const analyzedAt = text(result?.analyzed_at);

  const analyzedTime =
    analyzedAt && Number.isFinite(Date.parse(analyzedAt))
      ? new Date(analyzedAt).toLocaleString("zh-TW", {
          timeZone: "Asia/Taipei"
        })
      : "";

  async function analyzeUrl() {

    if (!url.trim() || loading) return;

    setLoading(true);
    setError("");
    setResult(null);

    try {

      const data = await callBeautyAI(
        "analyze_url",
        { url: url.trim() }
      );

      if (!isRecord(data)) {
        throw new Error("AI 回傳的分析格式不正確。");
      }

      if (data.ok !== true) {
        setError(
          text(data.message) ||
          "目前無法讀取商品頁面。"
        );

        return;
      }

      if (!isRecord(data.product)) {
        throw new Error("未取得有效商品資訊。");
      }

      setResult(data);

    } catch (e) {

      setError(
        e instanceof Error
          ? e.message
          : "商品網址分析失敗，請稍後再試。"
      );

    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="section">

      <span className="eyebrow">
        AI URL ANALYSIS
      </span>

      <h2>AI 商品網址辨識</h2>

      <p className="muted">
        不需要自行翻譯商品頁面，
        貼上國外美妝商品網址，
        讓 AI 幫你整理商品資訊。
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

          <form onSubmit={e => {
            e.preventDefault();
            analyzeUrl();
          }}>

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
                  setError("");
                  setResult(null);
                }}
              />

            </div>

            <p className="hint">
              請開啟想要分析的商品介紹頁面，
              複製瀏覽器上方的完整網址。
            </p>

            <button
              type="submit"
              className="primary"
              disabled={!url.trim() || loading || !hasSupabase}
            >

              {loading
                ? <Loader2 className="spin" size={18} />
                : <Sparkles size={18} />}

              {loading
                ? "AI 正在讀取商品頁面..."
                : "開始 AI 網址辨識"}

            </button>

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
                <AlertCircle size={16} /> {error}
              </p>

              <p>
                如果商品頁面無法讀取，
                也可以使用 AI 截圖辨識。
              </p>

              <button
                className="secondary"
                onClick={onScreenshot}
              >
                <Camera size={16} /> 改用截圖辨識
              </button>

            </div>
          )}

          <p className="hint">
            僅分析公開商品資訊。
            請勿輸入含有帳號或個人資料的私人網址。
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
                ? "正在讀取商品頁面並整理資訊，請耐心等候。"
                : "成功讀取商品網址後，商品分析結果將顯示於此。"}
            </p>
          )}

          {product && (
            <div className="ai-result">

              <span className="eyebrow">
                {text(product.brand) || "品牌未提供"}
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

              </div>

              <ExternalCompareButton
  product={product}
  source="url"
  sourceUrl={source}
/>

<h3>商品價格</h3>
              <p>原價：{text(product.original_price) || "未提供"}</p>

              <p className="price">
                促銷價：{text(product.sale_price) || "未提供"}
              </p>

              <p>
                幣別：{text(product.currency) || "未確認"}
              </p>

              <CurrencyEstimate product={product} />

<h3>容量與規格</h3>
              <p>
                {typeof product.size === "number"
                  ? `${product.size} ${text(product.size_unit) || "單位未提供"}`
                  : "未提供"}
              </p>

              {!!list(product.specifications).length && (
                <TextList value={product.specifications} />
              )}

              <h3>中文商品介紹</h3>

              <p>
                {text(product.description) ||
                  "未取得商品描述。"}
              </p>

              <h3>商品特色</h3>

              <TextList value={product.features} />

              <h3>主要成分</h3>

              {list(product.ingredients).length ? (
                <div className="tag-row">

                  {list(product.ingredients).map((x, i) => (
                    <span className="tag" key={i}>
                      {x}
                    </span>
                  ))}

                </div>
              ) : (
                <p>未取得完整成分資訊。</p>
              )}

              <h3>AI 成分解析</h3>

              {records(product.ingredient_explanations).map((x, i) => (
                <div className="explain" key={i}>

                  <b>{text(x.name)}</b>

                  <p>{text(x.purpose)}</p>

                  <small>{text(x.caveat)}</small>

                </div>
              ))}

              <h3>使用方式與提醒</h3>

              <TextList value={product.usage_notes} />

              <h3>尚缺少的商品資訊</h3>

              <TextList value={product.missing_information} />

              <h3>商品資料來源</h3>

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
                {text(result?.disclaimer) ||
                  "商品價格及資訊可能變動，請以實際商品頁面為準。"}
              </p>

            </div>
          )}

        </article>

      </div>

    </section>
  );
}
